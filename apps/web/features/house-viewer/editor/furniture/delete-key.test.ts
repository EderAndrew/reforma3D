import { describe, expect, it } from "vitest";

import { shouldRemove, type DeleteContext } from "./delete-key";

/** As condições do P-18: Delete só remove no contexto de seleção (FR-122, EC-54). */
const KEY = {
  key: "Delete",
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  defaultPrevented: false,
};
const OK: DeleteContext = {
  hasSelectedObject: true,
  isCatalogOpen: false,
  isDragging: false,
  focus: "allowed",
};

describe("shouldRemove", () => {
  it("remove com um objeto selecionado e o foco na cena, na lista ou no painel", () => {
    expect(shouldRemove(KEY, OK)).toBe(true);
  });

  it("não remove sem objeto selecionado", () => {
    expect(shouldRemove(KEY, { ...OK, hasSelectedObject: false })).toBe(false);
  });

  it.each(["text-field", "dialog", "elsewhere"] as const)(
    "não remove com o foco em %s",
    (focus) => {
      expect(shouldRemove(KEY, { ...OK, focus })).toBe(false);
    },
  );

  it("não remove com o catálogo aberto nem durante um arraste", () => {
    expect(shouldRemove(KEY, { ...OK, isCatalogOpen: true })).toBe(false);
    expect(shouldRemove(KEY, { ...OK, isDragging: true })).toBe(false);
  });

  it("só a tecla Delete, sem modificadores e ainda não tratada", () => {
    expect(shouldRemove({ ...KEY, key: "Backspace" }, OK)).toBe(false);
    for (const modifier of [
      "ctrlKey",
      "metaKey",
      "altKey",
      "shiftKey",
    ] as const)
      expect(shouldRemove({ ...KEY, [modifier]: true }, OK)).toBe(false);
    expect(shouldRemove({ ...KEY, defaultPrevented: true }, OK)).toBe(false);
  });
});
