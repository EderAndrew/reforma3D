import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import { buildHouseScene } from "@repo/renderer/house-scene";
import { openProject } from "@repo/renderer/open-project";
import { expect, it } from "vitest";

it("gera a sala de 4,00 × 5,00 m, sem navegador nem GPU", () => {
  // 1. Aceita qualquer valor. Só `ready` pode ser desenhado.
  const opened = openProject(rectangularRoom.project);
  if (opened.kind !== "ready") throw new Error(opened.kind);

  // 2. Gera a casa inteira, ou diz por que não.
  const result = buildHouseScene(opened.project, opened.analysis);
  if (!result.ok) throw new Error(result.reason);
  const { bounds, floors, origin, walls } = result.scene;

  // 3. Metros, com a casa centrada: 4,30 × 5,30 m por fora e 2,70 m de altura.
  expect(origin).toEqual({ xMm: 2000, yMm: 2500 });
  expect(bounds).toEqual({ min: [-2.15, 0, -2.65], max: [2.15, 2.7, 2.65] });

  // 4. Uma malha por parede. Cada trecho diz de onde veio.
  expect(walls.map(({ wallId }) => wallId)).toEqual([
    "east",
    "north",
    "south",
    "west",
  ]);
  const [floor] = floors.parts;
  expect(floor).toMatchObject({ role: "floor", origin: { roomId: "room" } });

  // 5. Três vértices por triângulo, três números por vértice, sem índice.
  let areaM2 = 0;
  for (let i = 0; i < floors.positions.length; i += 9) {
    const [ax = 0, , az = 0, bx = 0, , bz = 0, cx = 0, , cz = 0] =
      floors.positions.subarray(i, i + 9);
    areaM2 += Math.abs((bx - ax) * (cz - az) - (cx - ax) * (bz - az)) / 2;
  }
  expect(areaM2).toBeCloseTo(20, 4);
});
