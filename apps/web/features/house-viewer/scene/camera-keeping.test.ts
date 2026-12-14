import { analyzeProject } from "@repo/geometry/analysis";
import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import { sceneOriginOf, toScene } from "@repo/renderer/coordinates";
import { frameOverview, frameTop } from "@repo/renderer/framing";
import { describe, expect, it } from "vitest";

import { interiorPosition, overviewLimits, topLimits } from "./camera-keeping";

/** A câmera da pessoa não se move por causa de uma edição (FR-081, FR-082, EC-32, EC-72). */

const analysis = analyzeProject(rectangularRoom.project);
const room = analysis.rooms[0];
if (!room?.available) throw new Error("sem ambiente");
const origin = sceneOriginOf(analysis.bounds);
const xs = room.polygon.map(({ x }) => x);
const ys = room.polygon.map(({ y }) => y);
const [minX, maxX] = [Math.min(...xs), Math.max(...xs)];
const midY = (Math.min(...ys) + Math.max(...ys)) / 2;
const eye = (x: number) => toScene({ x, y: midY, z: 1600 }, origin);
const newPoint = eye((minX + maxX) / 2);

describe("interiorPosition", () => {
  it("fica onde está enquanto tem 300 mm de folga, devolvendo o mesmo objeto", () => {
    const held = eye(minX + 300);
    expect(interiorPosition(held, newPoint, room, origin)).toBe(held);
  });

  it("vai ao ponto de observação novo quando a folga acaba ou o ponto sai do ambiente", () => {
    expect(interiorPosition(eye(minX + 299), newPoint, room, origin)).toBe(
      newPoint,
    );
    expect(interiorPosition(eye(minX - 500), newPoint, room, origin)).toBe(
      newPoint,
    );
  });
});

describe("limites com a câmera parada", () => {
  const size = { width: 1200, height: 800 };
  const small = { min: [-2, 0, -1.5], max: [2, 2.6, 1.5] } as const;
  const large = { min: [-20, 0, -15], max: [22, 2.6, 15] } as const;

  it("no enquadramento inicial, são os do enquadramento", () => {
    const { target, minDistance, maxDistance, near, far } = frameOverview(
      small,
      size,
    );
    expect(
      overviewLimits(frameOverview(small, size), {
        target,
        distance: (minDistance + maxDistance) / 2,
      }),
    ).toEqual({ minDistance, maxDistance, near, far });
    const top = frameTop(small, size);
    expect(topLimits(top, { zoom: top.zoom, height: top.position[1] })).toEqual(
      {
        minZoom: top.zoom,
        maxZoom: top.maxZoom,
        near: top.near,
        far: top.far,
      },
    );
  });

  it("a visão 3D cabe onde está quando a casa cresce, sem cortar nada perto", () => {
    const before = frameOverview(small, size);
    const after = frameOverview(large, size);
    const held = { target: before.target, distance: before.minDistance };
    const limits = overviewLimits(after, held);
    expect(limits.minDistance).toBeCloseTo(held.distance, 9);
    expect(limits.maxDistance).toBe(after.maxDistance);
    expect(limits.near).toBe(0.05);
    expect(limits.far).toBeCloseTo(after.far + 1, 9);
  });

  it("a visão 3D cabe onde está quando a casa encolhe, sem cortar nada longe", () => {
    const before = frameOverview(large, size);
    const after = frameOverview(small, size);
    const held = { target: before.target, distance: before.maxDistance };
    const limits = overviewLimits(after, held);
    expect(limits.maxDistance).toBeCloseTo(held.distance, 9);
    expect(limits.far).toBeGreaterThan(held.distance);
  });

  it("a vista superior mantém a aproximação e a altura nos dois sentidos", () => {
    const [a, b] = [frameTop(small, size), frameTop(large, size)];
    expect(topLimits(b, { zoom: a.maxZoom, height: 10 }).maxZoom).toBe(
      a.maxZoom,
    );
    expect(topLimits(a, { zoom: b.zoom, height: 10 })).toMatchObject({
      minZoom: b.zoom,
      near: a.near + 10 - a.position[1],
      far: a.far + 10 - a.position[1],
    });
  });
});
