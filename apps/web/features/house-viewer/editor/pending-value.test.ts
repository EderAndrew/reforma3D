import { describe, expect, it, vi } from "vitest";

import {
  dropPending,
  editOf,
  keyOf,
  refOf,
  inScreenOrder,
  isNameTarget,
  isPendingText,
  losing,
  nameEditOf,
  resolveChoice,
  setPending,
  type PendingValue,
} from "./pending-value";

const value = (key: string, rank: number, text = "2,80"): PendingValue => ({
  key,
  rank,
  text,
  target: { type: "wall-size", wallId: key, field: "height" },
  label: "Altura",
  where: key,
  historyLabel: `altura da parede ${key}`,
});

describe("valor pendente: um por campo aberto (FR-059, EC-13)", () => {
  it("um valor novo no mesmo campo troca o anterior, e não soma", () => {
    const first = setPending({}, value("wall:middle:height", 2, "2,8"));
    const second = setPending(first, value("wall:middle:height", 2, "2,85"));
    expect(Object.keys(second)).toEqual(["wall:middle:height"]);
    expect(second["wall:middle:height"]?.text).toBe("2,85");
  });

  it("campos diferentes guardam cada um o seu, e o nome do projeto também", () => {
    const pending = [
      value("project-name", 0, "Casa nova"),
      value("wall:middle:height", 2),
      value("dimension:bedroom-width", 3, "4,05"),
    ].reduce(setPending, {});
    expect(Object.keys(pending)).toHaveLength(3);
  });

  it("voltar ao texto de antes não é um valor pendente", () => {
    expect(isPendingText("2,70", "2,70")).toBe(false);
    expect(isPendingText(" 2,70 ", "2,70")).toBe(false);
    expect(isPendingText("2,80", "2,70")).toBe(true);
    expect(isPendingText("", "2,70")).toBe(true);
  });

  it("descartar tira só os campos pedidos", () => {
    const pending = [value("a", 1), value("b", 2)].reduce(setPending, {});
    expect(Object.keys(dropPending(pending, ["a"]))).toEqual(["b"]);
    expect(dropPending(pending, [])).toBe(pending);
  });

  it("a ordem é a da tela, e não a de quem digitou primeiro", () => {
    const pending = [
      value("wall:middle:height", 2),
      value("project-name", 0, "Casa"),
      value("dimension:bedroom-width", 3, "4,05"),
    ].reduce(setPending, {});
    expect(inScreenOrder(pending).map(({ key }) => key)).toEqual([
      "project-name",
      "wall:middle:height",
      "dimension:bedroom-width",
    ]);
  });
});

describe("o que perderia o valor (EC-44, P-06)", () => {
  const pending = [
    value("wall:middle:height", 2),
    value("wall:middle:thickness", 3, "0,15"),
  ].reduce(setPending, {});

  it("passar a outro campo que continua na tela não perde nada", () => {
    expect(losing(pending, () => true)).toEqual([]);
  });

  it("trocar a seleção perde os campos que saem da tela, e só eles", () => {
    expect(
      losing(pending, (key) => key === "wall:middle:height").map(
        ({ key }) => key,
      ),
    ).toEqual(["wall:middle:thickness"]);
  });

  it("uma ação que perde tudo traz todos, na ordem da tela", () => {
    expect(losing(pending, () => false).map(({ key }) => key)).toEqual([
      "wall:middle:height",
      "wall:middle:thickness",
    ]);
  });
});

describe("a escolha no aviso (data-model.md § Ciclo de uma alteração)", () => {
  const list = [value("a", 0), value("b", 1), value("c", 2)];
  const acceptAll = vi.fn(() => Promise.resolve(true));

  it("Aplicar, aceito: aplica todos, na ordem, e a ação acontece", async () => {
    const order: string[] = [];
    const result = await resolveChoice("apply", list, "select", (item) => {
      order.push(item.key);
      return Promise.resolve(true);
    });
    expect(order).toEqual(["a", "b", "c"]);
    expect(result).toEqual({
      proceed: true,
      applied: ["a", "b", "c"],
      refused: null,
    });
  });

  it("Aplicar, aceito, mas a ação era desfazer ou refazer: ela não acontece (EC-44)", async () => {
    for (const action of ["undo", "redo"] as const)
      expect(await resolveChoice("apply", list, action, acceptAll)).toEqual({
        proceed: false,
        applied: ["a", "b", "c"],
        refused: null,
      });
  });

  it("Aplicar, recusado: para no primeiro recusado, os aceitos ficam e a ação não acontece", async () => {
    const tried: string[] = [];
    const result = await resolveChoice("apply", list, "select", (item) => {
      tried.push(item.key);
      return Promise.resolve(item.key !== "b");
    });
    expect(tried).toEqual(["a", "b"]);
    expect(result).toEqual({ proceed: false, applied: ["a"], refused: "b" });
  });

  it("Descartar: a ação acontece, e nada é aplicado", async () => {
    const apply = vi.fn(() => Promise.resolve(true));
    expect(await resolveChoice("discard", list, "select", apply)).toEqual({
      proceed: true,
      applied: [],
      refused: null,
    });
    expect(apply).not.toHaveBeenCalled();
  });

  it("Continuar editando: a ação não acontece, e nada é aplicado", async () => {
    const apply = vi.fn(() => Promise.resolve(true));
    expect(await resolveChoice("keep-editing", list, "select", apply)).toEqual({
      proceed: false,
      applied: [],
      refused: null,
    });
    expect(apply).not.toHaveBeenCalled();
  });

  it("os demais continuam pendentes depois de uma recusa: quem chama só descarta os aplicados", async () => {
    const result = await resolveChoice("apply", list, "select", (item) =>
      Promise.resolve(item.key === "a"),
    );
    const left = dropPending(list.reduce(setPending, {}), result.applied);
    expect(Object.keys(left).sort()).toEqual(["b", "c"]);
  });
});

describe("o campo e a alteração que ele pede", () => {
  it("cada campo tem uma chave própria", () => {
    expect([
      keyOf({ type: "wall-size", wallId: "middle", field: "height" }),
      keyOf({ type: "wall-size", wallId: "middle", field: "thickness" }),
      keyOf({
        type: "opening-size",
        openingId: "bedroom-door",
        field: "width",
      }),
      keyOf({ type: "dimension-value", dimensionId: "bedroom-width" }),
    ]).toEqual([
      "wall:middle:height",
      "wall:middle:thickness",
      "opening:bedroom-door:width",
      "dimension:bedroom-width",
    ]);
  });

  it("o valor digitado entra na alteração em milímetros", () => {
    expect(
      editOf({ type: "wall-size", wallId: "middle", field: "height" }, 3000),
    ).toEqual({
      type: "wall-size",
      wallId: "middle",
      field: "height",
      valueMm: 3000,
    });
    expect(
      editOf({ type: "dimension-value", dimensionId: "bedroom-width" }, 4050),
    ).toEqual({
      type: "dimension-value",
      dimensionId: "bedroom-width",
      valueMm: 4050,
    });
  });

  it("a medida de cada campo", () => {
    expect(
      refOf({
        type: "opening-size",
        openingId: "bedroom-door",
        field: "width",
      }),
    ).toEqual({ entity: "opening", id: "bedroom-door", field: "width" });
    expect(
      refOf({ type: "dimension-value", dimensionId: "bedroom-width" }),
    ).toEqual({
      entity: "dimension",
      id: "bedroom-width",
      field: "value",
    });
  });
});

describe("posição e nomes como campos (FR-064, FR-100, FR-109)", () => {
  it("chaves próprias, e o nome do projeto é uma só", () => {
    expect([
      keyOf({ type: "opening-gap", openingId: "bedroom-door" }),
      keyOf({ type: "room-name", roomId: "bedroom" }),
      keyOf({ type: "project-name" }),
    ]).toEqual([
      "opening:bedroom-door:gap",
      "room:bedroom:name",
      "project:name",
    ]);
  });

  it("a distância até o canto vira `gapMm`, e a revisão dela é a da posição no eixo", () => {
    const target = { type: "opening-gap", openingId: "bedroom-door" } as const;
    expect(editOf(target, 600)).toEqual({
      type: "opening-gap",
      openingId: "bedroom-door",
      gapMm: 600,
    });
    expect(refOf(target)).toEqual({
      entity: "opening",
      id: "bedroom-door",
      field: "offset",
    });
  });

  it("o nome digitado entra como está, e só nomes são nomes", () => {
    expect(
      nameEditOf({ type: "room-name", roomId: "bedroom" }, " Suíte "),
    ).toEqual({ type: "room-name", roomId: "bedroom", name: " Suíte " });
    expect(nameEditOf({ type: "project-name" }, "Casa")).toEqual({
      type: "project-name",
      name: "Casa",
    });
    expect(
      nameEditOf({ type: "object-name", objectId: "objeto-1" }, "Sofá"),
    ).toEqual({ type: "object-name", objectId: "objeto-1", name: "Sofá" });
    expect(keyOf({ type: "object-name", objectId: "objeto-1" })).toBe(
      "object:objeto-1:name",
    );
    expect(isNameTarget({ type: "project-name" })).toBe(true);
    expect(isNameTarget({ type: "object-name", objectId: "objeto-1" })).toBe(
      true,
    );
    expect(
      isNameTarget({ type: "wall-size", wallId: "south", field: "height" }),
    ).toBe(false);
  });
});
