import { describe, expect, it } from "vitest";
import * as limits from "./limits.ts";

describe("limites e tolerâncias", () => {
  it("coincidem com a R-03, a R-05 e com data-model.md, sem nenhum a mais", () => {
    // Valores copiados à mão dos documentos.
    expect({ ...limits }).toEqual({
      // R-03
      COMPUTATION_EPSILON_MM: 0.000001,
      COINCIDENCE_TOLERANCE_MM: 1,
      PARALLEL_TOLERANCE_RAD: 0.001,
      MIN_SHARED_STRETCH_MM: 10,
      MIN_ROOM_AREA_MM2: 10_000,
      AREA_EPSILON_MM2: 1,
      DIMENSION_DIVERGENCE_TOLERANCE_MM: 10,
      // R-05
      MIN_JUNCTION_ANGLE_RAD: 0.2617993877991494,
      MAX_CORNER_DISTANCE_RATIO: 4,
      // data-model.md § Parede
      MIN_WALL_THICKNESS_MM: 10,
      MAX_WALL_THICKNESS_MM: 1_000,
      MIN_WALL_HEIGHT_MM: 100,
      MAX_WALL_HEIGHT_MM: 10_000,
      MAX_BASE_ELEVATION_MM: 10_000,
      // data-model.md § Limites
      MAX_COORDINATE_MM: 100_000,
      MIN_WALL_LENGTH_MM: 10,
      MIN_VIRTUAL_BOUNDARY_LENGTH_MM: 10,
      MAX_OPENING_SIZE_MM: 20_000,
      MAX_DIMENSION_VALUE_MM: 300_000,
      MAX_WALLS: 200,
      MAX_ROOMS: 50,
      MAX_OPENINGS: 200,
      MAX_VIRTUAL_BOUNDARIES: 50,
      MAX_DIMENSIONS: 300,
      MAX_FACES_PER_ROOM: 400,
      MAX_JUNCTIONS: 1_000,
      MAX_POLYGON_VERTICES: 1_000,
      MAX_ID_LENGTH: 64,
      MAX_NAME_LENGTH: 100,
      MAX_DEPTH: 10,
      MAX_VALUES: 50_000,
      MAX_JSON_LENGTH: 1_048_576,
      MAX_ISSUES: 100,
      MAX_ISSUE_TEXT_LENGTH: 64,
    });
  });

  it("a maior distância possível entre dois pontos cabe em uma cota", () => {
    const diagonal = Math.hypot(
      2 * limits.MAX_COORDINATE_MM,
      2 * limits.MAX_COORDINATE_MM,
    );
    expect(diagonal).toBeLessThan(limits.MAX_DIMENSION_VALUE_MM);
  });
});
