import { expect, it } from "vitest";
import { typeOf } from "@repo/furniture/catalog";
import { checkObject } from "@repo/furniture/object";
import { frameOf } from "@repo/furniture/frame";

it("confere o sofá padrão girado 90° e acha os cantos", () => {
  const sofa = typeOf("sofa");
  const checked = checkObject({
    id: "objeto-1",
    type: "sofa",
    typeVersion: sofa.version,
    name: sofa.name,
    widthMm: 2000,
    depthMm: 900,
    heightMm: 850,
    sizeOrigin: { width: "catalog", depth: "catalog", height: "catalog" },
    position: { xMm: 2000, yMm: 2500 },
    rotationDeg: 90,
    elevationMm: 0,
  });
  if (!checked.ok) throw new Error(checked.issue.code);

  expect(frameOf(checked.value).corners).toEqual([
    [2450, 1500],
    [2450, 3500],
    [1550, 3500],
    [1550, 1500],
  ]);
});
