import { typeOf } from "@repo/furniture/catalog";
import type { FurnitureObject } from "@repo/furniture/object";
import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import { describe, expect, it } from "vitest";
import { EMPTY_APPEARANCE } from "../src/appearance.ts";
import { type Edit, proposeEdit } from "../src/edits.ts";
import { readHouse, writeHouse } from "../src/house-file.ts";
import { record, redo, startHistory, undo } from "../src/history.ts";
import { type House, openHouse } from "../src/house.ts";

/**
 * Uma parede e um objeto com a mesma identidade, `objeto-1`, convivem (R-03, A-03, SEC-007, EC-45): cada operação mexe
 * só no item citado, e nenhuma referência vale só pela identidade, sem o tipo da entidade.
 */

const SHARED = "objeto-1";

/** A Fixture A com a parede sul renomeada para a identidade do objeto, em todas as referências. */
const project = JSON.parse(
  JSON.stringify(rectangularRoom.project).replaceAll('"south"', `"${SHARED}"`),
) as unknown;

const type = typeOf("sofa");
const sofa: FurnitureObject = {
  id: SHARED,
  type: "sofa",
  typeVersion: type.version,
  name: "Sofá",
  widthMm: type.width.defaultMm,
  depthMm: type.depth.defaultMm,
  heightMm: type.height.defaultMm,
  sizeOrigin: { width: "catalog", depth: "catalog", height: "catalog" },
  position: { xMm: 2000, yMm: 2500 },
  rotationDeg: 0,
  elevationMm: 0,
};

const open = (): House => {
  const opened = openHouse(project, EMPTY_APPEARANCE, [sofa]);
  if (!opened.ok) throw new Error(opened.reason);
  return opened.house;
};

const applied = (house: House, edit: Edit): House => {
  const result = proposeEdit(house, edit);
  if (!result.ok || result.unchanged)
    throw new Error(JSON.stringify(result).slice(0, 200));
  return result.house;
};

const wallOf = (house: House) =>
  house.project.walls.find(({ id }) => id === SHARED);

const objectOf = (house: House) =>
  house.objects.find(({ id }) => id === SHARED);

describe("a mesma identidade em uma parede e em um objeto (R-03, A-03, SEC-007, EC-45)", () => {
  const house = open();

  it("a casa abre, sem recusa por identidade repetida", () => {
    expect(wallOf(house)).toBeDefined();
    expect(objectOf(house)).toBeDefined();
  });

  it("uma operação de objeto mexe só no objeto", () => {
    const next = applied(house, {
      type: "object-move",
      objectId: SHARED,
      to: { xMm: 10, yMm: 20 },
    });
    expect(next.project).toBe(house.project);
    expect(wallOf(next)).toBe(wallOf(house));
    expect(objectOf(next)?.position).toEqual({ xMm: 10, yMm: 20 });
  });

  it("uma operação de parede mexe só na parede", () => {
    const next = applied(house, {
      type: "wall-size",
      wallId: SHARED,
      field: "height",
      valueMm: 2500,
    });
    expect(next.objects).toBe(house.objects);
    expect(wallOf(next)?.height.value).toBe(2500);
    expect(wallOf(next)).not.toBe(wallOf(house));
  });

  it("remover o objeto deixa a parede, e a parede não é removida por ele", () => {
    const next = applied(house, { type: "object-remove", objectId: SHARED });
    expect(next.objects).toEqual([]);
    expect(wallOf(next)).toBeDefined();
    expect(next.project).toBe(house.project);
  });

  it("desfazer e refazer restauram cada um", () => {
    let history = startHistory(house);
    const edits: readonly Edit[] = [
      { type: "object-rotate", objectId: SHARED, turn: "left" },
      { type: "wall-size", wallId: SHARED, field: "thickness", valueMm: 200 },
      { type: "object-name", objectId: SHARED, name: "Outro" },
    ];
    const states = [house];
    for (const edit of edits) {
      const next = applied(history.present, edit);
      history = record(history, next, "passo");
      states.push(next);
    }
    for (let step = states.length - 2; step >= 0; step -= 1) {
      const back = undo(history);
      if (!back) throw new Error("sem passo");
      history = back;
      expect(history.present.project).toEqual(states[step]?.project);
      expect(history.present.objects).toEqual(states[step]?.objects);
    }
    for (let step = 1; step < states.length; step += 1) {
      const forward = redo(history);
      if (!forward) throw new Error("sem passo");
      history = forward;
      expect(history.present.project).toEqual(states[step]?.project);
      expect(history.present.objects).toEqual(states[step]?.objects);
    }
  });

  it("gravar, ler e gravar de novo preserva os dois, com o mesmo texto", () => {
    const first = writeHouse(house);
    if (!first.ok) throw new Error(first.reason);
    const read = readHouse(first.text);
    if (!read.ok) throw new Error(read.reason);
    expect(wallOf(read.house)).toEqual(wallOf(house));
    expect(objectOf(read.house)).toEqual(objectOf(house));
    expect(writeHouse(read.house)).toEqual(first);
  });

  it("a recusa cita o tipo da entidade, e a identidade sozinha não acha nada", () => {
    expect(
      proposeEdit(house, {
        type: "wall-size",
        wallId: "objeto-2",
        field: "height",
        valueMm: 2500,
      }),
    ).toMatchObject({ ok: false, rejection: { reason: "not-found" } });
    expect(
      proposeEdit(house, { type: "object-remove", objectId: "east" }),
    ).toMatchObject({
      ok: false,
      rejection: { reason: "not-found", by: { entity: "object", id: "east" } },
    });
    expect(
      proposeEdit(house, { type: "object-name", objectId: SHARED, name: "" }),
    ).toMatchObject({
      ok: false,
      rejection: { by: { entity: "object", id: SHARED } },
    });
  });
});
