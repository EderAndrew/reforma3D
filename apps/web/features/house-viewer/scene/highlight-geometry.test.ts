import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { buildHouseScene, type HouseScene } from "@repo/renderer/house-scene";
import { describe, expect, it } from "vitest";

import { highlightOf, outlineOf } from "./highlight-geometry";

/** O destaque usa só os triângulos que a cena já tem (R-08, FR-030). */

const project = referenceHouse.project;
const built = buildHouseScene(project, analyzeProject(project));
if (!built.ok) throw new Error(built.reason);
const scene: HouseScene = built.scene;

const triangles = (positions: Float32Array) => positions.length / 9;
const wallOf = (id: string) => {
  const wall = scene.walls.find(({ wallId }) => wallId === id);
  if (!wall) throw new Error(id);
  return wall;
};

describe("outlineOf", () => {
  it("um retângulo de dois triângulos tem só as quatro bordas, sem a diagonal", () => {
    const quad = new Float32Array([
      0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0,
    ]);
    expect(outlineOf(quad).length / 6).toBe(4);
  });

  it("um cubo fechado tem as doze arestas, e não as diagonais das faces", () => {
    const v = (x: number, y: number, z: number) => [x, y, z];
    const face = (a: number[], b: number[], c: number[], d: number[]) => [
      ...a,
      ...b,
      ...c,
      ...a,
      ...c,
      ...d,
    ];
    const cube = new Float32Array([
      ...face(v(0, 0, 0), v(1, 0, 0), v(1, 1, 0), v(0, 1, 0)),
      ...face(v(0, 0, 1), v(0, 1, 1), v(1, 1, 1), v(1, 0, 1)),
      ...face(v(0, 0, 0), v(0, 0, 1), v(1, 0, 1), v(1, 0, 0)),
      ...face(v(0, 1, 0), v(1, 1, 0), v(1, 1, 1), v(0, 1, 1)),
      ...face(v(0, 0, 0), v(0, 1, 0), v(0, 1, 1), v(0, 0, 1)),
      ...face(v(1, 0, 0), v(1, 0, 1), v(1, 1, 1), v(1, 1, 0)),
    ]);
    expect(outlineOf(cube).length / 6).toBe(12);
  });
});

describe("highlightOf, na Fixture F", () => {
  it("parede: os triângulos dela, e a marca no piso", () => {
    const found = highlightOf(scene, { kind: "wall", wallId: "middle" });
    expect(found?.wallId).toBe("middle");
    expect(triangles(found?.fill ?? new Float32Array())).toBe(
      triangles(wallOf("middle").solid.positions),
    );
    expect(found?.edges.length).toBeGreaterThan(0);
    expect(found?.footprint?.length).toBeGreaterThan(0);
  });

  it("lado: só os trechos daquele lado e ambiente, e menos que a parede", () => {
    const face = highlightOf(scene, {
      kind: "face",
      wallId: "partition",
      side: "left",
      roomId: "living",
    });
    const wall = highlightOf(scene, { kind: "wall", wallId: "partition" });
    expect(triangles(face?.fill ?? new Float32Array())).toBeGreaterThan(0);
    expect(triangles(face?.fill ?? new Float32Array())).toBeLessThan(
      triangles(wall?.fill ?? new Float32Array()),
    );
  });

  it("os dois lados da divisória são trechos diferentes", () => {
    const [left, right] = (["left", "right"] as const).map((side) =>
      highlightOf(scene, {
        kind: "face",
        wallId: "partition",
        side,
        roomId: "living",
      }),
    );
    expect(left?.fill).not.toEqual(right?.fill);
  });

  it("lado de fora: os trechos que não são de ambiente", () => {
    const outside = highlightOf(scene, {
      kind: "face",
      wallId: "south",
      side: "right",
      roomId: null,
    });
    expect(triangles(outside?.fill ?? new Float32Array())).toBeGreaterThan(0);
  });

  it("ambiente: o piso dele, sem parede", () => {
    const room = highlightOf(scene, { kind: "room", roomId: "kitchen" });
    expect(room?.wallId).toBeNull();
    expect(room?.footprint).toBeNull();
    expect(triangles(room?.fill ?? new Float32Array())).toBeGreaterThan(0);
  });

  it("abertura: batente, moldura, vidro e soleira, com a parede que a leva", () => {
    const window = highlightOf(scene, {
      kind: "opening",
      openingId: "living-window",
    });
    const door = highlightOf(scene, {
      kind: "opening",
      openingId: "front-door",
    });
    expect(window?.wallId).toBe("south");
    expect(triangles(window?.fill ?? new Float32Array())).toBeGreaterThan(0);
    expect(door?.fill).not.toEqual(window?.fill);
  });

  it("elemento que não existe não tem destaque", () => {
    expect(
      highlightOf(scene, { kind: "wall", wallId: "nao-existe" }),
    ).toBeNull();
    expect(
      highlightOf(scene, { kind: "room", roomId: "nao-existe" }),
    ).toBeNull();
    expect(
      highlightOf(scene, { kind: "opening", openingId: "nao-existe" }),
    ).toBeNull();
  });
});
