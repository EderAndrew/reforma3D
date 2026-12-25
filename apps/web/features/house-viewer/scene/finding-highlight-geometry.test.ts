import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { buildHouseScene, type HouseScene } from "@repo/renderer/house-scene";
import { objectAt } from "@repo/spatial-validation/fixtures";
import { describe, expect, it } from "vitest";

import { findingHighlightOf, hostWallsOf } from "./finding-highlight-geometry";
import { highlightOf, outlineOf } from "./highlight-geometry";

/** O traço do resultado aberto: as arestas de todos os elementos em uma geometria (R-15, FR-150, FR-153). */
const project = referenceHouse.project;
const built = buildHouseScene(project, analyzeProject(project));
if (!built.ok) throw new Error(built.reason);
const scene: HouseScene = built.scene;

const sofa = objectAt({ id: "s", type: "sofa", at: [5950, 2000] });
const other = objectAt({ id: "r", type: "rug", at: [3000, 1900] });
const objects = [sofa, other];
const door = project.openings[0];
if (!door) throw new Error("sem vão");

const NONE: ReadonlySet<string> = new Set();
const segments = (positions: Float32Array) => positions.length / 6;
const lengthOfEdges = (
  elements: Parameters<typeof findingHighlightOf>[0]["elements"],
  hidden = NONE,
  movingId: string | null = null,
) =>
  segments(
    findingHighlightOf({
      scene,
      objects,
      elements,
      hidden,
      movingId,
    }),
  );

const objectRef = { entity: "object", id: "s" } as const;
const wallRef = { entity: "wall", id: "middle" } as const;
const doorRef = { entity: "opening", id: door.id } as const;

const wallEdges = segments(
  highlightOf(scene, { kind: "wall", wallId: "middle" })?.edges ??
    new Float32Array(),
);

describe("traço do resultado aberto", () => {
  it("um móvel tem as 12 arestas do volume", () => {
    expect(lengthOfEdges([objectRef])).toBe(12);
  });

  it("todos os elementos vão para uma geometria só", () => {
    expect(lengthOfEdges([objectRef, wallRef])).toBe(12 + wallEdges);
  });

  it("um vão usa as arestas dos triângulos dele", () => {
    expect(lengthOfEdges([doorRef])).toBeGreaterThan(0);
  });

  it("parede oculta: o traço vai para a marca no piso, e o vão dela também (FR-153)", () => {
    const wall = scene.walls.find(({ wallId }) => wallId === "middle");
    const footprint = segments(
      outlineOf(wall?.footprint.positions ?? new Float32Array()),
    );
    expect(lengthOfEdges([wallRef], new Set(["middle"]))).toBe(footprint);
    expect(footprint).not.toBe(wallEdges);
    const host = new Set([door.wallId]);
    expect(lengthOfEdges([doorRef], host)).toBe(
      lengthOfEdges([{ entity: "wall", id: door.wallId }], host),
    );
  });

  it("o móvel em movimento fica sem traço, e os outros continuam (FR-122)", () => {
    expect(lengthOfEdges([objectRef, wallRef], NONE, "s")).toBe(wallEdges);
  });

  it("um elemento que não existe não desenha nada", () => {
    expect(lengthOfEdges([{ entity: "object", id: "x" }])).toBe(0);
  });

  it("as paredes que podem ocultar o traço são as citadas e as dos vãos", () => {
    expect(hostWallsOf(scene, [objectRef, wallRef, doorRef])).toEqual(
      new Set(["middle", door.wallId]),
    );
  });
});
