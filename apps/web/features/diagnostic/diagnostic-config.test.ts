import { describe, expect, expectTypeOf, it } from "vitest";

import {
  DIAGNOSTIC_CONFIG,
  type DiagnosticConfig,
  normalizeHexColor,
  validateDiagnosticConfig,
  validateDiagnosticColor,
} from "./diagnostic-config";

/** Cópia profunda e mutável do padrão, para montar casos inválidos um campo por vez. */
function validInput(): Record<string, unknown> & {
  palette: Record<string, unknown>[];
  camera: Record<string, unknown>;
} {
  return structuredClone(DIAGNOSTIC_CONFIG);
}

function at<T>(list: T[], index: number): T {
  const item = list[index];
  if (item === undefined) throw new Error(`índice ${String(index)} ausente`);
  return item;
}

function expectRejected(input: unknown, field: string) {
  const result = validateDiagnosticConfig(input);
  expect(result.ok).toBe(false);
  if (result.ok) return;
  const issue = result.issues.find((i) => i.field === field);
  expect(
    issue,
    `esperava um erro em "${field}", veio ${JSON.stringify(result.issues)}`,
  ).toBeDefined();
  // Mensagem compreensível, em pt-BR, sem stack nem nome de biblioteca (SEC-012).
  expect(issue?.message).toMatch(/\S/);
  expect(issue?.message).not.toMatch(
    /zod|Invalid input|expected|received|\bat\s.+:\d+/i,
  );
}

describe("ambiente de testes", () => {
  it("executa em Node, sem navegador nem GPU", () => {
    expect(typeof window).toBe("undefined");
    expect(typeof document).toBe("undefined");
  });
});

describe("normalizeHexColor", () => {
  it("faz trim e converte para minúsculas", () => {
    expect(normalizeHexColor("  #52796F ")).toBe("#52796f");
    expect(normalizeHexColor("#ABCDEF")).toBe("#abcdef");
  });

  it("não converte outros formatos", () => {
    expect(normalizeHexColor("#ABC")).toBe("#abc");
    expect(normalizeHexColor("Red")).toBe("red");
    expect(normalizeHexColor("rgb(1, 2, 3)")).toBe("rgb(1, 2, 3)");
  });
});

describe("DiagnosticColor", () => {
  it("aceita #RRGGBB e devolve normalizado", () => {
    expect(validateDiagnosticColor("#C6A98B")).toEqual({
      ok: true,
      value: "#c6a98b",
    });
  });

  it.each([
    "#abc",
    "red",
    "rgb(82, 121, 111)",
    "#52 796f",
    "52796f",
    "#52796fa",
    "",
  ])("rejeita %j", (value) => {
    const result = validateDiagnosticColor(value);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues[0]?.message).toBe(
        "Cor inválida: use o formato #RRGGBB.",
      );
    }
  });

  it("rejeita tipo errado", () => {
    expect(validateDiagnosticColor(0x52796f).ok).toBe(false);
  });
});

describe("DiagnosticConfig: aceitação", () => {
  it("DIAGNOSTIC_CONFIG é válido e tipado", () => {
    const result = validateDiagnosticConfig(validInput());
    expect(result).toEqual({ ok: true, value: DIAGNOSTIC_CONFIG });
    expectTypeOf(DIAGNOSTIC_CONFIG).toEqualTypeOf<DiagnosticConfig>();
    expectTypeOf(DIAGNOSTIC_CONFIG.camera.position).toEqualTypeOf<
      [number, number, number]
    >();
    expectTypeOf(DIAGNOSTIC_CONFIG.initialVisible).toEqualTypeOf<boolean>();
  });

  it("contém a paleta e a câmera do data-model", () => {
    expect(DIAGNOSTIC_CONFIG.palette.map((e) => e.id)).toEqual([
      "salvia",
      "madeira",
      "grafite",
      "creme",
      "verde-suave",
    ]);
    expect(DIAGNOSTIC_CONFIG.initialColorId).toBe("salvia");
    expect(DIAGNOSTIC_CONFIG.initialVisible).toBe(true);
    expect(DIAGNOSTIC_CONFIG.camera).toEqual({
      position: [4, 3, 5],
      minDistance: 3,
      maxDistance: 12,
      maxPolarAngle: 1.45,
    });
  });

  it("normaliza hex da paleta", () => {
    const input = validInput();
    at(input.palette, 0).hex = "#52796F";
    const result = validateDiagnosticConfig(input);
    expect(result.ok && result.value.palette[0]?.hex).toBe("#52796f");
  });
});

describe("DiagnosticConfig: rejeição identifica o campo", () => {
  it.each(["#abc", "red", "rgb(82, 121, 111)"])("cor malformada %j", (hex) => {
    const input = validInput();
    at(input.palette, 1).hex = hex;
    expectRejected(input, "palette.1.hex");
  });

  it("tipo errado", () => {
    const input = validInput();
    input.initialVisible = "sim";
    expectRejected(input, "initialVisible");
  });

  it("tipo errado na raiz", () => {
    const result = validateDiagnosticConfig("config");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0]?.field).toBe("");
  });

  it("campo ausente", () => {
    const input = validInput();
    delete input.initialColorId;
    expectRejected(input, "initialColorId");
    const result = validateDiagnosticConfig(input);
    if (!result.ok)
      expect(result.issues[0]?.message).toBe("Campo obrigatório ausente.");
  });

  it("campo ausente aninhado", () => {
    const input = validInput();
    delete input.camera.maxPolarAngle;
    expectRejected(input, "camera.maxPolarAngle");
  });

  it.each([
    [Number.NaN, 0],
    [Number.POSITIVE_INFINITY, 1],
    [Number.NEGATIVE_INFINITY, 2],
  ])("%s em camera.position[%i]", (value, index) => {
    const input = validInput();
    (input.camera.position as number[])[index] = value;
    expectRejected(input, `camera.position.${String(index)}`);
    const result = validateDiagnosticConfig(input);
    if (!result.ok)
      expect(result.issues[0]?.message).toBe("Deve ser um número finito.");
  });

  it("camera.position com tamanho errado", () => {
    const input = validInput();
    input.camera.position = [4, 3];
    expectRejected(input, "camera.position");
  });

  it.each([0, -1])("camera.minDistance = %s (≤ 0)", (value) => {
    const input = validInput();
    input.camera.minDistance = value;
    expectRejected(input, "camera.minDistance");
  });

  it.each([3, 2])("camera.maxDistance = %s (≤ minDistance)", (value) => {
    const input = validInput();
    input.camera.maxDistance = value;
    expectRejected(input, "camera.maxDistance");
  });

  it("‖camera.position‖ fora de [minDistance, maxDistance]", () => {
    const input = validInput();
    input.camera.position = [20, 0, 0];
    expectRejected(input, "camera.position");
  });

  it.each([0, -0.1, Math.PI / 2, 2])(
    "camera.maxPolarAngle = %s fora de (0, π/2)",
    (value) => {
      const input = validInput();
      input.camera.maxPolarAngle = value;
      expectRejected(input, "camera.maxPolarAngle");
    },
  );

  it("initialColorId fora da paleta", () => {
    const input = validInput();
    input.initialColorId = "azul";
    expectRejected(input, "initialColorId");
    const result = validateDiagnosticConfig(input);
    if (!result.ok) {
      expect(result.issues[0]?.message).toBe(
        "initialColorId: cor inicial não existe na paleta.",
      );
    }
  });

  it("palette com menos de 2 itens", () => {
    const input = validInput();
    input.palette = input.palette.slice(0, 1);
    input.initialColorId = "salvia";
    expectRejected(input, "palette");
  });

  it("palette com mais de 8 itens", () => {
    const input = validInput();
    input.palette = Array.from({ length: 9 }, (_, i) => ({
      id: `cor-${String(i)}`,
      label: `Cor ${String(i)}`,
      hex: "#52796f",
    }));
    input.initialColorId = "cor-0";
    expectRejected(input, "palette");
  });

  it("DiagnosticPaletteEntry.id duplicado", () => {
    const input = validInput();
    at(input.palette, 2).id = "salvia";
    expectRejected(input, "palette.2.id");
  });

  it("DiagnosticPaletteEntry.id vazio", () => {
    const input = validInput();
    at(input.palette, 3).id = "";
    expectRejected(input, "palette.3.id");
  });

  it.each(["", "   "])("DiagnosticPaletteEntry.label vazio %j", (label) => {
    const input = validInput();
    at(input.palette, 4).label = label;
    expectRejected(input, "palette.4.label");
  });
});
