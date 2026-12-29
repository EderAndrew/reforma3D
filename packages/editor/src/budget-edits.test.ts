import { EMPTY_BUDGET, type StretchRef } from "@repo/materials-budget/budget";
import {
  KITCHEN_STRETCHES,
  LIVING_STRETCHES,
} from "@repo/materials-budget/fixtures";
import { describe, expect, it } from "vitest";
import {
  addPaint,
  apply,
  applyE1,
  e1f2,
  firstObjectId,
  openWith,
  paint,
} from "../tests/budget-house.ts";
import { checkBudgetIntent } from "./intent.ts";
import { type Edit, type EditEffects, proposeEdit } from "./edits.ts";
import type { House } from "./house.ts";

/** Cada operação de specs/007-materials-budget-engine/contracts/editor-budget.md. */

const covering = { type: "covering", name: "Azulejo" } as const;
const floor = { type: "floor", name: "Porcelanato" } as const;
const auxiliary = { type: "auxiliary", name: "Argamassa" } as const;
const baseboard = { type: "baseboard", name: "Rodapé branco" } as const;

const add = (
  material: Extract<Edit, { type: "budget-material-add" }>["material"],
): Edit => ({ type: "budget-material-add", material });

/** 1 tinta, 2 piso, 3 revestimento, 4 auxiliar, 5 rodapé, 6 outra tinta, 7 outro piso. */
const catalogued = (): House =>
  apply(
    openWith(),
    addPaint,
    add(floor),
    add(covering),
    add(auxiliary),
    add(baseboard),
    add({ ...paint, name: "Tinta B" }),
    add({ ...floor, name: "Laminado" }),
  );

const [stretch] = LIVING_STRETCHES as readonly [StretchRef];
const [north] = KITCHEN_STRETCHES as readonly [StretchRef];

const done = (house: House, edit: Edit) => {
  const result = proposeEdit(house, edit);
  if (!result.ok) throw new Error(result.rejection.reason);
  if (result.unchanged) throw new Error("Sem alteração.");
  // Só o orçamento muda, e o resto da casa é a mesma referência (FR-150, FR-152).
  expect(result.house.project).toBe(house.project);
  expect(result.house.analysis).toBe(house.analysis);
  expect(result.house.appearance).toBe(house.appearance);
  expect(result.house.objects).toBe(house.objects);
  expect(result.effects.kind).toBe("budget");
  return result;
};

const budgetEffects = (effects: EditEffects) => effects.budget;

const unchanged = (house: House, edit: Edit) => {
  expect(proposeEdit(house, edit)).toEqual({ ok: true, unchanged: true });
};

const refused = (house: House, edit: Edit, reason: string) => {
  const before = JSON.stringify(house);
  expect(proposeEdit(house, edit)).toMatchObject({
    ok: false,
    rejection: { reason },
  });
  expect(JSON.stringify(house)).toBe(before);
};

describe("materiais", () => {
  it("cadastra com a menor identidade livre, qualquer que venha no pedido", () => {
    const { house, effects } = done(
      openWith(),
      add({ ...paint, id: "material-9" } as typeof paint),
    );
    expect(house.budget.materials).toEqual([{ ...paint, id: "material-1" }]);
    expect(budgetEffects(effects)).toEqual({
      materialId: "material-1",
      replacedMaterialIds: [],
      removedApplications: 0,
      removedLinks: 0,
    });
    const reused = apply(
      catalogued(),
      { type: "budget-material-remove", materialId: "material-2" },
      add(floor),
    );
    expect(reused.budget.materials.map(({ id }) => id)).toContain("material-2");
    expect(reused.budget.materials).toHaveLength(7);
  });

  it("edita os parâmetros, sem mudar identidade nem tipo (FR-014 a FR-016)", () => {
    const house = apply(openWith(), addPaint, applyE1);
    const edited = done(house, {
      type: "budget-material-edit",
      materialId: "material-1",
      material: { ...paint, priceCents: 10_000 },
    });
    expect(edited.house.budget.materials[0]).toMatchObject({
      id: "material-1",
      priceCents: 10_000,
    });
    expect(edited.house.budget.walls).toEqual(house.budget.walls);
    unchanged(house, {
      type: "budget-material-edit",
      materialId: "material-1",
      material: paint,
    });
    refused(
      house,
      {
        type: "budget-material-edit",
        materialId: "material-1",
        material: floor,
      },
      "wrong-material-type",
    );
    refused(
      house,
      {
        type: "budget-material-edit",
        materialId: "material-2",
        material: paint,
      },
      "not-found",
    );
  });

  it("recusa o que não é um material aceito", () => {
    for (const material of [
      { ...paint, name: " " },
      { ...paint, coats: 0 },
      { ...paint, priceCents: 1.5 },
      { ...paint, currency: "USD" },
    ])
      refused(openWith(), add(material), "invalid-material");
  });

  it("G4: remover a Tinta A leva o material e as 8 aplicações, em um passo", () => {
    const house = e1f2();
    const removed = done(house, {
      type: "budget-material-remove",
      materialId: "material-1",
    });
    expect(removed.house.budget.materials).toEqual([]);
    expect(removed.house.budget.walls).toEqual([]);
    expect(removed.house.budget.objectPrices).toEqual(
      house.budget.objectPrices,
    );
    expect(budgetEffects(removed.effects)).toMatchObject({
      materialId: "material-1",
      replacedMaterialIds: [],
      removedApplications: 8,
    });
    refused(
      removed.house,
      { type: "budget-material-remove", materialId: "material-1" },
      "not-found",
    );
  });

  it("remover leva as ligações, como auxiliar ou como material ligado", () => {
    const linked = apply(catalogued(), {
      type: "budget-link",
      auxiliaryId: "material-4",
      materialId: "material-2",
      linked: true,
    });
    for (const materialId of ["material-4", "material-2"]) {
      const { house, effects } = done(linked, {
        type: "budget-material-remove",
        materialId,
      });
      expect(house.budget.links).toEqual([]);
      expect(effects.budget?.removedLinks).toBe(1);
    }
  });

  it("sem nada, o orçamento volta a ser o vazio", () => {
    const house = apply(openWith(), addPaint, {
      type: "budget-material-remove",
      materialId: "material-1",
    });
    expect(house.budget).toBe(EMPTY_BUDGET);
  });
});

describe("aplicações em paredes", () => {
  it("vários trechos num passo só, sem mudar cor nenhuma (FR-021, FR-025)", () => {
    const { house } = done(apply(openWith(), addPaint), applyE1);
    expect(house.budget.walls).toHaveLength(8);
    unchanged(house, applyE1);
  });

  it("aplicar onde parte já tem o material muda só o que falta (EC-25)", () => {
    const partly = apply(openWith(), addPaint, {
      type: "budget-apply-walls",
      materialId: "material-1",
      stretches: LIVING_STRETCHES,
    });
    const { house, effects } = done(partly, applyE1);
    expect(house.budget.walls).toHaveLength(8);
    expect(effects.budget?.replacedMaterialIds).toEqual([]);
  });

  it("troca o do mesmo tipo e diz o que saiu; tinta e revestimento convivem (FR-022)", () => {
    const house = apply(catalogued(), applyE1);
    const swapped = done(house, {
      type: "budget-apply-walls",
      materialId: "material-6",
      stretches: [stretch],
    });
    expect(swapped.house.budget.walls).toHaveLength(8);
    expect(swapped.effects.budget).toEqual({
      materialId: "material-6",
      replacedMaterialIds: ["material-1"],
      removedApplications: 0,
      removedLinks: 0,
    });
    const covered = done(house, {
      type: "budget-apply-walls",
      materialId: "material-3",
      stretches: [stretch],
      areaMm2: 2_000_000,
    });
    expect(covered.house.budget.walls).toHaveLength(9);
    const whole = done(covered.house, {
      type: "budget-apply-walls",
      materialId: "material-3",
      stretches: [stretch],
    });
    expect(whole.house.budget.walls.some((item) => "areaMm2" in item)).toBe(
      false,
    );
    expect(whole.effects.budget?.replacedMaterialIds).toEqual([]);
  });

  it("tudo ou nada: um trecho que não existe recusa os outros (FR-021)", () => {
    const house = apply(openWith(), addPaint);
    refused(
      house,
      {
        type: "budget-apply-walls",
        materialId: "material-1",
        stretches: [stretch, { ...north, wallId: "attic" }],
      },
      "not-found",
    );
  });

  it("recusa tipo errado, área fora do lugar e material que não existe", () => {
    const house = catalogued();
    const apply_ = (materialId: string, extra: object = {}): Edit => ({
      type: "budget-apply-walls",
      materialId,
      stretches: [stretch],
      ...extra,
    });
    refused(house, apply_("material-2"), "wrong-material-type");
    refused(house, apply_("material-99"), "not-found");
    refused(house, apply_("material-1", { areaMm2: 20_000 }), "invalid-value");
    refused(house, apply_("material-3", { areaMm2: 1 }), "invalid-value");
    refused(
      house,
      apply_("material-3", { areaMm2: 20_000, stretches: [stretch, north] }),
      "invalid-value",
    );
    unchanged(house, apply_("material-1", { stretches: [] }));
  });

  it("retira só o tipo pedido, sem remover o material (FR-026)", () => {
    const house = apply(catalogued(), applyE1, {
      type: "budget-apply-walls",
      materialId: "material-3",
      stretches: [stretch],
    });
    const cleared = done(house, {
      type: "budget-clear-walls",
      materialType: "paint",
      stretches: LIVING_STRETCHES,
    });
    expect(cleared.house.budget.walls).toHaveLength(4);
    expect(cleared.house.budget.materials).toEqual(house.budget.materials);
    expect(cleared.effects.budget).toEqual({
      materialId: null,
      replacedMaterialIds: [],
      removedApplications: 5,
      removedLinks: 0,
    });
    unchanged(cleared.house, {
      type: "budget-clear-walls",
      materialType: "paint",
      stretches: LIVING_STRETCHES,
    });
    refused(
      house,
      {
        type: "budget-clear-walls",
        materialType: "paint",
        stretches: [{ ...stretch, wallId: "attic" }],
      },
      "not-found",
    );
  });
});

describe("aplicações em ambientes e ligações", () => {
  const onLiving = (materialId: string): Edit => ({
    type: "budget-apply-room",
    materialId,
    roomId: "living",
  });

  it("piso e rodapé convivem, e outro do mesmo tipo substitui", () => {
    const house = apply(catalogued(), onLiving("material-2"));
    const { house: both } = done(house, onLiving("material-5"));
    expect(both.budget.rooms).toHaveLength(2);
    const swapped = done(both, onLiving("material-7"));
    expect(swapped.house.budget.rooms).toHaveLength(2);
    expect(swapped.effects.budget?.replacedMaterialIds).toEqual(["material-2"]);
    unchanged(both, onLiving("material-2"));
    const cleared = done(both, {
      type: "budget-clear-room",
      roomId: "living",
      materialType: "floor",
    });
    expect(cleared.house.budget.rooms).toEqual([
      { roomId: "living", materialId: "material-5" },
    ]);
    unchanged(cleared.house, {
      type: "budget-clear-room",
      roomId: "living",
      materialType: "floor",
    });
    refused(house, onLiving("material-1"), "wrong-material-type");
    refused(
      house,
      { type: "budget-apply-room", materialId: "material-2", roomId: "attic" },
      "not-found",
    );
    refused(
      house,
      { type: "budget-clear-room", roomId: "attic", materialType: "floor" },
      "not-found",
    );
  });

  it("liga e desliga um auxiliar a piso ou revestimento", () => {
    const house = catalogued();
    const link = (
      auxiliaryId: string,
      materialId: string,
      linked = true,
    ): Edit => ({ type: "budget-link", auxiliaryId, materialId, linked });
    const { house: linked } = done(house, link("material-4", "material-3"));
    expect(linked.budget.links).toEqual([
      { auxiliaryId: "material-4", materialId: "material-3" },
    ]);
    unchanged(linked, link("material-4", "material-3"));
    unchanged(house, link("material-4", "material-3", false));
    expect(
      done(linked, link("material-4", "material-3", false)).house.budget.links,
    ).toEqual([]);
    refused(house, link("material-4", "material-1"), "wrong-material-type");
    refused(house, link("material-2", "material-3"), "wrong-material-type");
    refused(house, link("material-4", "material-99"), "not-found");
  });
});

describe("preço de objeto", () => {
  const price = (priceCents: number | null): Edit => ({
    type: "budget-object-price",
    objectId: firstObjectId,
    priceCents,
  });
  const buying = (value: boolean): Edit => ({
    type: "budget-object-buying",
    objectId: firstObjectId,
    buying: value,
  });
  const reviewed: Edit = {
    type: "budget-object-reviewed",
    objectId: firstObjectId,
  };
  const marked = () =>
    openWith({
      ...EMPTY_BUDGET,
      objectPrices: [
        { objectId: firstObjectId, priceCents: 100, needsReview: true },
      ],
    });

  it("informa, inclusive zero, e retira", () => {
    const { house } = done(openWith(), price(0));
    expect(house.budget.objectPrices).toEqual([
      { objectId: firstObjectId, priceCents: 0 },
    ]);
    unchanged(house, price(0));
    expect(done(house, price(null)).house.budget).toBe(EMPTY_BUDGET);
    unchanged(openWith(), price(null));
  });

  it("informar ou confirmar encerra o “a conferir”", () => {
    for (const edit of [price(100), price(200), reviewed]) {
      const [item] = done(marked(), edit).house.budget.objectPrices;
      expect(item).not.toHaveProperty("needsReview");
    }
    unchanged(openWith(), reviewed);
  });

  it("“Não vou comprar” guarda o preço e a marca de conferência", () => {
    const { house } = done(marked(), buying(false));
    expect(house.budget.objectPrices).toEqual([
      {
        objectId: firstObjectId,
        priceCents: 100,
        needsReview: true,
        notBuying: true,
      },
    ]);
    unchanged(house, buying(false));
    expect(done(house, buying(true)).house.budget).toEqual(marked().budget);
    const bare = done(openWith(), buying(false)).house;
    expect(bare.budget.objectPrices).toEqual([
      { objectId: firstObjectId, notBuying: true },
    ]);
    expect(done(bare, buying(true)).house.budget).toBe(EMPTY_BUDGET);
  });

  it("recusa objeto que não existe e preço fora da faixa", () => {
    refused(
      openWith(),
      { type: "budget-object-price", objectId: "objeto-999", priceCents: 1 },
      "not-found",
    );
    for (const value of [-1, 0.5, 100_000_000, Number.NaN])
      refused(openWith(), price(value), "invalid-value");
  });
});

describe("conferência da intenção (ADR-0009)", () => {
  it("reprova o que a operação não cita", () => {
    const house = e1f2();
    const edit: Edit = {
      type: "budget-object-price",
      objectId: firstObjectId,
      priceCents: 1,
    };
    const extra: House = {
      ...house,
      budget: { ...house.budget, walls: house.budget.walls.slice(1) },
    };
    expect(checkBudgetIntent(house, extra, edit)).toBe(false);
    const copied: House = { ...house, objects: [...house.objects] };
    expect(checkBudgetIntent(house, copied, edit)).toBe(false);
  });
});
