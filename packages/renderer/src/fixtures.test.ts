import { validateProject } from "@repo/geometry/validation";
import { describe, expect, it } from "vitest";
import {
  crossingWalls,
  lowHostTallBranch,
  raisedWall,
  stackedOpenings,
  tallHostLowBranch,
  unconfirmedRoom,
} from "./fixtures.ts";

const fixtures = {
  crossingWalls,
  lowHostTallBranch,
  tallHostLowBranch,
  raisedWall,
  unconfirmedRoom,
  stackedOpenings,
};

describe("fixtures gráficas", () => {
  it.each(Object.entries(fixtures))(
    "%s é aceita pela validação do Geometry Core",
    (_, { project }) => {
      const result = validateProject(JSON.parse(JSON.stringify(project)));

      expect(result).toEqual({ ok: true, value: project });
    },
  );

  it("têm identificadores de projeto distintos", () => {
    const ids = Object.values(fixtures).map(({ project }) => project.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it("P difere da Fixture A só na confirmação da espessura leste", () => {
    const east = unconfirmedRoom.project.walls.find(({ id }) => id === "east");

    expect(east?.thickness).toEqual({
      value: 150,
      source: "inferred",
      status: "unconfirmed",
    });
  });
});
