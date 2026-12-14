import { describe, expect, it } from "vitest";
import { buildProject, buildWall } from "../fixtures/build.ts";
import { integratedRooms, partitionedRoom } from "../fixtures/integrated.ts";
import { referenceHouse } from "../fixtures/reference-house.ts";
import { diagonalRoom, lShapedRoom } from "../fixtures/rooms.ts";
import type { Project } from "../project/types.ts";
import { attachmentsOf } from "./attachments.ts";

/** Ligações lidas das plantas de specs/002-geometry-core/contracts/fixtures.md. */

const summaryOf = (project: Project, wallId: string) => {
  const found = attachmentsOf(project, wallId);
  if (!found) throw new Error("A parede não existe.");
  return {
    links: found.links.map(({ wall, ends }) => [wall.id, ...ends].join(" ")),
    boundaries: found.boundaries.map(({ boundary, end }) =>
      [boundary.id, end].join(" "),
    ),
    supported: [found.isSupported.start, found.isSupported.end],
  };
};

describe("attachmentsOf", () => {
  it("parede que passa por T dos dois lados, com limite virtual (Fixture F)", () => {
    expect(summaryOf(referenceHouse.project, "middle")).toEqual({
      // `south` e `north` sustentam as pontas de `middle`, e nenhuma ponta delas se apoia nela.
      links: ["bedroom-north start", "north", "south"],
      boundaries: ["living-kitchen end"],
      supported: [true, true],
    });
  });

  it("parede externa com cantos, T e divisória (Fixture F)", () => {
    expect(summaryOf(referenceHouse.project, "south")).toEqual({
      links: ["east start", "middle start", "partition start", "west end"],
      boundaries: [],
      supported: [true, true],
    });
  });

  it("divisória tem uma ponta solta (Fixtures F e J)", () => {
    expect(summaryOf(referenceHouse.project, "partition")).toEqual({
      links: ["south"],
      boundaries: [],
      supported: [true, false],
    });
    expect(summaryOf(partitionedRoom.project, "partition").supported).toContain(
      false,
    );
  });

  it("ambiente em L, diagonal e ambientes integrados (Fixtures C, D e H)", () => {
    expect(summaryOf(lShapedRoom.project, "inner-east").links).toEqual([
      "inner-north end",
      "north start",
    ]);
    expect(summaryOf(diagonalRoom.project, "diagonal").links).toEqual([
      "east end",
      "north start",
    ]);
    expect(summaryOf(integratedRooms.project, "south").boundaries).toEqual([
      "living-kitchen start",
    ]);
  });

  it("cruz: a outra parede só passa, sem ponta apoiada (Fixture M da SPEC-003)", () => {
    const project = buildProject("cross", "Cruz", [
      buildWall("a", [-2000, 0], [2000, 0], 150),
      buildWall("b", [0, -2000], [0, 2000], 100),
    ]);
    expect(summaryOf(project, "a")).toEqual({
      links: ["b"],
      boundaries: [],
      supported: [false, false],
    });
  });

  it("ponta a 1 mm do eixo está apoiada, e a 1,1 mm não está", () => {
    const at = (y: number) =>
      summaryOf(
        buildProject("near", "Perto", [
          buildWall("host", [0, 0], [4000, 0], 150),
          buildWall("branch", [2000, y], [2000, 2000], 100),
        ]),
        "host",
      ).links;
    expect(at(1)).toEqual(["branch start"]);
    expect(at(1.1)).toEqual([]);
  });

  it("não depende da ordem das listas, e devolve `null` para parede inexistente", () => {
    const { project } = referenceHouse;
    const reversed = { ...project, walls: project.walls.toReversed() };
    expect(summaryOf(reversed, "south")).toEqual(summaryOf(project, "south"));
    expect(attachmentsOf(project, "nowhere")).toBeNull();
  });
});
