import { describe, expect, it } from "vitest";
import { typeOf } from "./catalog.ts";
import {
  checkObject,
  furnitureObjectSchema,
  isObjectName,
  normalizeRotation,
  type FurnitureObject,
} from "./object.ts";

const sofa = (patch: Record<string, unknown> = {}): unknown => ({
  id: "objeto-1",
  type: "sofa",
  typeVersion: typeOf("sofa").version,
  name: "Sofá",
  widthMm: 2000,
  depthMm: 900,
  heightMm: 850,
  sizeOrigin: { width: "catalog", depth: "catalog", height: "catalog" },
  position: { xMm: 2000, yMm: 2500 },
  rotationDeg: 0,
  elevationMm: 0,
  ...patch,
});

/** As duas camadas, como o editor as usa: estrutura, depois significado. */
const check = (
  input: unknown,
): { ok: true; value: FurnitureObject } | { ok: false; issue: unknown } => {
  const parsed = furnitureObjectSchema.safeParse(input);
  return parsed.success
    ? checkObject(parsed.data)
    : { ok: false, issue: "structure" };
};

const issueOf = (
  input: unknown,
): { code: string } & Record<string, unknown> => {
  const result = check(input);
  if (result.ok) throw new Error("esperava recusa");
  return result.issue as { code: string } & Record<string, unknown>;
};

describe("checkObject, O3", () => {
  it("aceita o sofá padrão e devolve o mesmo valor", () => {
    const result = check(sofa());
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.id).toBe("objeto-1");
  });

  it.each([
    [799, "out-of-range"],
    [800, null],
    [4000, null],
    [4001, "out-of-range"],
  ])("sofá, largura %d", (width, code) => {
    const result = check(sofa({ widthMm: width }));
    if (code === null) expect(result.ok).toBe(true);
    else expect(issueOf(sofa({ widthMm: width })).code).toBe(code);
  });

  it("tapete: altura 4 recusa e 5 aceita", () => {
    const rug = { type: "rug", name: "Tapete", widthMm: 2000, depthMm: 1400 };
    expect(check(sofa({ ...rug, heightMm: 4 })).ok).toBe(false);
    expect(check(sofa({ ...rug, heightMm: 5 })).ok).toBe(true);
  });

  it.each([
    0,
    -1,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    2000.5,
    Number("1e999"),
  ])("recusa a medida %s", (value) => {
    expect(check(sofa({ widthMm: value })).ok).toBe(false);
    expect(check(sofa({ depthMm: value })).ok).toBe(false);
    expect(check(sofa({ heightMm: value })).ok).toBe(false);
  });

  it("televisão: elevação 550 e altura 720 dão topo 1270", () => {
    const tv = {
      type: "television",
      name: "Televisão",
      widthMm: 1230,
      depthMm: 80,
      heightMm: 720,
    };
    expect(check(sofa({ ...tv, elevationMm: 550 })).ok).toBe(true);
    expect(check(sofa({ ...tv, elevationMm: 9280 })).ok).toBe(true);
    expect(issueOf(sofa({ ...tv, elevationMm: 9281 })).code).toBe(
      "top-too-high",
    );
  });

  it("guarda-roupa: altura 2800, elevação 7200 aceita e 7201 recusa", () => {
    const w = {
      type: "wardrobe",
      name: "Guarda-roupa",
      widthMm: 2000,
      depthMm: 550,
      heightMm: 2800,
    };
    expect(check(sofa({ ...w, elevationMm: 7200 })).ok).toBe(true);
    expect(issueOf(sofa({ ...w, elevationMm: 7201 })).code).toBe(
      "top-too-high",
    );
  });

  it("recusa elevação negativa", () => {
    expect(check(sofa({ elevationMm: -1 })).ok).toBe(false);
  });

  it.each([
    ["0°, centro x 99.000", 0, 99_000, 2500, true],
    ["0°, centro x 99.000,5", 0, 99_000.5, 2500, false],
    ["90°, centro x 99.550", 90, 99_550, 2500, true],
    ["90°, centro x 99.551", 90, 99_551, 2500, false],
    ["0°, centro y −99.550", 0, 2000, -99_550, true],
    ["45°, centro x 98.974", 45, 98_974, 2500, true],
    ["45°, centro x 98.975", 45, 98_975, 2500, false],
    ["0°, centro (90.000, 0)", 0, 90_000, 0, true],
  ])("envelope: sofá %s", (_name, rotationDeg, xMm, yMm, ok) => {
    const result = check(sofa({ rotationDeg, position: { xMm, yMm } }));
    expect(result.ok).toBe(ok);
    if (!result.ok)
      expect(result.issue).toEqual({
        code: "outside-envelope",
        limitMm: 100_000,
      });
  });

  it("recusa tipo e versão desconhecidos, com o código certo", () => {
    expect(issueOf(sofa({ type: "piano" })).code).toBe("unknown-type");
    expect(issueOf(sofa({ typeVersion: 2 })).code).toBe("unknown-type-version");
  });

  it("recusa cor fora de #rrggbb minúsculo e aceita a ausência", () => {
    expect(check(sofa({ color: "#ABCDEF" })).ok).toBe(false);
    expect(check(sofa({ color: "red" })).ok).toBe(false);
    expect(check(sofa({ color: "#abcdef" })).ok).toBe(true);
  });

  it("lê -0 como 0, para o texto gravado não variar", () => {
    const result = check(
      sofa({ position: { xMm: -0, yMm: -0 }, elevationMm: -0 }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(Object.is(result.value.position.xMm, 0)).toBe(true);
      expect(Object.is(result.value.position.yMm, 0)).toBe(true);
      expect(Object.is(result.value.elevationMm, 0)).toBe(true);
    }
  });

  it("recusa chaves a mais e __proto__", () => {
    expect(check(sofa({ extra: 1 })).ok).toBe(false);
    expect(check(JSON.parse(`{"__proto__":{"x":1},"id":"objeto-1"}`)).ok).toBe(
      false,
    );
    expect(check(null).ok).toBe(false);
    expect(check("sofá").ok).toBe(false);
  });

  it("recusa rotação fora de 0 a 359 e fração", () => {
    expect(check(sofa({ rotationDeg: 360 })).ok).toBe(false);
    expect(check(sofa({ rotationDeg: 45.5 })).ok).toBe(false);
    expect(check(sofa({ rotationDeg: -1 })).ok).toBe(false);
  });

  it("recusa identidade fora do padrão", () => {
    for (const id of ["", "a b", "x".repeat(65), "ação"]) {
      expect(check(sofa({ id })).ok).toBe(false);
    }
    expect(check(sofa({ id: "x".repeat(64) })).ok).toBe(true);
  });

  it("a ordem das recusas é tipo, versão, faixa, topo, envelope", () => {
    expect(issueOf(sofa({ type: "piano", widthMm: 1 })).code).toBe(
      "unknown-type",
    );
    expect(issueOf(sofa({ typeVersion: 9, widthMm: 1 })).code).toBe(
      "unknown-type-version",
    );
    expect(issueOf(sofa({ widthMm: 1, elevationMm: 99_999 })).code).toBe(
      "out-of-range",
    );
    expect(
      issueOf(sofa({ elevationMm: 9500, position: { xMm: 1e9, yMm: 0 } })).code,
    ).toBe("top-too-high");
  });

  it("a recusa de faixa traz o campo, a faixa e o valor", () => {
    expect(issueOf(sofa({ widthMm: 799 }))).toEqual({
      code: "out-of-range",
      field: "widthMm",
      min: 800,
      max: 4000,
      value: 799,
    });
  });
});

describe("nome", () => {
  it.each([
    ["Sofá", true],
    ["a".repeat(100), true],
    ["a".repeat(101), false],
    ["", false],
    ["   ", false],
    ["a\u0000b", false],
    ["a\u007fb", false],
    ["a\u0085b", false],
    ["a\u202ab", false],
    ["a\u202eb", false],
    ["a\u2066b", false],
    ["a\u2069b", false],
    ["Meu sofá novo", true],
  ])("%j é nome válido? %s", (name, ok) => {
    expect(isObjectName(name)).toBe(ok);
  });

  it("diz o motivo da recusa e nunca devolve o texto", () => {
    const reason = (name: string): unknown => {
      const issue = issueOf(sofa({ name }));
      expect(JSON.stringify(issue)).not.toContain(name.trim() || "\u0001");
      return (issue as { reason?: unknown }).reason;
    };
    expect(reason("")).toBe("empty");
    expect(reason("   ")).toBe("empty");
    expect(reason("a".repeat(101))).toBe("too-long");
    expect(reason("a\u0007b")).toBe("control");
    expect(reason("a\u202eb")).toBe("bidi");
  });
});

describe("normalizeRotation", () => {
  it.each([
    [370, 10],
    [-90, 270],
    [720, 0],
    [360, 0],
    [0, 0],
    [-360, 0],
    [359, 359],
  ])("%d vira %d", (deg, expected) => {
    expect(normalizeRotation(deg)).toBe(expected);
  });
});

describe("furnitureObjectSchema", () => {
  it("é estrito: aceita o objeto inteiro e recusa chave a mais", () => {
    expect(furnitureObjectSchema.safeParse(sofa()).success).toBe(true);
    expect(furnitureObjectSchema.safeParse(sofa({ extra: 1 })).success).toBe(
      false,
    );
  });
});
