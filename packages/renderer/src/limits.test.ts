import {
  MAX_OPENINGS,
  MAX_ROOMS,
  MAX_WALLS,
  MIN_WALL_THICKNESS_MM,
} from "@repo/geometry/limits";
import { describe, expect, it } from "vitest";
import {
  EYE_HEIGHT_MM,
  FRAME_DEPTH_MM,
  FRAME_WIDTH_MM,
  HIDE_WALL_SINE,
  MAX_SCENE_TRIANGLES,
  MIN_FRAME_MM,
  MIN_VIEWPOINT_CLEARANCE_MM,
  SHOW_WALL_SINE,
} from "./limits.ts";

/** Valores de data-model.md § Constantes. Mudar um deles exige mudar o documento antes. */
describe("limites", () => {
  it("têm os valores documentados", () => {
    expect({
      MAX_SCENE_TRIANGLES,
      EYE_HEIGHT_MM,
      MIN_VIEWPOINT_CLEARANCE_MM,
      HIDE_WALL_SINE,
      SHOW_WALL_SINE,
      FRAME_WIDTH_MM,
      FRAME_DEPTH_MM,
      MIN_FRAME_MM,
    }).toEqual({
      MAX_SCENE_TRIANGLES: 100_000,
      EYE_HEIGHT_MM: 1_600,
      MIN_VIEWPOINT_CLEARANCE_MM: 300,
      HIDE_WALL_SINE: 0.1,
      SHOW_WALL_SINE: 0,
      FRAME_WIDTH_MM: 50,
      FRAME_DEPTH_MM: 60,
      MIN_FRAME_MM: 5,
    });
  });

  it("o teto de triângulos parte dos limites do Geometry Core usados na R-08", () => {
    // A estimativa de menos de 60.000 triângulos supõe estes limites. Se mudarem, o teto precisa ser revisto.
    expect({ MAX_WALLS, MAX_OPENINGS, MAX_ROOMS }).toEqual({
      MAX_WALLS: 200,
      MAX_OPENINGS: 200,
      MAX_ROOMS: 50,
    });
  });

  it("a ocultação tem histerese, para a parede não piscar", () => {
    expect(HIDE_WALL_SINE).toBeGreaterThan(SHOW_WALL_SINE);
    expect(Math.asin(HIDE_WALL_SINE) * (180 / Math.PI)).toBeCloseTo(5.74, 2);
  });

  it("as medidas de apresentação são coerentes entre si", () => {
    expect(MIN_FRAME_MM).toBeLessThan(FRAME_WIDTH_MM);
    expect(MIN_FRAME_MM).toBeLessThan(MIN_WALL_THICKNESS_MM);
    expect(MIN_VIEWPOINT_CLEARANCE_MM).toBeLessThan(EYE_HEIGHT_MM);
  });
});
