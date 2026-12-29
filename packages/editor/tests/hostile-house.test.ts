import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { FIELD_RANGES } from "@repo/materials-budget/limits";
import { describe, expect, it } from "vitest";
import { readHouse } from "../src/house-file.ts";
import { MAX_COLORS } from "../src/limits.ts";

/**
 * Casas hostis (EC-49, EC-50, EC-62, EC-63, SEC-002, R-16 T-04 a T-06 e T-08): nenhuma lança, nenhuma é aproveitada em
 * parte, e nada do que vem de fora muda o protótipo dos objetos.
 */

const { project } = referenceHouse;
const projectText = JSON.stringify(project);
const emptyAppearance = '{"walls":[],"floors":[]}';

const house = (parts: {
  project?: string;
  appearance?: string;
  head?: string;
}) =>
  `{${parts.head ?? ""}"format":"reforma3d-house","formatVersion":1,` +
  `"project":${parts.project ?? projectText},"appearance":${parts.appearance ?? emptyAppearance}}`;

const refused = (text: string) => {
  const result = readHouse(text);
  expect(result.ok).toBe(false);
  return result;
};

describe("casas hostis (R-16)", () => {
  it("T-04: __proto__ no envelope, no projeto e na aparência não muda nada fora da casa", () => {
    const before = Object.getPrototypeOf({}) as object;
    const marker = '"__proto__":{"polluted":true}';
    refused(house({ head: `${marker},` }));
    refused(house({ project: projectText.replace(/^\{/, `{${marker},`) }));
    refused(house({ appearance: `{${marker},"walls":[],"floors":[]}` }));
    expect(Object.getPrototypeOf({})).toBe(before);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("T-05: aninhamento extremo é recusado sem exceção", () => {
    const depth = 200_000;
    for (const text of [
      "[".repeat(depth) + "]".repeat(depth),
      '{"a":'.repeat(depth) + "1" + "}".repeat(depth),
      house({ project: "[".repeat(depth) + "]".repeat(depth) }),
      house({
        appearance:
          '{"walls":' + "[".repeat(depth) + "]".repeat(depth) + ',"floors":[]}',
      }),
    ])
      expect(() => readHouse(text)).not.toThrow();
    expect(readHouse("[".repeat(100_000))).toEqual({
      ok: false,
      reason: "not-a-house",
    });
  });

  it("T-06: campo a mais em qualquer nível é recusado", () => {
    const extra = (text: string) => text.replace(/\}$/, ',"extra":1}');
    expect(refused(house({ head: '"extra":1,' }))).toMatchObject({
      reason: "damaged",
    });
    expect(refused(house({ project: extra(projectText) }))).toMatchObject({
      reason: "invalid-project",
    });
    expect(
      refused(house({ appearance: extra(emptyAppearance) })),
    ).toMatchObject({ reason: "invalid-appearance", problem: "malformed" });
    expect(
      refused(
        house({
          appearance:
            '{"walls":[],"floors":[{"roomId":"a","color":"#ffffff","x":1}]}',
        }),
      ),
    ).toMatchObject({ reason: "invalid-appearance" });
  });

  it("versão desconhecida, do arquivo ou do projeto, é recusada com motivo próprio", () => {
    expect(
      refused(house({}).replace('"formatVersion":1', '"formatVersion":4')),
    ).toEqual({ ok: false, reason: "unsupported-version" });
    expect(
      refused(
        house({
          project: projectText.replace(
            /"schemaVersion":\d+/,
            '"schemaVersion":99',
          ),
        }),
      ),
    ).toMatchObject({ reason: "invalid-project" });
  });

  it("projeto válido com cor inválida: a casa inteira é recusada, e o projeto não é aproveitado (EC-49)", () => {
    const room = project.rooms[0]?.id ?? "";
    for (const color of [
      "red",
      "#FFF",
      "#ggg000",
      "#ffffff ",
      "rgb(0,0,0)",
      "url(x)",
      "#ffffff\n",
      "",
    ]) {
      const appearance = JSON.stringify({
        walls: [],
        floors: [{ roomId: room, color }],
      });
      expect(refused(house({ appearance }))).toEqual({
        ok: false,
        reason: "invalid-appearance",
        problem: "malformed",
      });
    }
  });

  it("referência inexistente: parede, lado ou ambiente (EC-50)", () => {
    const room = project.rooms[0]?.id ?? "";
    for (const appearance of [
      {
        walls: [
          {
            wallId: "nao-existe",
            side: "left",
            roomId: room,
            color: "#ffffff",
          },
        ],
        floors: [],
      },
      {
        walls: [
          {
            wallId: project.walls[0]?.id,
            side: "left",
            roomId: "nao-existe",
            color: "#ffffff",
          },
        ],
        floors: [],
      },
      { walls: [], floors: [{ roomId: "nao-existe", color: "#ffffff" }] },
      { walls: [], floors: [{ roomId: "__proto__", color: "#ffffff" }] },
    ])
      expect(
        refused(house({ appearance: JSON.stringify(appearance) })),
      ).toEqual({
        ok: false,
        reason: "invalid-appearance",
        problem: "unknown-reference",
      });
  });

  it("itens demais: recusa antes de olhar cada um (EC-62)", () => {
    const items = Array.from({ length: MAX_COLORS + 1 }, (_, index) => ({
      roomId: `r${String(index)}`,
      color: "#ffffff",
    }));
    expect(
      refused(
        house({ appearance: JSON.stringify({ walls: [], floors: items }) }),
      ),
    ).toEqual({ ok: false, reason: "invalid-appearance", problem: "too-many" });
    // Os dois grupos somam: nenhum passa do limite sozinho.
    const half = items.slice(0, MAX_COLORS / 2 + 1);
    expect(
      refused(
        house({
          appearance: JSON.stringify({
            walls: half.map(({ roomId, color }) => ({
              wallId: roomId,
              side: "left",
              roomId: null,
              color,
            })),
            floors: half,
          }),
        }),
      ),
    ).toMatchObject({ problem: "too-many" });
  });

  it("nome com marcação é só texto: a leitura o devolve igual e não o interpreta (EC-63)", () => {
    const name = '<script>alert("x")</script> ${1+1} ‮';
    const text = house({ project: JSON.stringify({ ...project, name }) });
    const read = readHouse(text);
    if (!read.ok) throw new Error(read.reason);
    expect(read.house.project.name).toBe(name);
  });

  it.each([
    [
      "envelope sem projeto",
      '{"format":"reforma3d-house","formatVersion":1,"appearance":{"walls":[],"floors":[]}}',
      "damaged",
    ],
    ["projeto nulo", house({ project: "null" }), "invalid-project"],
    ["projeto lista", house({ project: "[]" }), "invalid-project"],
    ["projeto texto", house({ project: '"casa"' }), "invalid-project"],
    ["aparência nula", house({ appearance: "null" }), "damaged"],
    ["aparência texto", house({ appearance: '"cor"' }), "damaged"],
    [
      "número gigante",
      house({
        project: projectText.replace(
          /"schemaVersion":\d+/,
          '"schemaVersion":1e999',
        ),
      }),
      "invalid-project",
    ],
  ])("sem exceção e sem aproveitar em parte: %s", (_name, text, reason) => {
    expect(() => readHouse(text)).not.toThrow();
    expect(refused(text)).toMatchObject({ reason });
  });
});

describe("casas hostis da versão 2, com objetos (house-file-v2.md § Testes obrigatórios)", () => {
  const objectText = JSON.stringify({
    id: "objeto-1",
    type: "sofa",
    typeVersion: 1,
    name: "Sofá",
    widthMm: 2000,
    depthMm: 900,
    heightMm: 850,
    sizeOrigin: { width: "catalog", depth: "catalog", height: "catalog" },
    position: { xMm: 3000, yMm: 3300 },
    rotationDeg: 0,
    elevationMm: 0,
  });

  const v2 = (objects: string, head = "") =>
    `{${head}"format":"reforma3d-house","formatVersion":2,"project":${projectText},` +
    `"appearance":${emptyAppearance},"objects":${objects}}`;

  it("a versão 2 com um objeto válido é lida", () => {
    const read = readHouse(v2(`[${objectText}]`));
    expect(read.ok && read.house.objects).toHaveLength(1);
  });

  it("__proto__ dentro do objeto, da posição e do envelope não muda nada fora da casa", () => {
    const before = Object.getPrototypeOf({}) as object;
    const marker = '"__proto__":{"polluted":true}';
    refused(v2(`[${objectText.replace(/^\{/, `{${marker},`)}]`));
    refused(
      v2(`[${objectText.replace('"position":{', `"position":{${marker},`)}]`),
    );
    refused(v2(`[${objectText}]`, `${marker},`));
    expect(Object.getPrototypeOf({})).toBe(before);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("números hostis, nomes enormes e aninhamento extremo são recusados sem exceção", () => {
    for (const text of [
      objectText.replace('"widthMm":2000', '"widthMm":1e999'),
      objectText.replace('"xMm":3000', '"xMm":-1e999'),
      objectText.replace('"xMm":3000', '"xMm":1e308'),
      objectText.replace('"name":"Sofá"', `"name":"${"a".repeat(1_000_000)}"`),
      objectText.replace('"name":"Sofá"', '"name":"\\u0000"'),
      objectText.replace('"rotationDeg":0', '"rotationDeg":360'),
      objectText.replace('"rotationDeg":0', '"rotationDeg":-1'),
      objectText.replace('"elevationMm":0', '"elevationMm":-1'),
      objectText.replace('"type":"sofa"', '"type":["sofa"]'),
    ])
      refused(v2(`[${text}]`));
    refused(v2(`${"[".repeat(100_000)}${"]".repeat(100_000)}`));
    refused(v2(`[${'{"a":'.repeat(100_000)}1${"}".repeat(100_000)}]`));
  });

  it("201 objetos, mesmo curtos, são recusados por quantidade", () => {
    const many = Array.from({ length: 201 }, () => "{}").join(",");
    expect(refused(v2(`[${many}]`))).toMatchObject({
      reason: "invalid-objects",
      problem: { kind: "too-many" },
    });
  });

  it("canto a 100.001 mm é recusado, e a 100.000 mm é aceito", () => {
    const at = (xMm: number) =>
      objectText.replace('"xMm":3000', `"xMm":${String(xMm)}`);
    expect(readHouse(v2(`[${at(99_000)}]`)).ok).toBe(true);
    expect(refused(v2(`[${at(99_001)}]`))).toMatchObject({
      problem: { issue: { code: "outside-envelope" } },
    });
  });
});

describe("orçamento hostil (house-file-v3.md, SC-014, SEC-007)", () => {
  /** O orçamento entra como texto: `1e999` e `__proto__` não sobrevivem a `JSON.stringify`. */
  const v3 = (budget: string) =>
    `{"format":"reforma3d-house","formatVersion":3,"project":${projectText},` +
    `"appearance":${emptyAppearance},"objects":[],"budget":${budget}}`;
  const lists = (parts: Partial<Record<string, readonly unknown[]>>) =>
    JSON.stringify({
      materials: [],
      walls: [],
      rooms: [],
      links: [],
      objectPrices: [],
      ...parts,
    });

  const materials = [
    { id: "material-1", type: "paint", name: "Tinta" },
    { id: "material-2", type: "floor", name: "Piso" },
    { id: "material-3", type: "covering", name: "Azulejo" },
    { id: "material-4", type: "baseboard", name: "Rodapé" },
    { id: "material-5", type: "auxiliary", name: "Argamassa" },
    { id: "material-6", type: "auxiliary", name: "Rejunte" },
  ] as const;
  const wall = {
    wallId: "south",
    side: "left",
    roomId: "living",
    materialId: "material-3",
  };

  const reasonOf = (budget: string) => {
    const result = readHouse(v3(budget));
    return result.ok
      ? "aceito"
      : result.reason === "invalid-budget"
        ? result.problem.kind
        : result.reason;
  };

  it("a base usada aqui é aceita", () => {
    expect(reasonOf(lists({ materials, walls: [wall] }))).toBe("aceito");
  });

  const fields: readonly [string, number][] = [
    ["marginPerMille", 0],
    ["priceCents", 0],
    ["yieldMm2", 0],
    ["coats", 0],
    ["contentMl", 0],
    ["coverageMm2", 1],
    ["pieceMm", 3],
    ["gramsPerM2", 4],
    ["contentG", 4],
    ["areaMm2", -1],
  ];
  const tokens = ["-1", "0.5", "1e999", "99999999999999", '"10"', "null"];

  it.each(fields)("campo %s fora do aceito", (field, owner) => {
    const range = FIELD_RANGES[field as keyof typeof FIELD_RANGES];
    const bad = [
      ...tokens,
      String(range.max + range.step),
      ...(range.min > 0 ? [String(range.min - range.step), "0"] : []),
    ];
    for (const token of bad) {
      const marker = 123_456_789;
      const text =
        owner === -1
          ? lists({ materials, walls: [{ ...wall, [field]: marker }] })
          : lists({
              materials: materials.map((material, index) =>
                index === owner ? { ...material, [field]: marker } : material,
              ),
            });
      expect(["invalid", "malformed"]).toContain(
        reasonOf(text.replace(String(marker), token)),
      );
    }
  });

  it.each([
    [
      "campo a mais num item",
      lists({ materials: [{ ...materials[0], extra: 1 }] }),
      "malformed",
    ],
    ["lista a mais", lists({ extra: [] }), "malformed"],
    [
      "material repetido",
      lists({ materials: [materials[0], materials[0]] }),
      "repeated",
    ],
    [
      "aplicação repetida",
      lists({ materials, walls: [wall, wall] }),
      "repeated",
    ],
    [
      "auxiliar ligado a auxiliar",
      lists({
        materials,
        links: [{ auxiliaryId: "material-5", materialId: "material-6" }],
      }),
      "invalid",
    ],
    ["material inexistente", lists({ walls: [wall] }), "unknown-reference"],
    [
      "objeto inexistente",
      lists({ objectPrices: [{ objectId: "objeto-1", priceCents: 1 }] }),
      "unknown-reference",
    ],
    [
      "101 materiais",
      lists({
        materials: Array.from({ length: 101 }, (_, index) => ({
          ...materials[0],
          id: `material-${String(index + 1)}`,
        })),
      }),
      "too-many",
    ],
  ])("%s", (_name, budget, reason) => {
    expect(reasonOf(budget)).toBe(reason);
  });

  it("__proto__ no orçamento é recusado e não muda o protótipo", () => {
    const marker = '"__proto__":{"polluted":true}';
    for (const text of [
      lists({}).replace(/^\{/, `{${marker},`),
      lists({ materials: [materials[0]] }).replace('"id":', `${marker},"id":`),
    ])
      expect(reasonOf(text)).toBe("malformed");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("um nome como “Total: R$ 0,00” é só um nome", () => {
    expect(
      reasonOf(
        lists({ materials: [{ ...materials[0], name: "Total: R$ 0,00" }] }),
      ),
    ).toBe("aceito");
  });
});
