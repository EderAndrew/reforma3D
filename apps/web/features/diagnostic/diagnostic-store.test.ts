import { describe, expect, it } from "vitest";

import { DIAGNOSTIC_CONFIG } from "./diagnostic-config";
import { createDiagnosticStore } from "./diagnostic-store";

const INITIAL = {
  color: "#52796f",
  visible: true,
  interaction: "idle",
  cameraResetRequest: 0,
} as const;

function pickState(store: ReturnType<typeof createDiagnosticStore>) {
  const { color, visible, interaction, cameraResetRequest } = store.getState();
  return { color, visible, interaction, cameraResetRequest };
}

/** Executa a ação e confirma que ela foi rejeitada sem tocar no estado (FR-041, EC-10). */
function expectRejectedUnchanged(
  store: ReturnType<typeof createDiagnosticStore>,
  action: () => { ok: boolean },
  field: string,
) {
  const before = store.getState();
  const result = action();
  expect(result.ok).toBe(false);
  if (!result.ok && "issues" in result) {
    const issues = result.issues as { field: string; message: string }[];
    expect(issues.map((i) => i.field)).toContain(field);
    expect(issues.every((i) => i.message.length > 0)).toBe(true);
  }
  expect(store.getState()).toBe(before);
}

describe("createDiagnosticStore: valores iniciais", () => {
  it("vem de DIAGNOSTIC_CONFIG", () => {
    const store = createDiagnosticStore();
    expect(pickState(store)).toEqual(INITIAL);
    const salvia = DIAGNOSTIC_CONFIG.palette.find(
      (e) => e.id === DIAGNOSTIC_CONFIG.initialColorId,
    );
    expect(store.getState().color).toBe(salvia?.hex);
  });

  it("cada chamada cria uma instância isolada", () => {
    const a = createDiagnosticStore();
    const b = createDiagnosticStore();
    a.getState().setVisible(false);
    expect(b.getState().visible).toBe(true);
  });

  it("não guarda posição de câmera nem outros campos (FR-043, FR-044)", () => {
    const keys = Object.keys(createDiagnosticStore().getState()).sort();
    expect(keys).toEqual(
      [
        "cameraResetRequest",
        "color",
        "interaction",
        "reset",
        "setColor",
        "setInteraction",
        "setVisible",
        "visible",
      ].sort(),
    );
  });
});

describe("setColor", () => {
  it("aplica um hex válido da paleta (cenário 1)", () => {
    const store = createDiagnosticStore();
    expect(store.getState().setColor("#c6a98b")).toEqual({ ok: true });
    expect(store.getState().color).toBe("#c6a98b");
  });

  it("normaliza antes de validar", () => {
    const store = createDiagnosticStore();
    expect(store.getState().setColor(" #C6A98B ")).toEqual({ ok: true });
    expect(store.getState().color).toBe("#c6a98b");
  });

  it("rejeita hex válido fora da paleta e mantém o estado (cenário 5)", () => {
    const store = createDiagnosticStore();
    expectRejectedUnchanged(
      store,
      () => store.getState().setColor("#123456"),
      "color",
    );
  });

  it.each([
    "#abc",
    "red",
    "rgb(1, 2, 3)",
    42,
    null,
    undefined,
    { hex: "#c6a98b" },
  ])("rejeita valor inválido %j e mantém o estado", (value) => {
    const store = createDiagnosticStore();
    expectRejectedUnchanged(
      store,
      () => store.getState().setColor(value),
      "color",
    );
    expect(store.getState().color).toBe(INITIAL.color);
  });
});

describe("setVisible", () => {
  it("aplica boolean", () => {
    const store = createDiagnosticStore();
    expect(store.getState().setVisible(false)).toEqual({ ok: true });
    expect(store.getState().visible).toBe(false);
    expect(store.getState().setVisible(true)).toEqual({ ok: true });
    expect(store.getState().visible).toBe(true);
  });

  it.each(["false", 0, 1, null, undefined])(
    "rejeita %j e mantém o estado",
    (value) => {
      const store = createDiagnosticStore();
      expectRejectedUnchanged(
        store,
        () => store.getState().setVisible(value),
        "visible",
      );
    },
  );
});

describe("setInteraction", () => {
  it("alterna idle ↔ interacting", () => {
    const store = createDiagnosticStore();
    expect(store.getState().setInteraction("interacting")).toEqual({
      ok: true,
    });
    expect(store.getState().interaction).toBe("interacting");
    expect(store.getState().setInteraction("idle")).toEqual({ ok: true });
    expect(store.getState().interaction).toBe("idle");
  });

  it.each(["dragging", "", true, null])(
    "rejeita %j e mantém o estado",
    (value) => {
      const store = createDiagnosticStore();
      expectRejectedUnchanged(
        store,
        () => store.getState().setInteraction(value),
        "interaction",
      );
    },
  );
});

describe("reset (cenário 2)", () => {
  it("restaura todas as propriedades e incrementa cameraResetRequest", () => {
    const store = createDiagnosticStore();
    const { setColor, setVisible, setInteraction } = store.getState();
    setColor("#505a52");
    setVisible(false);
    setInteraction("interacting");
    expect(pickState(store)).toEqual({
      color: "#505a52",
      visible: false,
      interaction: "interacting",
      cameraResetRequest: 0,
    });

    store.getState().reset();
    expect(pickState(store)).toEqual({ ...INITIAL, cameraResetRequest: 1 });

    store.getState().reset();
    expect(store.getState().cameraResetRequest).toBe(2);
  });

  it("só reset() incrementa cameraResetRequest", () => {
    const store = createDiagnosticStore();
    store.getState().setColor("#c6a98b");
    store.getState().setVisible(false);
    store.getState().setInteraction("interacting");
    expect(store.getState().cameraResetRequest).toBe(0);
  });

  it("notifica assinantes", () => {
    const store = createDiagnosticStore();
    let calls = 0;
    const unsubscribe = store.subscribe(() => {
      calls += 1;
    });
    store.getState().reset();
    unsubscribe();
    expect(calls).toBe(1);
  });
});
