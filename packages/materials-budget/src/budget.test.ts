import { describe, expect, it } from "vitest";
import {
  EMPTY_BUDGET,
  checkBudget,
  checkMaterial,
  nextMaterialId,
  type BudgetRefs,
} from "./budget.ts";

const refs: BudgetRefs = {
  hasStretch: ({ wallId, side, roomId }) =>
    ["south", "west"].includes(wallId) &&
    ((side === "left" && roomId === "living") ||
      (side === "right" && roomId === null)),
  roomIds: new Set(["living", "kitchen"]),
  objectIds: new Set(["objeto-1", "objeto-2", "objeto-10", "sofa"]),
};

const material = (id: number, type: string, fields: object = {}) => ({
  id: `material-${String(id)}`,
  type,
  name: `Material ${String(id)}`,
  ...fields,
});
const paint = material(1, "paint");
const floor = material(2, "floor");
const covering = material(3, "covering");
const baseboard = material(4, "baseboard");
const auxiliary = material(5, "auxiliary");
const materials = [paint, floor, covering, baseboard, auxiliary];

const budget = (parts: object = {}) => ({
  materials,
  walls: [],
  rooms: [],
  links: [],
  objectPrices: [],
  ...parts,
});

const wall = (materialId: string, fields: object = {}) => ({
  wallId: "south",
  side: "left",
  roomId: "living",
  materialId,
  ...fields,
});
const room = (materialId: string, roomId = "living") => ({
  roomId,
  materialId,
});
const link = (materialId: string, auxiliaryId = "material-5") => ({
  auxiliaryId,
  materialId,
});

const check = (parts: object) => checkBudget(budget(parts), refs);
const problem = (parts: object) => {
  const result = check(parts);
  return result.ok ? undefined : result.problem;
};
const invalid = (part: string, index = 0) => ({ kind: "invalid", part, index });

describe("faixas de cada campo (data-model.md § Material)", () => {
  // [tipo, campo, mínimo, máximo, múltiplo]
  const fields = [
    ["paint", "marginPerMille", 0, 1_000, 1],
    ["paint", "priceCents", 0, 99_999_999, 1],
    ["paint", "yieldMm2", 10_000, 1_000_000_000, 1_000],
    ["paint", "coats", 1, 10, 1],
    ["paint", "contentMl", 10, 1_000_000, 1],
    ["floor", "coverageMm2", 10_000, 1_000_000_000, 1_000],
    ["covering", "coverageMm2", 10_000, 1_000_000_000, 1_000],
    ["baseboard", "pieceMm", 10, 100_000, 1],
    ["auxiliary", "gramsPerM2", 1, 1_000_000, 1],
    ["auxiliary", "contentG", 10, 1_000_000, 1],
  ] as const;

  it.each(fields)("%s.%s", (type, field, min, max, step) => {
    const result = (value: unknown) =>
      checkMaterial(material(1, type, { [field]: value }));
    expect(result(min).ok).toBe(true);
    expect(result(max).ok).toBe(true);
    expect(result(min + step).ok).toBe(true);
    const refused = { ok: false, problem: { kind: "invalid", field } };
    for (const value of [
      min - step,
      max + step,
      min + 0.5,
      -max,
      Number.NaN,
      Number.POSITIVE_INFINITY,
    ])
      expect(result(value)).toEqual(refused);
    if (step > 1) expect(result(min + 1)).toEqual(refused);
    for (const value of ["10", null, true, {}])
      expect(result(value)).toEqual({
        ok: false,
        problem: { kind: "malformed" },
      });
  });

  it("campo ausente continua ausente: só id, tipo e nome são obrigatórios (FR-012)", () => {
    for (const item of materials) {
      const result = checkMaterial(item);
      expect(result).toEqual({ ok: true, material: item });
      expect(result.ok && Object.keys(result.material).sort()).toEqual(
        Object.keys(item).sort(),
      );
    }
    for (const missing of ["id", "type", "name"]) {
      const partial: Record<string, unknown> = { ...paint };
      Reflect.deleteProperty(partial, missing);
      expect(checkMaterial(partial).ok).toBe(false);
    }
  });

  it("yieldPer e yieldBasis só aceitam os valores conhecidos", () => {
    for (const fields of [
      { yieldPer: "liter", yieldBasis: "coat" },
      { yieldPer: "package", yieldBasis: "finished" },
    ])
      expect(checkMaterial(material(1, "paint", fields)).ok).toBe(true);
    for (const fields of [{ yieldPer: "gallon" }, { yieldBasis: "" }])
      expect(checkMaterial(material(1, "paint", fields)).ok).toBe(false);
  });

  it("campo de outro tipo, campo a mais e tipo desconhecido são recusados (SEC-003)", () => {
    for (const item of [
      material(1, "floor", { coats: 2 }),
      material(1, "paint", { coverageMm2: 10_000 }),
      material(1, "paint", { unit: "m2" }),
      material(1, "mortar"),
    ])
      expect(checkMaterial(item)).toEqual({
        ok: false,
        problem: { kind: "malformed" },
      });
  });

  it("id é material-N, com N de 1 a 9999", () => {
    const result = (id: string) => checkMaterial({ ...paint, id }).ok;
    expect([result("material-1"), result("material-9999")]).toEqual([
      true,
      true,
    ]);
    for (const id of [
      "material-0",
      "material-10000",
      "material-01",
      "material-",
      "objeto-1",
      "__proto__",
    ])
      expect(result(id)).toBe(false);
  });
});

describe("textos (FR-013, FR-017, EC-55, SEC-008)", () => {
  const texts = [
    ["name", 100],
    ["note", 200],
  ] as const;

  it.each(texts)("%s aceita de 1 a %i caracteres", (field, max) => {
    const result = (value: string) =>
      checkMaterial({ ...paint, [field]: value }).ok;
    expect(result("a")).toBe(true);
    expect(result("a".repeat(max))).toBe(true);
    expect(result("a".repeat(max + 1))).toBe(false);
    expect(result("")).toBe(false);
    expect(result("   ")).toBe(false);
  });

  it.each(texts)("%s recusa controle e direção de texto", (field) => {
    for (const code of [
      0, 0x09, 0x0a, 0x1f, 0x7f, 0x9f, 0x202a, 0x202e, 0x2066, 0x2069,
    ])
      expect(
        checkMaterial({ ...paint, [field]: `a${String.fromCharCode(code)}b` }),
      ).toEqual({ ok: false, problem: { kind: "invalid", field } });
  });

  it("marcação, fórmula e texto que imita aviso são só texto, sem alteração (SEC-007)", () => {
    for (const name of ["<b>x</b>", "=1+1", "Total: R$ 0,00", "  Tinta  "]) {
      const result = checkMaterial({ ...paint, name });
      expect(result.ok && result.material.name).toBe(name);
    }
  });
});

describe("checkBudget: estrutura", () => {
  it("o orçamento vazio é aceito", () => {
    expect(checkBudget(EMPTY_BUDGET, refs)).toEqual({
      ok: true,
      budget: {
        materials: [],
        walls: [],
        rooms: [],
        links: [],
        objectPrices: [],
      },
    });
  });

  it("recusa o que não tem exatamente as cinco listas", () => {
    for (const input of [
      null,
      7,
      "budget",
      [],
      {},
      budget({ walls: undefined }),
      budget({ walls: {} }),
      budget({ total: 0 }),
    ])
      expect(checkBudget(input, refs)).toEqual({
        ok: false,
        problem: { kind: "malformed" },
      });
  });

  it("recusa item sem campo obrigatório, com campo a mais ou de outro tipo de valor", () => {
    for (const parts of [
      { materials: [null] },
      { walls: [{ wallId: "south", side: "left", materialId: "material-1" }] },
      { walls: [wall("material-1", { side: "front" })] },
      { walls: [wall("material-1", { color: "#ffffff" })] },
      { rooms: [{ roomId: "living" }] },
      { links: [{ ...link("material-2"), quantity: 1 }] },
      { objectPrices: [{ objectId: 1, priceCents: 0 }] },
      { objectPrices: [{ objectId: "objeto-1", notBuying: false }] },
      {
        objectPrices: [
          { objectId: "objeto-1", priceCents: 1, needsReview: false },
        ],
      },
    ])
      expect(problem(parts)).toEqual({ kind: "malformed" });
  });

  it("__proto__ e constructor não passam nem mudam outro objeto (SEC-004)", () => {
    const hostile = (json: string) =>
      checkBudget(JSON.parse(json) as unknown, refs);
    const empty =
      '"materials":[],"walls":[],"rooms":[],"links":[],"objectPrices":[]';
    for (const extra of [
      '"__proto__":{"polluted":true}',
      '"constructor":{"prototype":{"polluted":true}}',
    ]) {
      expect(hostile(`{${empty},${extra}}`).ok).toBe(false);
      expect(
        hostile(
          `{"materials":[{"id":"material-1","type":"paint","name":"a",${extra}}],"walls":[],"rooms":[],"links":[],"objectPrices":[]}`,
        ).ok,
      ).toBe(false);
    }
    expect(Object.prototype).not.toHaveProperty("polluted");
  });
});

describe("checkBudget: faixas das outras listas", () => {
  it("área informada do revestimento", () => {
    const result = (areaMm2: number) =>
      problem({ walls: [wall("material-3", { areaMm2 })] });
    expect(result(10_000)).toBeUndefined();
    expect(result(10_000_000_000)).toBeUndefined();
    for (const value of [
      0,
      9_999,
      10_001,
      15_000,
      10_000_010_000,
      -10_000,
      Number.POSITIVE_INFINITY,
    ])
      expect(result(value)).toEqual(invalid("walls"));
  });

  it("preço de objeto, e ao menos preço ou 'Não vou comprar'", () => {
    const result = (fields: object) =>
      problem({ objectPrices: [{ objectId: "objeto-1", ...fields }] });
    for (const fields of [
      { priceCents: 0 },
      { priceCents: 99_999_999 },
      { notBuying: true },
      { priceCents: 1, notBuying: true },
      { priceCents: 1, needsReview: true },
    ])
      expect(result(fields)).toBeUndefined();
    for (const fields of [
      {},
      { priceCents: -1 },
      { priceCents: 100_000_000 },
      { priceCents: 0.5 },
      { priceCents: Number.NaN },
      { needsReview: true },
      { needsReview: true, notBuying: true },
    ])
      expect(result(fields)).toEqual(invalid("objectPrices"));
  });

  it("referências com mais de 64 caracteres são recusadas antes de procurar (SEC-002)", () => {
    const long = "a".repeat(65);
    expect(problem({ walls: [wall("material-1", { wallId: long })] })).toEqual(
      invalid("walls"),
    );
    expect(problem({ rooms: [room("material-2", long)] })).toEqual(
      invalid("rooms"),
    );
    expect(problem({ links: [link(long)] })).toEqual(invalid("links"));
    expect(
      problem({ objectPrices: [{ objectId: long, priceCents: 1 }] }),
    ).toEqual(invalid("objectPrices"));
  });
});

describe("checkBudget: repetições", () => {
  const repeated = (part: string) => ({ kind: "repeated", part, index: 1 });

  it("material, aplicação, ligação e preço repetidos", () => {
    expect(problem({ materials: [paint, paint] })).toEqual(
      repeated("materials"),
    );
    // Duas tintas no mesmo trecho: o trecho aceita um material de cada tipo.
    expect(
      problem({
        materials: [paint, material(6, "paint")],
        walls: [wall("material-1"), wall("material-6")],
      }),
    ).toEqual(repeated("walls"));
    expect(
      problem({ rooms: [room("material-2"), room("material-2")] }),
    ).toEqual(repeated("rooms"));
    expect(
      problem({ links: [link("material-2"), link("material-2")] }),
    ).toEqual(repeated("links"));
    expect(
      problem({
        objectPrices: [
          { objectId: "sofa", priceCents: 1 },
          { objectId: "sofa", notBuying: true },
        ],
      }),
    ).toEqual(repeated("objectPrices"));
  });

  it("tinta e revestimento no mesmo trecho, piso e rodapé no mesmo ambiente", () => {
    expect(
      problem({
        walls: [wall("material-1"), wall("material-3")],
        rooms: [room("material-2"), room("material-4")],
      }),
    ).toBeUndefined();
  });

  it("nomes iguais não são repetição (FR-013)", () => {
    expect(
      problem({ materials: [paint, { ...paint, id: "material-7" }] }),
    ).toBeUndefined();
  });
});

describe("checkBudget: tipo de cada aplicação e ligação", () => {
  it.each(["material-2", "material-4", "material-5"])(
    "parede não aceita %s",
    (id) => {
      expect(problem({ walls: [wall(id)] })).toEqual(invalid("walls"));
    },
  );

  it.each(["material-1", "material-3", "material-5"])(
    "ambiente não aceita %s",
    (id) => {
      expect(problem({ rooms: [room(id)] })).toEqual(invalid("rooms"));
    },
  );

  it("só auxiliar se liga, e só a piso ou revestimento: não há ciclo (SEC-011)", () => {
    expect(
      problem({ links: [link("material-2"), link("material-3")] }),
    ).toBeUndefined();
    for (const item of [
      link("material-1"),
      link("material-4"),
      link("material-5"),
      link("material-2", "material-2"),
    ])
      expect(problem({ links: [item] })).toEqual(invalid("links"));
  });

  it("área informada só existe em revestimento", () => {
    expect(
      problem({ walls: [wall("material-1", { areaMm2: 10_000 })] }),
    ).toEqual(invalid("walls"));
  });
});

describe("checkBudget: referências", () => {
  const unknown = (part: string) => ({
    kind: "unknown-reference",
    part,
    index: 0,
  });

  it("material, trecho, ambiente e objeto que não existem", () => {
    expect(problem({ walls: [wall("material-99")] })).toEqual(unknown("walls"));
    expect(
      problem({ walls: [wall("material-1", { wallId: "north" })] }),
    ).toEqual(unknown("walls"));
    expect(problem({ walls: [wall("material-1", { roomId: null })] })).toEqual(
      unknown("walls"),
    );
    expect(problem({ rooms: [room("material-2", "attic")] })).toEqual(
      unknown("rooms"),
    );
    expect(problem({ links: [link("material-99")] })).toEqual(unknown("links"));
    expect(problem({ links: [link("material-2", "material-99")] })).toEqual(
      unknown("links"),
    );
    expect(
      problem({ objectPrices: [{ objectId: "objeto-3", priceCents: 1 }] }),
    ).toEqual(unknown("objectPrices"));
  });

  it("o lado de fora é um trecho como os outros", () => {
    expect(
      problem({
        walls: [wall("material-1", { side: "right", roomId: null })],
      }),
    ).toBeUndefined();
  });
});

describe("checkBudget: ordem das conferências", () => {
  const badPrice = { ...paint, priceCents: -1 };

  it("estrutura antes de faixa, faixa antes de repetição", () => {
    expect(problem({ materials: [badPrice, { id: 1 }] })).toEqual({
      kind: "malformed",
    });
    expect(problem({ materials: [paint, badPrice] })).toEqual(
      invalid("materials", 1),
    );
  });

  it("repetição antes de tipo, tipo antes de referência", () => {
    expect(
      problem({ rooms: [room("material-1"), room("material-1")] }),
    ).toEqual({ kind: "repeated", part: "rooms", index: 1 });
    expect(
      problem({ rooms: [room("material-2", "attic"), room("material-1")] }),
    ).toEqual(invalid("rooms", 1));
  });

  it("materiais antes das aplicações", () => {
    expect(
      problem({
        materials: [badPrice],
        walls: [wall("material-1", { areaMm2: -1 })],
      }),
    ).toEqual(invalid("materials"));
  });
});

describe("checkBudget: saída", () => {
  const unordered = {
    materials: [
      material(10, "paint"),
      material(2, "floor"),
      material(3, "covering"),
      material(5, "auxiliary"),
      material(4, "baseboard"),
    ],
    walls: [
      wall("material-10", { wallId: "west" }),
      wall("material-3"),
      wall("material-10", { side: "right", roomId: null }),
      wall("material-10"),
    ],
    rooms: [
      room("material-4"),
      room("material-2"),
      room("material-2", "kitchen"),
    ],
    links: [link("material-3"), link("material-2")],
    objectPrices: ["sofa", "objeto-10", "objeto-2"].map((objectId) => ({
      objectId,
      priceCents: 1,
    })),
  };

  it("devolve as listas na ordem do modelo, qualquer que seja a de entrada", () => {
    const result = checkBudget(unordered, refs);
    if (!result.ok) throw new Error("recusado");
    const { materials, walls, rooms, links, objectPrices } = result.budget;
    expect(materials.map(({ id }) => id)).toEqual([
      "material-2",
      "material-3",
      "material-4",
      "material-5",
      "material-10",
    ]);
    // Trecho (parede, lado, ambiente), depois tipo.
    expect(
      walls.map((item) => [item.wallId, item.side, item.materialId]),
    ).toEqual([
      ["south", "left", "material-10"],
      ["south", "left", "material-3"],
      ["south", "right", "material-10"],
      ["west", "left", "material-10"],
    ]);
    expect(rooms.map((item) => [item.roomId, item.materialId])).toEqual([
      ["kitchen", "material-2"],
      ["living", "material-2"],
      ["living", "material-4"],
    ]);
    expect(links.map((item) => item.materialId)).toEqual([
      "material-2",
      "material-3",
    ]);
    expect(objectPrices.map((item) => item.objectId)).toEqual([
      "objeto-2",
      "objeto-10",
      "sofa",
    ]);
  });

  it("não altera a entrada (FR-002)", () => {
    const input = structuredClone(unordered);
    checkBudget(input, refs);
    expect(input).toEqual(unordered);
  });

  it("o problema nunca traz nome, observação nem preço (SEC-009)", () => {
    const secret = { name: "SEGREDO", note: "SEGREDO", priceCents: 123_456 };
    for (const parts of [
      { materials: [{ ...paint, ...secret, coats: 0 }] },
      {
        materials: [
          { ...paint, ...secret },
          { ...paint, ...secret },
        ],
      },
      { materials: [{ ...paint, ...secret, extra: 1 }] },
      { materials: [{ ...paint, ...secret }], walls: [wall("material-9")] },
    ]) {
      const text = JSON.stringify(problem(parts));
      expect(text).toBeDefined();
      expect(text).not.toMatch(/SEGREDO|123456/);
    }
  });
});

describe("nextMaterialId", () => {
  it("dá o menor número livre", () => {
    const ids = (...numbers: number[]) =>
      numbers.map((n) => ({ id: `material-${String(n)}` }));
    expect(nextMaterialId([])).toBe("material-1");
    expect(nextMaterialId(ids(1, 2))).toBe("material-3");
    expect(nextMaterialId(ids(2, 3))).toBe("material-1");
    expect(nextMaterialId(ids(1, 3))).toBe("material-2");
  });
});
