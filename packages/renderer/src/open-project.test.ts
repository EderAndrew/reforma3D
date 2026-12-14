import { dimensionedRoom } from "@repo/geometry/fixtures/dimensions";
import { unfinishedHouse } from "@repo/geometry/fixtures/draft";
import { invalidCases } from "@repo/geometry/fixtures/invalid";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import type { Dimension, Project, Wall } from "@repo/geometry/project";
import { describe, expect, it } from "vitest";
import { unconfirmedRoom } from "./fixtures.ts";
import { analyzeProject } from "@repo/geometry/analysis";
import {
  describeProject,
  openProject,
  type OpenedProject,
} from "./open-project.ts";

/**
 * Situação de cada entrada (data-model.md `OpenedProject`, FR-010 a FR-014, EC-01, EC-03 a EC-10). A
 * situação vem só da validação do Geometry Core. Os casos partem das fixtures, com os resultados dos contratos.
 */

const fixtureA = rectangularRoom.project;

/** Como chegaria de fora: dados simples, sem a referência da fixture. */
const fromOutside = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value));

const open = (value: unknown): OpenedProject => openProject(fromOutside(value));

const ready = (value: unknown) => {
  const opened = open(value);
  if (opened.kind !== "ready") throw new Error(`Situação ${opened.kind}`);
  return opened;
};

const dimension = (
  id: string,
  valueMm: number,
  status: Dimension["status"] = "confirmed",
): Dimension => ({
  id,
  from: { wallId: "south", side: "left" },
  to: { wallId: "north", side: "left" },
  value: valueMm,
  source: "user",
  status,
});

const withDimensions = (
  project: Project,
  dimensions: readonly Dimension[],
): Project => ({ ...project, dimensions });

const replaceWall = (
  project: Project,
  id: string,
  change: (wall: Wall) => object,
) => ({
  ...project,
  walls: project.walls.map((wall) => (wall.id === id ? change(wall) : wall)),
});

const emptyProject: Project = {
  ...fixtureA,
  id: "empty",
  walls: [],
  rooms: [],
};

describe("openProject: situação", () => {
  it("projeto válido e confirmado fica pronto, com a análise", () => {
    const opened = ready(fixtureA);

    expect(opened).toMatchObject({
      isEmpty: false,
      hasInconsistency: false,
      hasUnconfirmed: false,
    });
    expect(opened.project).toEqual(fixtureA);
    expect(opened.analysis.dimensionallyConfirmed).toBe(true);
    expect(opened.analysis.rooms).toHaveLength(1);
  });

  it("a casa de referência fica pronta", () => {
    expect(ready(referenceHouse.project)).toMatchObject({
      isEmpty: false,
      hasInconsistency: false,
      hasUnconfirmed: false,
    });
  });

  it("medida desconhecida em projeto deixa incompleto, distinto de inválido (EC-04)", () => {
    const opened = open(
      replaceWall(fixtureA, "east", (wall) => ({
        ...wall,
        height: { value: null, source: null, status: "unknown" },
      })),
    );

    expect(opened.kind).toBe("incomplete");
    expect(opened).toMatchObject({
      issues: [{ code: "measurement.unknown", entityId: "east" }],
    });
  });

  it.each(
    invalidCases.flatMap((item) =>
      item.kind === "polygon" ? [] : [[item.name, item] as const],
    ),
  )("Fixture G, %s, não fica pronta", (_, item) => {
    // Em memória, como a fixture define: a cópia por JSON trocaria o `NaN` por `null`.
    const input: unknown =
      item.kind === "json" ? JSON.parse(item.text) : item.input;
    const opened = openProject(input);
    const { category, code } = item.expected;
    const kind =
      category === "unsupported"
        ? "unsupported"
        : code === "measurement.unknown"
          ? "incomplete"
          : "invalid";

    expect(opened.kind).toBe(kind);
    expect(
      "issues" in opened && opened.issues.map((issue) => issue.code),
    ).toContain(code);
  });

  it("as 20 entradas da Fixture G que são projetos estão cobertas", () => {
    expect(invalidCases.filter(({ kind }) => kind !== "polygon")).toHaveLength(
      20,
    );
  });

  it("inválido traz os problemas e diz se a lista foi cortada (EC-03)", () => {
    const walls = Array.from({ length: 120 }, (_, index) => ({
      ...fixtureA.walls[0],
      id: `thin-${String(index)}`,
      thickness: { value: 1, source: "user", status: "confirmed" },
    }));
    const opened = open({ ...fixtureA, walls: [...fixtureA.walls, ...walls] });

    expect(opened.kind).toBe("invalid");
    expect(opened).toMatchObject({ truncated: true });
    expect("issues" in opened && opened.issues).toHaveLength(100);
  });

  it("não suportado misturado a outro erro é inválido", () => {
    const [island] = invalidCases.filter(
      ({ expected }) => expected.code === "room.hole_unsupported",
    );
    if (island?.kind !== "project") throw new Error("Fixture G mudou");
    const input = fromOutside(island.input) as Project;
    const opened = open(
      replaceWall(input, "south", (wall) => ({
        ...wall,
        height: { value: 1, source: "user", status: "confirmed" },
      })),
    );

    expect(opened.kind).toBe("invalid");
  });

  it("referência inexistente é inválido (EC-06)", () => {
    const opened = open({
      ...fixtureA,
      rooms: [
        { ...fixtureA.rooms[0], walls: [{ wallId: "nowhere", side: "left" }] },
      ],
    });

    expect(opened.kind).toBe("invalid");
  });

  it.each([
    ["nulo", null],
    ["texto", "{}"],
    ["número", 42],
    ["lista", []],
    ["objeto vazio", {}],
  ])("%s é inválido", (_, input) => {
    expect(openProject(input).kind).toBe("invalid");
  });
});

describe("openProject: rascunho (EC-05, FR-014)", () => {
  it("rascunho com problemas, a Fixture L, é só rascunho", () => {
    expect(open(unfinishedHouse.draft)).toEqual({ kind: "draft" });
  });

  it("rascunho sem nenhum problema continua rascunho", () => {
    expect(open({ ...fixtureA, kind: "draft" })).toEqual({ kind: "draft" });
  });

  it("rascunho malformado é inválido", () => {
    const opened = open({ ...fixtureA, kind: "draft", walls: "nenhuma" });

    expect(opened.kind).toBe("invalid");
  });
});

describe("openProject: marca falsa (FR-011, SEC-001)", () => {
  it("objeto que se diz projeto, com parede impossível, é inválido", () => {
    const fake = replaceWall(fixtureA, "south", (wall) => ({
      ...wall,
      thickness: { value: -150, source: "user", status: "confirmed" },
    })) as Project;

    expect(open(fake).kind).toBe("invalid");
  });

  it("objeto que imita a própria situação pronta é inválido", () => {
    const fake = {
      kind: "ready",
      project: fixtureA,
      isEmpty: false,
      hasInconsistency: false,
      hasUnconfirmed: false,
    };

    expect(open(fake).kind).toBe("invalid");
  });

  it("projeto válido com campo a mais é inválido", () => {
    expect(open({ ...fixtureA, trusted: true }).kind).toBe("invalid");
  });
});

describe("openProject: avisos independentes", () => {
  it("projeto vazio fica pronto e vazio, sem aviso (EC-01)", () => {
    expect(ready(emptyProject)).toMatchObject({
      isEmpty: true,
      hasInconsistency: false,
      hasUnconfirmed: false,
    });
  });

  it("só com paredes não é vazio (EC-02)", () => {
    expect(ready({ ...fixtureA, rooms: [] }).isEmpty).toBe(false);
  });

  it("P: medida não confirmada liga só o seu aviso (EC-09)", () => {
    const opened = ready(unconfirmedRoom.project);
    const { expected } = unconfirmedRoom;
    const room = opened.analysis.rooms.find(({ id }) => id === expected.roomId);

    expect(opened.kind).toBe(expected.kind);
    expect(opened.hasUnconfirmed).toBe(expected.hasUnconfirmed);
    expect(opened.hasInconsistency).toBe(expected.hasInconsistency);
    expect(room).toMatchObject({
      available: true,
      usableAreaMm2: expected.areaM2 * 1_000_000,
      isConfirmed: expected.isConfirmed,
    });
  });

  it("I: cota confirmada divergente liga só a inconsistência (EC-10, FR-012)", () => {
    expect(ready(dimensionedRoom.project)).toMatchObject({
      hasInconsistency: true,
      hasUnconfirmed: false,
    });
  });

  it("cotas confirmadas em conflito ligam a inconsistência (EC-10)", () => {
    const opened = ready(
      withDimensions(fixtureA, [
        dimension("one", 5000),
        dimension("other", 5100),
      ]),
    );

    expect(opened.analysis.issues.map(({ code }) => code)).toContain(
      "dimension.conflict",
    );
    expect(opened.hasInconsistency).toBe(true);
  });

  it("os dois avisos podem aparecer juntos (FR-010)", () => {
    expect(
      ready(
        withDimensions(unconfirmedRoom.project, [dimension("length", 5050)]),
      ),
    ).toMatchObject({ hasInconsistency: true, hasUnconfirmed: true });
  });

  it("cota divergente não confirmada é só não confirmada", () => {
    expect(
      ready(
        withDimensions(fixtureA, [dimension("length", 5050, "unconfirmed")]),
      ),
    ).toMatchObject({ hasInconsistency: false, hasUnconfirmed: true });
  });

  it.each([
    ["início de parede", "start"],
    ["fim de parede", "end"],
    ["altura", "height"],
    ["base", "baseElevation"],
  ] as const)("%s não confirmado liga o aviso", (_, field) => {
    const opened = ready(
      replaceWall(fixtureA, "west", (wall) => ({
        ...wall,
        [field]: { ...wall[field], status: "unconfirmed" },
      })),
    );

    expect(opened.hasUnconfirmed).toBe(true);
  });

  it("medida de abertura não confirmada liga o aviso", () => {
    const [door, ...rest] = referenceHouse.project.openings;
    if (door === undefined) throw new Error("Fixture F mudou");
    const opened = ready({
      ...referenceHouse.project,
      openings: [
        { ...door, width: { ...door.width, status: "unconfirmed" } },
        ...rest,
      ],
    });

    expect(opened.hasUnconfirmed).toBe(true);
  });

  it("limite virtual não confirmado liga o aviso", () => {
    const [boundary, ...rest] = referenceHouse.project.virtualBoundaries;
    if (boundary === undefined) throw new Error("Fixture F mudou");
    const opened = ready({
      ...referenceHouse.project,
      virtualBoundaries: [
        { ...boundary, end: { ...boundary.end, status: "unconfirmed" } },
        ...rest,
      ],
    });

    expect(opened.hasUnconfirmed).toBe(true);
  });

  it.each([
    ["A", fixtureA],
    ["F", referenceHouse.project],
    ["P", unconfirmedRoom.project],
    [
      "cota não confirmada",
      withDimensions(fixtureA, [dimension("length", 5000, "unconfirmed")]),
    ],
  ])(
    "sem inconsistência, %s tem aviso de não confirmada contrário à confirmação do Geometry Core",
    (_, project) => {
      const opened = ready(project);

      expect(opened.hasInconsistency).toBe(false);
      expect(opened.hasUnconfirmed).toBe(
        !opened.analysis.dimensionallyConfirmed,
      );
    },
  );
});

describe("openProject: entrada", () => {
  it("não altera a entrada e devolve uma cópia (FR-004)", () => {
    const input = deepFreeze(fromOutside(referenceHouse.project));
    const before = JSON.stringify(input);
    const opened = openProject(input);

    expect(JSON.stringify(input)).toBe(before);
    expect(opened.kind).toBe("ready");
    expect(opened.kind === "ready" && opened.project).not.toBe(input);
  });

  it("é determinístico", () => {
    expect(open(referenceHouse.project)).toEqual(open(referenceHouse.project));
  });
});

function deepFreeze<Value>(value: Value): Value {
  if (typeof value === "object" && value !== null) {
    for (const item of Object.values(value)) deepFreeze(item);
    Object.freeze(value);
  }
  return value;
}

describe("describeProject (S1)", () => {
  it("classifica o projeto já validado igual a openProject, sem validar de novo", () => {
    for (const project of [
      fixtureA,
      referenceHouse.project,
      unconfirmedRoom.project,
    ]) {
      const analysis = analyzeProject(project);
      expect(describeProject(project, analysis)).toEqual(ready(project));
    }
  });

  it("usa a análise recebida, sem recalcular", () => {
    const analysis = analyzeProject(fixtureA);
    expect(describeProject(fixtureA, analysis).analysis).toBe(analysis);
    expect(describeProject(fixtureA, analysis).project).toBe(fixtureA);
  });
});
