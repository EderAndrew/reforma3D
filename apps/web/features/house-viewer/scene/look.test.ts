import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import {
  MAX_PITCH,
  lookToward,
  turnLook,
  verticalFovOf,
  type Look,
} from "./look";

/** Direção real de uma câmera do Three.js com esse olhar, montada como na cena. */
function directionOf({ yaw, pitch }: Look) {
  const camera = new PerspectiveCamera();
  camera.rotation.set(pitch, yaw, 0, "YXZ");
  camera.updateMatrixWorld();
  return camera.getWorldDirection(new Vector3());
}

describe("olhar da visão interna", () => {
  it.each([
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [0.6, -0.8],
  ])("começa na direção pedida, (%f, %f)", (x, z) => {
    const direction = directionOf(lookToward([x, 0, z]));
    expect(direction.x).toBeCloseTo(x, 9);
    expect(direction.y).toBeCloseTo(0, 9);
    expect(direction.z).toBeCloseTo(z, 9);
  });

  it("gira para a esquerda e para cima com valores positivos", () => {
    const start = lookToward([0, 0, -1]);
    expect(directionOf(turnLook(start, Math.PI / 2, 0)).x).toBeCloseTo(-1, 9);
    expect(directionOf(turnLook(start, 0, 0.5)).y).toBeGreaterThan(0);
  });

  it("dá a volta completa e limita a inclinação a 60°", () => {
    const start = lookToward([0, 0, -1]);
    const full = turnLook(start, 2 * Math.PI, 0);
    expect(directionOf(full).distanceTo(directionOf(start))).toBeLessThan(1e-9);
    expect(turnLook(start, 0, 9).pitch).toBe(MAX_PITCH);
    expect(turnLook(start, 0, -9).pitch).toBe(-MAX_PITCH);
    expect((MAX_PITCH * 180) / Math.PI).toBeCloseTo(60, 9);
  });

  it.each([
    [1600, 500],
    [600, 600],
    [270, 416],
  ])("mostra 70° na horizontal em %i × %i", (width, height) => {
    const camera = new PerspectiveCamera(
      (verticalFovOf(width, height) * 180) / Math.PI,
      width / height,
    );
    const radians = (35 * Math.PI) / 180;
    const edge = new Vector3(Math.sin(radians), 0, -Math.cos(radians));
    expect(edge.project(camera).x).toBeCloseTo(1, 9);
  });

  it("sem área de desenho, devolve uma abertura utilizável (EC-33)", () => {
    expect(verticalFovOf(0, 0)).toBeCloseTo((70 * Math.PI) / 180, 9);
    expect(verticalFovOf(800, 0)).toBeGreaterThan(0);
  });
});
