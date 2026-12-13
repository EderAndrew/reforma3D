import { expect, it } from "vitest";
import { distanceToSegment } from "./planar.ts";

it.each([
  ["ao lado do meio", { x: 5, y: 3 }, 3],
  ["antes do início", { x: -3, y: 4 }, 5],
  ["depois do fim", { x: 13, y: -4 }, 5],
  ["sobre o segmento", { x: 7, y: 0 }, 0],
])("distância até o segmento: %s", (_, point, distanceMm) => {
  const segment = { start: { x: 0, y: 0 }, end: { x: 10, y: 0 } };
  expect(distanceToSegment(point, segment)).toBe(distanceMm);
});
