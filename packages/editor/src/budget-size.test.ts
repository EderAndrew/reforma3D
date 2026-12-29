import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { LIVING_STRETCHES } from "@repo/materials-budget/fixtures";
import { describe, expect, it } from "vitest";
import {
  addPaint,
  apply,
  applyE1,
  e1f2,
  openWith,
  paint,
} from "../tests/budget-house.ts";
import { type BudgetEdit, proposeBudgetEdit } from "./budget-edits.ts";
import { record, redo, startHistory, undo } from "./history.ts";
import type { House } from "./house.ts";
import { writeHouse } from "./house-file.ts";

/**
 * A-10 (contracts/limits.md): aceita se o texto novo cabe no máximo, ou se é menor que o atual. O máximo é reduzido
 * aqui, pela mesma função da produção (G-13, G-15).
 */

const sizeOf = (house: House): number => {
  const written = writeHouse(house);
  if (!written.ok) throw new Error(written.reason);
  return written.text.length;
};

const at = (house: House, edit: BudgetEdit, characters: number) =>
  proposeBudgetEdit(house, edit, { characters });

const accepted = (house: House, edit: BudgetEdit, characters: number) => {
  const result = at(house, edit, characters);
  if (!result.ok || result.unchanged) throw new Error("Era para aceitar.");
  return result.house;
};

const tooLarge = (
  house: House,
  edit: BudgetEdit,
  characters: number,
  alreadyTooLarge: boolean,
) => {
  expect(at(house, edit, characters)).toMatchObject({
    ok: false,
    rejection: { reason: "house-too-large", alreadyTooLarge },
  });
};

const rename = (name: string): BudgetEdit => ({
  type: "budget-material-edit",
  materialId: "material-1",
  material: { ...paint, name },
});

const remove: BudgetEdit = {
  type: "budget-material-remove",
  materialId: "material-1",
};

/** Cada `"` vira 2 caracteres no JSON, e cada ideograma, 1. */
const NAMES = ['"'.repeat(50), "漢".repeat(100)];

describe("as cinco situações", () => {
  const house = e1f2();
  const size = sizeOf(house);

  it.each(NAMES)("cabe e o resultado cabe ou não, no caractere: %s", (name) => {
    const after = sizeOf(
      accepted(house, rename(name), Number.MAX_SAFE_INTEGER),
    );
    expect(after).toBeGreaterThan(size);
    expect(sizeOf(accepted(house, rename(name), after))).toBe(after);
    tooLarge(house, rename(name), after - 1, false);
  });

  it("acima do máximo: diminui e ainda não cabe, ou passa a caber", () => {
    const smaller = sizeOf(accepted(house, remove, 10));
    expect(smaller).toBeLessThan(size);
    expect(sizeOf(accepted(house, remove, smaller))).toBe(smaller);
  });

  it("acima do máximo: o que aumenta ou fica do mesmo tamanho é recusado", () => {
    tooLarge(house, rename('Tinta A "nova"'), 10, true);
    tooLarge(house, rename("Tinta Z"), 10, true);
  });

  it("identidades com caracteres de controle contam 6 cada", () => {
    const wallId = `south${"\u0001".repeat(20)}`;
    const project: unknown = JSON.parse(
      JSON.stringify(referenceHouse.project).replaceAll(
        '"south"',
        JSON.stringify(wallId),
      ),
    );
    const base = apply(openWith(undefined, project), addPaint);
    const edit: BudgetEdit = {
      type: "budget-apply-walls",
      materialId: "material-1",
      stretches: [{ wallId, side: "left", roomId: "living" }],
    };
    const after = sizeOf(accepted(base, edit, Number.MAX_SAFE_INTEGER));
    expect(after - sizeOf(base)).toBeGreaterThan(20 * 6);
    accepted(base, edit, after);
    tooLarge(base, edit, after - 1, false);
  });

  it("desfazer e refazer nunca são recusados, nos dois sentidos", () => {
    const smaller = accepted(house, remove, 10);
    const history = record(startHistory(house), smaller, "remover");
    const back = undo(history);
    expect(back?.present.budget).toEqual(house.budget);
    expect(back && redo(back)?.present.budget).toEqual(smaller.budget);
  });

  it("recupera em vários passos até caber", () => {
    let current = apply(house, {
      type: "budget-material-add",
      material: { ...paint, name: "漢".repeat(100) },
    });
    const limit = sizeOf(apply(openWith(), addPaint));
    const steps: BudgetEdit[] = [
      { type: "budget-material-remove", materialId: "material-2" },
      {
        type: "budget-clear-walls",
        materialType: "paint",
        stretches: LIVING_STRETCHES,
      },
      remove,
    ];
    for (const step of steps) current = accepted(current, step, limit);
    expect(sizeOf(current)).toBeLessThanOrEqual(limit);
  });
});

describe("contagens, com limite reduzido (EC-58, G-15)", () => {
  const counts = {
    materials: 1,
    applications: 7,
    links: 0,
    objectPrices: 0,
  };
  const limits = { counts, characters: Number.MAX_SAFE_INTEGER };

  it("recusa inteira: nenhuma parte é aplicada", () => {
    const house = apply(openWith(), addPaint);
    const before = JSON.stringify(house);
    const refused: readonly (readonly [BudgetEdit, string])[] = [
      [addPaint as BudgetEdit, "too-many-materials"],
      [applyE1 as BudgetEdit, "too-many-applications"],
    ];
    for (const [edit, reason] of refused)
      expect(proposeBudgetEdit(house, edit, limits)).toMatchObject({
        ok: false,
        rejection: { reason },
      });
    expect(JSON.stringify(house)).toBe(before);
  });

  it("ligações", () => {
    const house = apply(
      openWith(),
      { type: "budget-material-add", material: { type: "floor", name: "P" } },
      {
        type: "budget-material-add",
        material: { type: "auxiliary", name: "A" },
      },
    );
    expect(
      proposeBudgetEdit(
        house,
        {
          type: "budget-link",
          auxiliaryId: "material-2",
          materialId: "material-1",
          linked: true,
        },
        { ...limits, counts: { ...counts, materials: 2 } },
      ),
    ).toMatchObject({ ok: false, rejection: { reason: "too-many-links" } });
  });

  it("trocar no limite é aceito: a quantidade não cresce", () => {
    const house = apply(openWith(), addPaint, {
      type: "budget-apply-walls",
      materialId: "material-1",
      stretches: LIVING_STRETCHES,
    });
    expect(
      proposeBudgetEdit(
        apply(house, { type: "budget-material-add", material: paint }),
        {
          type: "budget-apply-walls",
          materialId: "material-2",
          stretches: LIVING_STRETCHES,
        },
        { ...limits, counts: { ...counts, materials: 2, applications: 5 } },
      ),
    ).toMatchObject({ ok: true, unchanged: false });
  });
});
