import { describe, expect, it } from "vitest";
import { buildOpening, buildProject, buildWall } from "../fixtures/build.ts";
import { partitionedRoom } from "../fixtures/integrated.ts";
import { doorAndWindow, passage } from "../fixtures/openings.ts";
import { adjacentRooms, rectangularRoom } from "../fixtures/rooms.ts";
import { createIssue, type Issue } from "../issues.ts";
import { MAX_OPENINGS, MAX_OPENING_SIZE_MM } from "../limits.ts";
import { analyzeProject } from "../measurement/analyze.ts";
import type { Opening, Project } from "../project/types.ts";
import { checkOpenings } from "./openings.ts";
import { deriveWallGeometry, incompleteGeometry } from "./contours.ts";

/**
 * Na Fixture A, o eixo da parede `south` vai de x = −75 a 4.075 e mede 4.150 mm. A face interna vai de 75
 * a 4.075 ao longo do eixo, e o resto é o encontro com `west` e `east`. Todas as paredes têm 2.700 mm.
 */

type Size = Parameters<typeof buildOpening>[3];

const door = (id: string, size: Partial<Size> = {}, wallId = "south") =>
  buildOpening(id, "door", wallId, {
    offsetMm: 575,
    widthMm: 800,
    heightMm: 2100,
    ...size,
  });

const window_ = (id: string, size: Partial<Size> = {}, wallId = "south") =>
  buildOpening(id, "window", wallId, {
    offsetMm: 2275,
    widthMm: 1200,
    heightMm: 1000,
    elevationMm: 1000,
    ...size,
  });

const withOpenings = (
  { walls, rooms, virtualBoundaries }: Project,
  openings: readonly Opening[],
): Project =>
  buildProject("p", "Aberturas", walls, rooms, virtualBoundaries, openings);

const issuesOf = (project: Project, openings: readonly Opening[]) =>
  analyzeProject(withOpenings(project, openings)).issues;

const roomA = rectangularRoom.project;

const summary = ({ code, entityId, field, details }: Issue) => ({
  code,
  entityId,
  field,
  details,
});

describe("aberturas válidas (SC-007)", () => {
  it.each([
    ["E", doorAndWindow],
    ["K", passage],
  ])("Fixture %s: sem erros", (_, { project }) => {
    expect(analyzeProject(project).issues).toEqual([]);
  });

  it.each([
    ["na base", window_("w", { elevationMm: 0 })],
    ["no topo", window_("w", { elevationMm: 1700 })],
    ["da base ao topo", window_("w", { elevationMm: 0, heightMm: 2700 })],
    // EC-54: os dois ambientes continuam separados pela parede.
    ["passagem com a altura toda", door("p", { heightMm: 2700 })],
  ])("tocam a base ou o topo da parede: %s (EC-23, EC-54)", (_, opening) => {
    expect(issuesOf(roomA, [opening])).toEqual([]);
  });

  it("tocam-se sem se sobrepor, lado a lado e uma sobre a outra (EC-24, US-005 cenário 3)", () => {
    expect(
      issuesOf(roomA, [
        door("d", { offsetMm: 575, widthMm: 800 }),
        window_("beside", { offsetMm: 1375, elevationMm: 0 }),
        window_("low", { offsetMm: 2775, elevationMm: 0, heightMm: 1000 }),
        window_("high", { offsetMm: 2775, elevationMm: 1000, heightMm: 500 }),
      ]),
    ).toEqual([]);
  });

  it.each([
    ["na junção do início", { offsetMm: 75 }],
    ["na junção do fim", { offsetMm: 3275 }],
    ["a menos de 1 mm da junção", { offsetMm: 74.5 }],
  ])("tocam a junção: %s (EC-25)", (_, size) => {
    expect(issuesOf(roomA, [door("d", size)])).toEqual([]);
  });

  it("tocam a junção do meio da parede, dos dois lados (EC-25)", () => {
    // `shared` cruza o eixo de `south` em 3.125 e ocupa de 3.075 a 3.175 na face de cima.
    expect(
      issuesOf(adjacentRooms.project, [
        door("before", { offsetMm: 2275 }),
        door("after", { offsetMm: 3175 }),
      ]),
    ).toEqual([]);
  });

  it("tocam a extremidade livre e a junção da divisória (EC-53)", () => {
    // `partition` vai de y = −75 a 2.000 e mede 2.075. As faces começam em 75, na face de `south`.
    expect(
      issuesOf(partitionedRoom.project, [
        door("start", { offsetMm: 75 }, "partition"),
        door("end", { offsetMm: 1275 }, "partition"),
      ]),
    ).toEqual([]);
  });

  it("janelas aceitam elevação positiva (EC-62)", () => {
    expect(issuesOf(roomA, [window_("w", { elevationMm: 1000 })])).toEqual([]);
  });

  it("a ordem das aberturas não muda o resultado (FR-120)", () => {
    const openings = [
      door("b", { offsetMm: 100 }),
      window_("a", { widthMm: 5000 }),
      door("c", { offsetMm: 600 }),
      buildOpening("d", "passage", "ghost", {
        offsetMm: 0,
        widthMm: 1,
        heightMm: 1,
      }),
    ];
    // O campo traz a posição na lista, que muda com a ordem.
    const withoutField = (list: readonly Opening[]) =>
      issuesOf(roomA, list).map((issue) => ({ ...issue, field: null }));
    const issues = withoutField(openings);
    expect(issues.map(({ code }) => code)).toEqual([
      "reference.not_found",
      "opening.out_of_bounds",
      "opening.overlap",
    ]);
    expect(withoutField([...openings].reverse())).toEqual(issues);
  });
});

describe("limites da parede (FR-073, US-005 cenário 2)", () => {
  it.each([
    [
      "maior que a parede (EC-27)",
      door("d", { offsetMm: 0, widthMm: 5000 }),
      { direction: "horizontal", limitMm: 4150, reachedMm: 5000 },
    ],
    [
      "além do fim",
      door("d", { offsetMm: 4000, widthMm: 800 }),
      { direction: "horizontal", limitMm: 4150, reachedMm: 4800 },
    ],
    [
      "acima do topo",
      window_("d", { elevationMm: 2000, heightMm: 1000 }),
      { direction: "vertical", limitMm: 2700, reachedMm: 3000 },
    ],
  ])("recusam a abertura %s", (_, opening, details) => {
    expect(issuesOf(roomA, [opening]).map(summary)).toEqual([
      {
        code: "opening.out_of_bounds",
        entityId: "d",
        field: null,
        details,
      },
    ]);
  });

  it("informam os dois limites de uma vez", () => {
    expect(
      issuesOf(roomA, [
        window_("w", { offsetMm: 4000, elevationMm: 2000 }),
      ]).map(({ details }) => details.direction),
    ).toEqual(["horizontal", "vertical"]);
  });

  it("a ponta livre é o fim da parede (EC-53)", () => {
    expect(
      issuesOf(partitionedRoom.project, [
        door("d", { offsetMm: 1276 }, "partition"),
      ]).map(summary),
    ).toEqual([
      {
        code: "opening.out_of_bounds",
        entityId: "d",
        field: null,
        details: { direction: "horizontal", limitMm: 2075, reachedMm: 2076 },
      },
    ]);
  });
});

describe("junções (EC-26)", () => {
  it.each([
    ["no início", { offsetMm: 0 }, ["west"]],
    ["a mais de 1 mm da junção", { offsetMm: 73.5 }, ["west"]],
    ["no fim", { offsetMm: 3350 }, ["east"]],
    ["nos dois", { offsetMm: 0, widthMm: 4150 }, ["east", "west"]],
  ])(
    "recusam a abertura que invade a junção %s, mesmo dentro da parede",
    (_, size, wallIds) => {
      expect(issuesOf(roomA, [door("d", size)]).map(summary)).toEqual([
        {
          code: "opening.junction_conflict",
          entityId: "d",
          field: null,
          details: { wallIds },
        },
      ]);
    },
  );

  it("recusam a abertura que invade a junção do meio da parede", () => {
    expect(
      issuesOf(adjacentRooms.project, [door("d", { offsetMm: 2900 })]).map(
        summary,
      ),
    ).toEqual([
      {
        code: "opening.junction_conflict",
        entityId: "d",
        field: null,
        details: { wallIds: ["shared"] },
      },
    ]);
  });

  it("a junção só de um lado basta para recusar", () => {
    // Uma parede encosta só na face de cima de `long`. A face de baixo é livre.
    const project = buildProject("t", "T", [
      buildWall("long", [0, 0], [4000, 0], 100),
      buildWall("stem", [2000, 0], [2000, 2000], 100),
    ]);
    expect(
      issuesOf(project, [door("d", { offsetMm: 1500 }, "long")]).map(summary),
    ).toEqual([
      {
        code: "opening.junction_conflict",
        entityId: "d",
        field: null,
        details: { wallIds: ["stem"] },
      },
    ]);
  });
});

describe("sobreposição (FR-074)", () => {
  it("recusa aberturas sobrepostas na horizontal e na vertical, com os dois identificadores (US-005 cenário 4)", () => {
    expect(
      issuesOf(roomA, [
        window_("b", { offsetMm: 1000, elevationMm: 1000 }),
        door("a"),
      ]).map(summary),
    ).toEqual([
      {
        code: "opening.overlap",
        entityId: "a",
        field: null,
        details: { openingIds: ["a", "b"] },
      },
    ]);
  });

  it("aceita aberturas na mesma faixa horizontal e em alturas diferentes", () => {
    expect(
      issuesOf(roomA, [
        window_("low", { elevationMm: 0, heightMm: 900 }),
        window_("high", { elevationMm: 1200, heightMm: 900 }),
      ]),
    ).toEqual([]);
  });

  it("aceita aberturas na mesma altura em paredes diferentes", () => {
    expect(issuesOf(roomA, [door("a"), door("b", {}, "north")])).toEqual([]);
  });

  it("uma passagem que se sobrepõe continua passagem", () => {
    const [issue] = issuesOf(roomA, [
      door("a"),
      buildOpening("b", "passage", "south", {
        offsetMm: 975,
        widthMm: 900,
        heightMm: 2100,
      }),
    ]);
    expect(issue?.details).toEqual({ openingIds: ["a", "b"] });
  });
});

describe("medidas inválidas (FR-073)", () => {
  it.each([
    ["largura zero", { widthMm: 0 }, "width", 0],
    ["altura negativa", { heightMm: -1 }, "height", -1],
    [
      "largura acima do limite",
      { widthMm: MAX_OPENING_SIZE_MM + 1 },
      "width",
      MAX_OPENING_SIZE_MM + 1,
    ],
  ])("recusa %s", (_, size, field, valueMm) => {
    expect(issuesOf(roomA, [door("d", size)]).map(summary)).toEqual([
      {
        code: "opening.invalid_size",
        entityId: "d",
        field: `openings[0].${field}.value`,
        details: { valueMm, maximumMm: MAX_OPENING_SIZE_MM },
      },
    ]);
  });

  it("a largura máxima é aceita como medida e conferida contra a parede", () => {
    expect(
      issuesOf(roomA, [
        door("d", { offsetMm: 0, widthMm: MAX_OPENING_SIZE_MM }),
      ]).map(({ code }) => code),
    ).toEqual(["opening.out_of_bounds"]);
  });

  it("recusa posição negativa", () => {
    expect(issuesOf(roomA, [door("d", { offsetMm: -1 })]).map(summary)).toEqual(
      [
        {
          code: "opening.invalid_offset",
          entityId: "d",
          field: "openings[0].offset.value",
          details: { valueMm: -1 },
        },
      ],
    );
  });

  it("recusa janela com elevação negativa", () => {
    expect(
      issuesOf(roomA, [window_("w", { elevationMm: -10 })]).map(summary),
    ).toEqual([
      {
        code: "opening.invalid_elevation",
        entityId: "w",
        field: "openings[0].elevation.value",
        details: { valueMm: -10 },
      },
    ]);
  });

  it.each([
    ["door", 1000],
    ["passage", 1000],
    ["door", -10],
    ["passage", 0.001],
  ] as const)(
    "%s com elevação %d é erro semântico, sem correção (EC-62, FR-077)",
    (type, elevationMm) => {
      const opening = buildOpening("o", type, "south", {
        offsetMm: 575,
        widthMm: 800,
        heightMm: 1000,
        elevationMm,
      });
      const project = withOpenings(roomA, [opening]);
      expect(analyzeProject(project).issues.map(summary)).toEqual([
        {
          code: "opening.elevation_not_zero",
          entityId: "o",
          field: "openings[0].elevation.value",
          details: { valueMm: elevationMm, type },
        },
      ]);
      expect(project.openings[0]?.elevation.value).toBe(elevationMm);
    },
  );

  it("aceita elevação zero dentro da precisão de cálculo (D-03)", () => {
    expect(issuesOf(roomA, [door("d", { elevationMm: 1e-7 })])).toEqual([]);
  });

  it("um erro de medida não gera outros em cascata", () => {
    expect(
      issuesOf(roomA, [
        door("d", { offsetMm: -100, widthMm: 6000 }),
        door("e", { widthMm: 0 }),
      ]).map(({ code }) => code),
    ).toEqual(["opening.invalid_offset", "opening.invalid_size"]);
  });
});

describe("referências (US-005 cenário 5)", () => {
  it("informa a parede inexistente", () => {
    expect(issuesOf(roomA, [door("d", {}, "ghost")]).map(summary)).toEqual([
      {
        code: "reference.not_found",
        entityId: "d",
        field: "openings[0].wallId",
        details: { wallId: "ghost" },
      },
    ]);
  });

  it("não repete o erro da parede nas aberturas dela", () => {
    const [south, ...others] = roomA.walls;
    if (!south) throw new Error("sem parede");
    const project = buildProject(
      "p",
      "Parede baixa",
      [{ ...south, height: { ...south.height, value: 50 } }, ...others],
      roomA.rooms,
      [],
      [window_("w", { elevationMm: 2000, heightMm: 1000 })],
    );
    expect(analyzeProject(project).issues.map(({ code }) => code)).toEqual([
      "wall.invalid_height",
    ]);
  });
});

describe("paredes com erro", () => {
  it("não confere junções em parede com erro de encontro", () => {
    // `slant` chega a `south` em ângulo de cerca de 11°, abaixo do mínimo de 15°.
    const project = buildProject(
      "p",
      "Ângulo agudo",
      [...roomA.walls, buildWall("slant", [2000, -75], [4000, 300], 100)],
      roomA.rooms,
      [],
      [door("d", { offsetMm: 1500, widthMm: 1500 })],
    );
    const { issues } = analyzeProject(project);
    expect(issues).toContainEqual(
      expect.objectContaining({
        code: "junction.angle_unsupported",
        details: { wallIds: ["slant", "south"] },
      }),
    );
    expect(issues.filter(({ entity }) => entity === "opening")).toEqual([]);
  });
});

describe("checkOpenings", () => {
  it("sem o percurso das faces, não confere junções", () => {
    const geometry = incompleteGeometry([
      createIssue({ code: "limit.exceeded", entity: "project" }),
    ]);
    expect(
      checkOpenings(
        [door("d", { offsetMm: 0 })],
        roomA.walls,
        new Set(),
        [],
        geometry,
      ),
    ).toEqual([]);
  });

  it("confere a quantidade antes de comparar (SEC-003)", () => {
    const openings = Array.from({ length: MAX_OPENINGS + 1 }, (_, index) =>
      door(`d${String(index)}`),
    );
    expect(
      checkOpenings(
        openings,
        roomA.walls,
        new Set(),
        [],
        deriveWallGeometry(roomA.walls),
      ).map(summary),
    ).toEqual([
      {
        code: "limit.exceeded",
        entityId: null,
        field: "openings",
        details: { count: MAX_OPENINGS + 1, maximum: MAX_OPENINGS },
      },
    ]);
  });
});
