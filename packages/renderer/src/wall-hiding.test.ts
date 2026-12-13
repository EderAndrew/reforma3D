import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import {
  diagonalRoom,
  lShapedRoom,
  rectangularRoom,
} from "@repo/geometry/fixtures/rooms";
import type { Project, Wall } from "@repo/geometry/project";
import { describe, expect, it } from "vitest";
import type { ScenePoint } from "./coordinates.ts";
import { crossingWalls } from "./fixtures.ts";
import { frameOverview } from "./framing.ts";
import { buildHouseScene, type HouseScene } from "./house-scene.ts";
import { hiddenWalls } from "./wall-hiding.ts";

/**
 * Ocultação das paredes externas da frente (FR-120, FR-124, SC-028). Os conjuntos esperados são feitos à mão, pela
 * planta: na cena, +X é a direita e +Z é a frente.
 */

function sceneOf(project: Project): HouseScene {
  const result = buildHouseScene(project, analyzeProject(project));
  if (!result.ok) throw new Error(result.reason);
  return result.scene;
}

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Câmera em volta do centro da casa. 0° é a direita da planta, e 90°, o fundo. */
const around = (degrees: number, distance = 14, height = 10): ScenePoint => [
  distance * Math.cos(radians(degrees)),
  height,
  -distance * Math.sin(radians(degrees)),
];

const opened = (scene: HouseScene, camera: ScenePoint) =>
  [...hiddenWalls(scene.walls, camera, null)].sort();

const house = sceneOf(referenceHouse.project);
const EXTERNAL = ["east", "north", "south", "west"];

describe("Fixture F", () => {
  it.each([
    [1440, 900],
    [390, 844],
    [0, 0],
  ])("ao abrir em %i × %i, ficam ocultas `south` e `east`", (width, height) => {
    const { position } = frameOverview(house.bounds, { width, height });
    expect(opened(house, position)).toEqual(["east", "south"]);
  });

  it.each([
    [0, ["east"]],
    [45, ["east", "north"]],
    [90, ["north"]],
    [135, ["north", "west"]],
    [180, ["west"]],
    [225, ["south", "west"]],
    [270, ["south"]],
    [315, ["east", "south"]],
  ])("a %i°, ocultas as da frente e mais nenhuma", (degrees, expected) => {
    expect(opened(house, around(degrees))).toEqual(expected);
  });

  // Da menor distância fora da casa à maior que a câmera alcança, e nos dois sentidos.
  it.each([
    [7, 1],
    [14, 1],
    [14, -1],
    [40, 1],
  ])(
    "volta completa a %i m, de 1° em 1° (sentido %i): cada externa some e volta uma vez",
    (distance, way) => {
      const changes = new Map<string, { hidden: number; shown: number }>();
      let previous = hiddenWalls(
        house.walls,
        around(-45 * way, distance),
        null,
      );
      const start = [...previous].sort();
      for (let step = 1; step <= 360; step += 1) {
        const camera = around((-45 + step) * way, distance);
        const hidden = hiddenWalls(house.walls, camera, previous);
        for (const id of hidden) expect(EXTERNAL).toContain(id);
        // Lados opostos nunca somem juntos, e sempre há algum lado na frente.
        expect(hidden.has("east") && hidden.has("west")).toBe(false);
        expect(hidden.has("north") && hidden.has("south")).toBe(false);
        expect(hidden.size).toBeGreaterThan(0);
        // Quem está do lado de dentro de uma face vê a parede do lado oposto.
        if (camera[0] < 5.15) expect(hidden.has("east")).toBe(false);
        if (camera[0] > -5.15) expect(hidden.has("west")).toBe(false);
        if (camera[2] < 3.2) expect(hidden.has("south")).toBe(false);
        if (camera[2] > -3.2) expect(hidden.has("north")).toBe(false);

        for (const id of EXTERNAL) {
          const count = changes.get(id) ?? { hidden: 0, shown: 0 };
          if (hidden.has(id) && !previous.has(id)) count.hidden += 1;
          if (!hidden.has(id) && previous.has(id)) count.shown += 1;
          changes.set(id, count);
        }
        previous = hidden;
      }
      expect([...previous].sort()).toEqual(start);
      for (const id of EXTERNAL)
        expect(changes.get(id), id).toEqual({ hidden: 1, shown: 1 });
    },
  );

  it.each(EXTERNAL)(
    "`%s` não alterna com idas e voltas perto do limite (FR-124)",
    (id) => {
      const outward = house.walls.find(({ wallId }) => wallId === id)?.outward;
      if (!outward) throw new Error(`${id} não é externa`);
      const [nx, , nz] = outward.direction;
      /** A 10 m do meio da face, de lado, com o seno dado. */
      const at = (sine: number): ScenePoint => {
        const along = Math.sqrt(1 - sine * sine);
        return [
          outward.point[0] + 10 * (nx * sine - nz * along),
          5,
          outward.point[2] + 10 * (nz * sine + nx * along),
        ];
      };
      const follow = (sines: readonly number[], first: ScenePoint) => {
        let previous = hiddenWalls(house.walls, first, null);
        return sines.map((sine) => {
          previous = hiddenWalls(house.walls, at(sine), previous);
          return previous.has(id);
        });
      };
      const wobble = [0.01, 0.09, 0.02, 0.08, 0.05, 0.09, 0.01];

      // Visível, continua visível. Oculta, continua oculta.
      expect(follow(wobble, at(-0.5))).toEqual(wobble.map(() => false));
      expect(follow(wobble, at(0.5))).toEqual(wobble.map(() => true));
      // Só muda depois de passar do limite do outro lado.
      expect(follow([0.11, 0.05, -0.01, 0.05], at(-0.5))).toEqual([
        true,
        true,
        false,
        false,
      ]);
    },
  );

  it("parada, devolve o mesmo conjunto, sem criar outro (EC-48)", () => {
    for (const camera of [
      around(-45),
      // No plano da face `south`, no meio dela e sobre um canto.
      [9, 5, 3.2],
      [0, 5, 3.2],
      [5.15, 5, 3.2],
    ] as const) {
      const first = hiddenWalls(house.walls, camera, null);
      expect(hiddenWalls(house.walls, camera, first)).toBe(first);
    }
  });

  it("alinhada com uma parede, ela continua visível ao abrir", () => {
    expect(opened(house, [9, 5, 3.2])).toEqual(["east"]);
    expect(opened(house, [0, 5, 3.2])).toEqual([]);
  });

  it("restaurar devolve o conjunto da abertura, qualquer que fosse o anterior (FR-116)", () => {
    // Perto do limite da `east`, o conjunto anterior faz diferença, e por isso recomeça de `null`.
    const camera: ScenePoint = [5.15 + 0.05 * 10, 5, 9.9];
    const cameFromEast = hiddenWalls(
      house.walls,
      camera,
      hiddenWalls(house.walls, around(0), null),
    );
    expect(cameFromEast.has("east")).toBe(true);
    expect(opened(house, camera)).toEqual(["south"]);
  });

  it("de cima da casa, e por dentro, nenhuma some", () => {
    expect(opened(house, [0, 20, 0])).toEqual([]);
    expect(opened(house, [2, 1.6, 1])).toEqual([]);
  });

  it("a altura da câmera não muda o conjunto", () => {
    for (const height of [0.5, 5, 50])
      expect(opened(house, around(-45, 14, height))).toEqual(["east", "south"]);
  });

  it("não altera a entrada", () => {
    const previous = hiddenWalls(house.walls, around(0), null);
    const before = [...previous];
    hiddenWalls(house.walls, around(180), previous);
    expect([...previous]).toEqual(before);
  });
});

describe("outras plantas", () => {
  it("parede diagonal: some com a câmera diante dela", () => {
    const scene = sceneOf(diagonalRoom.project);
    expect(opened(scene, around(37))).toEqual(["diagonal", "east", "north"]);
    expect(opened(scene, around(217))).toEqual(["south", "west"]);
  });

  it("casa côncava: somem todas as que ficam na frente, e as opostas não (EC-51)", () => {
    const scene = sceneOf(lShapedRoom.project);
    expect(opened(scene, around(45))).toEqual([
      "east",
      "inner-east",
      "inner-north",
      "north",
    ]);
    expect(opened(scene, around(225))).toEqual(["south", "west"]);
  });

  it("parede externa só em parte fica sempre visível (EC-49)", () => {
    const measured = <Value>(value: Value) =>
      ({ value, source: "user", status: "confirmed" }) as const;
    const wall = (
      id: string,
      [x1, y1]: readonly [number, number],
      [x2, y2]: readonly [number, number],
    ): Wall => ({
      id,
      start: measured({ x: x1, y: y1 }),
      end: measured({ x: x2, y: y2 }),
      thickness: measured(100),
      height: measured(2700),
      baseElevation: measured(0),
    });
    // Um espaço de 6 × 3 m, e outro de 3 × 3 m atrás da metade esquerda dele.
    const scene = sceneOf({
      ...rectangularRoom.project,
      rooms: [],
      walls: [
        wall("south", [0, 0], [6000, 0]),
        wall("east", [6000, 0], [6000, 3000]),
        wall("between", [6000, 3000], [0, 3000]),
        wall("west", [0, 3000], [0, 0]),
        wall("upper-east", [3000, 3000], [3000, 6000]),
        wall("upper-north", [3000, 6000], [0, 6000]),
        wall("upper-west", [0, 6000], [0, 3000]),
      ],
    });
    let previous: ReadonlySet<string> | null = null;
    for (let degrees = 0; degrees <= 360; degrees += 1) {
      previous = hiddenWalls(scene.walls, around(degrees), previous);
      expect(previous.has("between")).toBe(false);
    }
    expect(opened(scene, around(45))).toEqual([
      "east",
      "upper-east",
      "upper-north",
    ]);
  });

  it("paredes isoladas nunca somem (EC-50)", () => {
    const scene = sceneOf(crossingWalls.project);
    for (let degrees = 0; degrees < 360; degrees += 15)
      expect(opened(scene, around(degrees))).toEqual([]);
  });
});
