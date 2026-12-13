import { describe, expect, it } from "vitest";
import {
  buildProject,
  buildRoom,
  buildVirtualBoundary,
  buildWall,
} from "../fixtures/build.ts";
import type { Draft } from "../project/types.ts";
import { checkDocument } from "./check.ts";

const UNKNOWN = { value: null, source: null, status: "unknown" } as const;

/** Dois ambientes separados por uma linha quebrada: `v1` e `v2` se encontram em (3500, 2000). */
const project = buildProject(
  "p",
  "Divisa quebrada",
  [
    buildWall("south", [-75, -75], [6075, -75], 150),
    buildWall("east", [6075, -75], [6075, 4075], 150),
    buildWall("north", [6075, 4075], [-75, 4075], 150),
    buildWall("west", [-75, 4075], [-75, -75], 150),
  ],
  [
    buildRoom("a", "A", { left: ["south", "west", "north"] }),
    buildRoom("b", "B", { left: ["south", "east", "north"] }),
  ],
  [
    buildVirtualBoundary("v1", [3000, -75], [3500, 2000], ["a", "b"]),
    buildVirtualBoundary("v2", [3500, 2000], [3000, 4075], ["a", "b"]),
  ],
);

describe("medidas desconhecidas (FR-091, EC-28)", () => {
  it("um limite que depende do ponto que falta herda a causa e não corta a planta", () => {
    const draft: Draft = {
      ...project,
      kind: "draft",
      virtualBoundaries: project.virtualBoundaries.map((item) =>
        item.id === "v2" ? { ...item, start: UNKNOWN } : item,
      ),
    };
    const { issues, measured, geometry } = checkDocument(draft);
    const cause = {
      code: "measurement.unknown",
      entityId: "v2",
      field: "virtualBoundaries[1].start.value",
    };
    expect(issues).toMatchObject([cause]);
    expect(measured.boundaries).toMatchObject([
      { id: "v1", available: false, causes: [cause] },
      { id: "v2", available: false, causes: [cause] },
    ]);
    expect(
      geometry.contours.flatMap(({ virtualBoundaryIds }) => [
        ...virtualBoundaryIds,
      ]),
    ).toEqual([]);
  });

  it("sem a planta, o limite soma a causa dele às das paredes", () => {
    const draft: Draft = {
      ...project,
      kind: "draft",
      walls: project.walls.map((wall) =>
        wall.id === "south" ? { ...wall, thickness: UNKNOWN } : wall,
      ),
      virtualBoundaries: project.virtualBoundaries.map((item) =>
        item.id === "v2" ? { ...item, end: UNKNOWN } : item,
      ),
    };
    const { geometry, measured } = checkDocument(draft);
    expect(geometry.isComplete).toBe(false);
    expect(
      measured.boundaries.map((item) =>
        item.available ? [] : item.causes.map(({ entityId }) => entityId),
      ),
    ).toEqual([["south"], ["v2", "south"]]);
    for (const { measures } of measured.rooms)
      expect(measures).toMatchObject({ available: false });
  });
});
