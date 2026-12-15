import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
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
      refused(house({}).replace('"formatVersion":1', '"formatVersion":2')),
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
