import { describe, expect, it } from "vitest";

import { directionOf } from "./use-history-shortcuts";

const key = (init: Partial<Parameters<typeof directionOf>[0]>) =>
  directionOf({
    key: "z",
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...init,
  });

describe("atalhos do histórico", () => {
  it("Ctrl ou ⌘ + Z desfaz, e com Shift refaz", () => {
    expect(key({ ctrlKey: true })).toBe("undo");
    expect(key({ metaKey: true })).toBe("undo");
    expect(key({ ctrlKey: true, shiftKey: true, key: "Z" })).toBe("redo");
    expect(key({ metaKey: true, shiftKey: true, key: "Z" })).toBe("redo");
  });

  it("outras teclas e combinações não são do histórico", () => {
    expect(key({})).toBeNull();
    expect(key({ ctrlKey: true, key: "y" })).toBeNull();
    expect(key({ ctrlKey: true, metaKey: true })).toBeNull();
    expect(key({ ctrlKey: true, altKey: true })).toBeNull();
  });
});
