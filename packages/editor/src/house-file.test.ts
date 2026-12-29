import { atLimit, furnishedHouse, overLimit } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { EMPTY_BUDGET } from "@repo/materials-budget/budget";
import { describe, expect, it } from "vitest";
import type { Appearance } from "./appearance.ts";
import { e1f2 } from "../tests/budget-house.ts";
import { EMPTY_OBJECTS, type House, openHouse } from "./house.ts";
import {
  FILE_FORMAT,
  FILE_FORMAT_VERSION,
  isFileTooLarge,
  readHouse,
  writeHouse,
} from "./house-file.ts";
import {
  MAX_COLORS,
  MAX_HOUSE_CHARACTERS,
  MAX_HOUSE_FILE_BYTES,
} from "./limits.ts";

const { project } = referenceHouse;

const house = (appearance?: Appearance) => {
  const opened = openHouse(project, appearance);
  if (!opened.ok) throw new Error(opened.reason);
  return opened.house;
};

const written = (appearance?: Appearance): string => {
  const result = writeHouse(house(appearance));
  if (!result.ok) throw new Error(result.reason);
  return result.text;
};

/** Uma gravação da versão 1, como a SPEC-004 grava: os testes dela ficam como estão (house-file-v2.md § Testes). */
const envelope = (parts: Record<string, unknown>) =>
  JSON.stringify({
    format: FILE_FORMAT,
    formatVersion: 1,
    project,
    appearance: { walls: [], floors: [] },
    ...parts,
  });

const painted: Appearance = {
  walls: [],
  floors: [{ roomId: project.rooms[0]?.id ?? "", color: "#dcbf9c" }],
};

describe("writeHouse e readHouse: ida e volta (FR-131, FR-139)", () => {
  it("devolve a mesma casa, sem cor e com cor", () => {
    for (const appearance of [undefined, painted]) {
      const original = house(appearance);
      const read = readHouse(written(appearance));
      if (!read.ok) throw new Error(read.reason);
      expect(read.house.project).toEqual(original.project);
      expect(read.house.appearance).toEqual(original.appearance);
      expect(read.house.analysis).toEqual(original.analysis);
    }
  });

  it("dá o mesmo texto para a mesma casa, e ler e gravar de novo não muda nada", () => {
    const text = written(painted);
    expect(written(painted)).toBe(text);
    const read = readHouse(text);
    if (!read.ok) throw new Error(read.reason);
    const again = writeHouse(read.house);
    expect(again).toEqual({ ok: true, text });
  });

  it("não depende da ordem em que o objeto foi montado", () => {
    const reversed = Object.fromEntries(Object.entries(project).reverse());
    const opened = openHouse(reversed, painted);
    if (!opened.ok) throw new Error(opened.reason);
    expect(writeHouse(opened.house)).toEqual({
      ok: true,
      text: written(painted),
    });
  });

  it("grava só o envelope, o projeto e as cores: nada calculado nem de quem editou (FR-004)", () => {
    const parsed: unknown = JSON.parse(written(painted));
    expect(parsed).toMatchObject({
      format: "reforma3d-house",
      formatVersion: 3,
      appearance: painted,
      objects: [],
    });
    expect(Object.keys(parsed as object)).toEqual([
      "format",
      "formatVersion",
      "project",
      "appearance",
      "objects",
      "budget",
    ]);
    expect(written()).not.toContain("analysis");
  });

  it("guarda o nome com marcação como texto, sem mudar nada (SEC-002)", () => {
    const name = `<img src=x onerror="alert(1)"> & "casa"`;
    const opened = openHouse({ ...project, name });
    if (!opened.ok) throw new Error(opened.reason);
    const result = writeHouse(opened.house);
    if (!result.ok) throw new Error(result.reason);
    const read = readHouse(result.text);
    if (!read.ok) throw new Error(read.reason);
    expect(read.house.project.name).toBe(name);
  });
});

describe("readHouse: cada passo da leitura (house-file.md)", () => {
  it("1. recusa texto acima do limite de caracteres, e aceita no limite (SEC-013)", () => {
    const atLimit = " ".repeat(MAX_HOUSE_CHARACTERS);
    expect(readHouse(atLimit)).toEqual({ ok: false, reason: "not-a-house" });
    expect(readHouse(atLimit + " ")).toEqual({
      ok: false,
      reason: "too-large",
    });
  });

  it("0. o limite em bytes vale só para o arquivo, e é conferido pelo tamanho", () => {
    expect(isFileTooLarge(MAX_HOUSE_FILE_BYTES)).toBe(false);
    expect(isFileTooLarge(MAX_HOUSE_FILE_BYTES + 1)).toBe(true);
    expect(isFileTooLarge(0)).toBe(false);
  });

  it.each(["", "   ", "{", "casa", "[1,", "undefined"])(
    "2. recusa JSON malformado: %j",
    (text) => {
      expect(readHouse(text)).toEqual({ ok: false, reason: "not-a-house" });
    },
  );

  it.each([
    ["null", "null"],
    ["lista", "[]"],
    ["número", "1"],
    ["texto", '"reforma3d-house"'],
    ["sem formato", "{}"],
    ["formato de outro programa", envelope({ format: "outra-coisa" })],
    ["formato com tipo errado", envelope({ format: 1 })],
  ])("3. recusa o que não é uma casa: %s", (_name, text) => {
    expect(readHouse(text)).toEqual({ ok: false, reason: "not-a-house" });
  });

  it.each([4, 0, -1, "1", null, 1.5])(
    "4. recusa a versão %j e não a interpreta",
    (formatVersion) => {
      expect(readHouse(envelope({ formatVersion }))).toEqual({
        ok: false,
        reason: "unsupported-version",
      });
    },
  );

  it("4. a versão desconhecida vale mesmo que o resto esteja errado", () => {
    expect(
      readHouse(
        JSON.stringify({ format: FILE_FORMAT, formatVersion: 4, novo: true }),
      ),
    ).toEqual({ ok: false, reason: "unsupported-version" });
  });

  it.each([
    ["sem projeto", () => envelope({ project: undefined })],
    ["sem aparência", () => envelope({ appearance: undefined })],
    ["aparência que não é objeto", () => envelope({ appearance: [] })],
    ["aparência nula", () => envelope({ appearance: null })],
    ["campo a mais", () => envelope({ extra: 1 })],
    ["data de gravação", () => envelope({ savedAt: "2026-12-14" })],
  ])("5. recusa envelope com problema: %s", (_name, build) => {
    expect(readHouse(build())).toEqual({ ok: false, reason: "damaged" });
  });

  it("6. recusa o projeto que a validação recusa, com os problemas", () => {
    const result = readHouse(envelope({ project: { ...project, walls: [] } }));
    expect(result).toMatchObject({ ok: false, reason: "invalid-project" });
    if (!result.ok && result.reason === "invalid-project")
      expect(result.issues.length).toBeGreaterThan(0);
  });

  it("6. um projeto de versão desconhecida não é aproveitado", () => {
    expect(
      readHouse(envelope({ project: { ...project, schemaVersion: 99 } })),
    ).toMatchObject({ ok: false, reason: "invalid-project" });
  });

  it("7. recusa mais cores que o máximo antes de olhar cada uma, e aceita até o máximo", () => {
    const item = { roomId: "x", color: "#ffffff" };
    const tooMany = readHouse(
      envelope({
        appearance: { walls: [], floors: Array(MAX_COLORS + 1).fill(item) },
      }),
    );
    expect(tooMany).toEqual({
      ok: false,
      reason: "invalid-appearance",
      problem: "too-many",
    });
    const atMax = readHouse(
      envelope({
        appearance: { walls: [], floors: Array(MAX_COLORS).fill(item) },
      }),
    );
    expect(atMax).toMatchObject({ ok: false, reason: "invalid-appearance" });
    expect(atMax).not.toMatchObject({ problem: "too-many" });
  });

  it.each([
    [
      "cor em maiúsculas",
      { walls: [], floors: [{ roomId: "bedroom", color: "#DCBF9C" }] },
    ],
    [
      "cor sem #",
      { walls: [], floors: [{ roomId: "bedroom", color: "dcbf9c" }] },
    ],
    [
      "campo a mais",
      { walls: [], floors: [{ roomId: "bedroom", color: "#dcbf9c", x: 1 }] },
    ],
    ["sem lista de pisos", { walls: [] }],
  ])("7. recusa a aparência malformada: %s", (_name, appearance) => {
    expect(readHouse(envelope({ appearance }))).toEqual({
      ok: false,
      reason: "invalid-appearance",
      problem: "malformed",
    });
  });

  it("8. recusa referência a ambiente que não existe, sem aproveitar o resto", () => {
    const appearance = {
      walls: [],
      floors: [painted.floors[0], { roomId: "sótão", color: "#ffffff" }],
    };
    expect(readHouse(envelope({ appearance }))).toEqual({
      ok: false,
      reason: "invalid-appearance",
      problem: "unknown-reference",
    });
  });

  it("8. recusa itens repetidos", () => {
    const appearance = {
      walls: [],
      floors: [...painted.floors, ...painted.floors],
    };
    expect(readHouse(envelope({ appearance }))).toEqual({
      ok: false,
      reason: "invalid-appearance",
      problem: "repeated",
    });
  });

  it("aceita as cores fora de ordem e as devolve em ordem", () => {
    const rooms = project.rooms.slice(0, 2).map(({ id }) => id);
    const floors = rooms.map((roomId) => ({ roomId, color: "#ffffff" }));
    const read = readHouse(
      envelope({ appearance: { walls: [], floors: floors.toReversed() } }),
    );
    if (!read.ok) throw new Error(read.reason);
    expect(read.house.appearance.floors.map(({ roomId }) => roomId)).toEqual(
      rooms.toSorted(),
    );
  });
});

describe("versão 2 com objetos (house-file-v2.md; FR-171 a FR-174, SC-010, SC-011, SC-016, SC-027)", () => {
  const objectsOf = (fixture: typeof furnishedHouse) =>
    fixture.objects.map(({ object }) => object);

  const furnished = (
    objects: readonly object[] = objectsOf(furnishedHouse),
  ) => {
    const opened = openHouse(project, undefined, objects);
    if (!opened.ok) throw new Error(opened.reason);
    return opened.house;
  };

  const textOf = (objects?: readonly object[]): string => {
    const result = writeHouse(furnished(objects));
    if (!result.ok) throw new Error(result.reason);
    return result.text;
  };

  /** Um arquivo da versão 2 com partes trocadas. */
  const v2 = (parts: Record<string, unknown>) =>
    JSON.stringify({
      format: FILE_FORMAT,
      formatVersion: 2,
      project,
      appearance: { walls: [], floors: [] },
      objects: [],
      ...parts,
    });

  it("grava a versão 3 com as chaves nesta ordem e `objects` em ordem de identidade", () => {
    const parsed = JSON.parse(textOf()) as Record<string, unknown>;
    expect(Object.keys(parsed)).toEqual([
      "format",
      "formatVersion",
      "project",
      "appearance",
      "objects",
      "budget",
    ]);
    expect(parsed.formatVersion).toBe(3);
    expect(FILE_FORMAT_VERSION).toBe(3);
    const ids = (parsed.objects as { id: string }[]).map(({ id }) => id);
    expect(ids).toEqual(
      Array.from({ length: 20 }, (_, index) => `objeto-${String(index + 1)}`),
    );
    expect(textOf()).not.toMatch(/analysis|mesh|vertex|"material"/);
  });

  it("ida e volta da Casa F mobiliada: texto igual byte a byte, casa igual campo a campo", () => {
    const text = textOf();
    const read = readHouse(text);
    if (!read.ok) throw new Error(read.reason);
    expect(read.house.objects).toEqual(objectsOf(furnishedHouse));
    expect(writeHouse(read.house)).toEqual({ ok: true, text });
  });

  it("duas ordens de montagem dão o mesmo texto (FR-174)", () => {
    const objects = objectsOf(furnishedHouse);
    expect(textOf([...objects].reverse())).toBe(textOf(objects));
    const shuffled = objects.map((object, index) => ({
      ...object,
      position: { yMm: object.position.yMm, xMm: object.position.xMm },
      ...(index % 2 === 0 ? {} : { sizeOrigin: { ...object.sizeOrigin } }),
    }));
    expect(textOf(shuffled)).toBe(textOf(objects));
  });

  it("grava `color` só quando a pessoa escolheu, e lê -0 como 0", () => {
    const [first] = objectsOf(furnishedHouse);
    if (!first) throw new Error("fixture");
    const plain = JSON.parse(textOf([first])) as { objects: object[] };
    expect(plain.objects[0]).not.toHaveProperty("color");
    const painted = JSON.parse(textOf([{ ...first, color: "#112233" }])) as {
      objects: { color: string }[];
    };
    expect(painted.objects[0]?.color).toBe("#112233");
    const zero = readHouse(
      v2({
        objects: [{ ...first, position: { xMm: -0, yMm: first.position.yMm } }],
      }).replace('"xMm":0', '"xMm":-0'),
    );
    expect(zero.ok && Object.is(zero.house.objects[0]?.position.xMm, 0)).toBe(
      true,
    );
  });

  it("a versão 1 é lida sem objetos, com projeto e aparência iguais aos da SPEC-004 (SC-027)", () => {
    const v1 = JSON.stringify({
      format: FILE_FORMAT,
      formatVersion: 1,
      project,
      appearance: painted,
    });
    const read = readHouse(v1);
    if (!read.ok) throw new Error(read.reason);
    const opened = openHouse(project, painted);
    if (!opened.ok) throw new Error(opened.reason);
    expect(read.house).toEqual(opened.house);
    expect(read.house.objects).toBe(EMPTY_OBJECTS);
    // Gravada de novo, vira a versão 3 sem objetos.
    const again = writeHouse(read.house);
    if (!again.ok) throw new Error(again.reason);
    expect(JSON.parse(again.text)).toMatchObject({
      formatVersion: 3,
      objects: [],
    });
  });

  it("200 objetos cabem, e o texto fica abaixo da metade do limite (SC-016)", () => {
    const text = textOf(objectsOf(atLimit));
    expect(text.length).toBeLessThan(MAX_HOUSE_CHARACTERS / 2);
    expect(readHouse(text).ok).toBe(true);
  });

  const [object] = furnishedHouse.objects.map(({ object: item }) => item);
  const base = object ?? ({} as never);

  it.each([
    [
      "objects ausente na versão 2",
      () =>
        JSON.stringify({
          format: FILE_FORMAT,
          formatVersion: 2,
          project,
          appearance: { walls: [], floors: [] },
        }),
      "damaged",
    ],
    [
      "objects presente na versão 1",
      () => envelope({ objects: [] }),
      "damaged",
    ],
    ["objects que não é lista (objeto)", () => v2({ objects: {} }), "damaged"],
    ["objects que não é lista (nulo)", () => v2({ objects: null }), "damaged"],
    ["chave a mais no envelope", () => v2({ extra: 1 }), "damaged"],
    ["appearance que não é objeto", () => v2({ appearance: [] }), "damaged"],
    [
      "versão desconhecida",
      () => v2({ formatVersion: 4 }),
      "unsupported-version",
    ],
    ["formato errado", () => v2({ format: "outro" }), "not-a-house"],
    ["projeto inválido", () => v2({ project: {} }), "invalid-project"],
    [
      "aparência inválida",
      () =>
        v2({
          appearance: {
            walls: [],
            floors: [{ roomId: "attic", color: "#ffffff" }],
          },
        }),
      "invalid-appearance",
    ],
  ])("recusa: %s", (_name, text, reason) => {
    expect(readHouse(text())).toMatchObject({ ok: false, reason });
  });

  it("passo 8: um motivo por problema, com o índice e sem o nome", () => {
    const cases: readonly [string, unknown, unknown][] = [
      [
        "campo a mais",
        [{ ...base, extra: 1 }],
        { kind: "object", index: 0, issue: "structure" },
      ],
      [
        "fração",
        [{ ...base, widthMm: 1.5 }],
        { kind: "object", index: 0, issue: "structure" },
      ],
      ["não é objeto", [1], { kind: "object", index: 0, issue: "structure" }],
      [
        "tipo desconhecido",
        [{ ...base, type: "unicorn".repeat(20) }],
        {
          kind: "object",
          index: 0,
          issue: {
            code: "unknown-type",
            type: "unicorn".repeat(20).slice(0, 40),
          },
        },
      ],
      [
        "versão do tipo",
        [{ ...base, typeVersion: 99 }],
        { kind: "object", index: 0, issue: { code: "unknown-type-version" } },
      ],
      [
        "faixa",
        [base, { ...base, id: "objeto-2", widthMm: 1 }],
        { kind: "object", index: 1, issue: { code: "out-of-range" } },
      ],
      [
        "topo",
        [{ ...base, elevationMm: 10_000 }],
        { kind: "object", index: 0, issue: { code: "top-too-high" } },
      ],
      [
        "envelope",
        [{ ...base, position: { xMm: 100_001, yMm: 0 } }],
        { kind: "object", index: 0, issue: { code: "outside-envelope" } },
      ],
      [
        "nome",
        [{ ...base, name: "x\u202ey" }],
        {
          kind: "object",
          index: 0,
          issue: { code: "invalid-name", reason: "bidi" },
        },
      ],
      [
        "cor",
        [{ ...base, color: "red" }],
        { kind: "object", index: 0, issue: { code: "invalid-color" } },
      ],
      [
        "identidade repetida",
        [base, { ...base }],
        { kind: "duplicate-id", index: 1 },
      ],
    ];
    for (const [name, objects, problem] of cases) {
      const result = readHouse(v2({ objects }));
      expect(result, name).toMatchObject({
        ok: false,
        reason: "invalid-objects",
        problem,
      });
      expect(JSON.stringify(result), name).not.toContain(base.name);
    }
  });

  it("201 objetos são recusados antes de olhar cada um; 1e999 e __proto__ também", () => {
    expect(readHouse(v2({ objects: objectsOf(overLimit) }))).toMatchObject({
      reason: "invalid-objects",
      problem: { kind: "too-many" },
    });
    const text = v2({ objects: [base] }).replace(
      /"widthMm":\d+/,
      '"widthMm":1e999',
    );
    expect(readHouse(text)).toMatchObject({
      reason: "invalid-objects",
      problem: { kind: "object", index: 0, issue: "structure" },
    });
    const proto = v2({ objects: [{ ...base }] }).replace(
      '"objects":[{',
      '"objects":[{"__proto__":{"polluted":true},',
    );
    expect(readHouse(proto)).toMatchObject({ reason: "invalid-objects" });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("um tipo desconhecido é citado só como texto cortado em 40 caracteres (EC-42)", () => {
    const result = readHouse(
      v2({ objects: [{ ...base, type: "x".repeat(500) }] }),
    );
    expect(result).toMatchObject({ reason: "invalid-objects" });
    expect(JSON.stringify(result)).not.toContain("x".repeat(41));
    expect(result).toMatchObject({
      problem: { issue: { code: "unknown-type", type: "x".repeat(40) } },
    });
  });
});

describe("versão 3 com orçamento (house-file-v3.md; SC-013)", () => {
  const textOf = (value: House): string => {
    const result = writeHouse(value);
    if (!result.ok) throw new Error(result.reason);
    return result.text;
  };

  it("E1 e F2: ida e volta igual, byte a byte", () => {
    const original = e1f2();
    const text = textOf(original);
    const read = readHouse(text);
    if (!read.ok) throw new Error(read.reason);
    expect(read.house).toEqual(original);
    expect(textOf(read.house)).toBe(text);
  });

  it("grava só o que foi informado, nada calculado (FR-160)", () => {
    const parsed = JSON.parse(textOf(e1f2())) as { budget: object };
    expect(Object.keys(parsed.budget)).toEqual([
      "links",
      "materials",
      "objectPrices",
      "rooms",
      "walls",
    ]);
    expect(textOf(e1f2())).not.toMatch(/packages|cost|total|pending/i);
  });

  it("as versões 1 e 2 são lidas com orçamento vazio", () => {
    for (const parts of [{}, { formatVersion: 2, objects: [] }]) {
      const read = readHouse(envelope(parts));
      if (!read.ok) throw new Error(read.reason);
      expect(read.house.budget).toBe(EMPTY_BUDGET);
    }
  });

  const v3 = (parts: Record<string, unknown>) =>
    envelope({
      formatVersion: 3,
      objects: [],
      budget: EMPTY_BUDGET,
      ...parts,
    });

  it.each([
    ["budget numa versão 1", () => envelope({ budget: EMPTY_BUDGET })],
    [
      "budget numa versão 2",
      () => envelope({ formatVersion: 2, objects: [], budget: EMPTY_BUDGET }),
    ],
    ["versão 3 sem budget", () => v3({ budget: undefined })],
    ["budget que é lista", () => v3({ budget: [] })],
    ["budget nulo", () => v3({ budget: null })],
  ])("%s é arquivo danificado", (_name, text) => {
    expect(readHouse(text())).toEqual({ ok: false, reason: "damaged" });
  });

  it("orçamento inválido diz a parte e o número do item (passo 9)", () => {
    expect(
      readHouse(
        v3({
          budget: {
            ...EMPTY_BUDGET,
            rooms: [{ roomId: "living", materialId: "material-1" }],
          },
        }),
      ),
    ).toEqual({
      ok: false,
      reason: "invalid-budget",
      problem: { kind: "unknown-reference", part: "rooms", index: 0 },
    });
  });
});
