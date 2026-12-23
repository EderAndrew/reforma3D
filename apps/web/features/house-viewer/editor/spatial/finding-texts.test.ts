import { MAX_NAME_LENGTH } from "@repo/geometry/limits";
import type { Finding } from "@repo/spatial-validation/analyze";
import { objectAt } from "@repo/spatial-validation/fixtures";
import { describe, expect, it } from "vitest";

import {
  countLineOf,
  detailOf,
  labelsOf,
  sentenceOf,
  categoryTitleOf,
} from "./finding-texts";

const object = (
  id: string,
  type: "sofa" | "rug" | "coffee-table",
  name?: string,
  size?: [number, number, number],
) => {
  const made = objectAt({ id, type, at: [1000, 1000], ...(size && { size }) });
  return { ...made, name: name ?? made.name };
};

const finding = (
  category: Finding["category"],
  ids: readonly string[],
  extra: Partial<Finding> = {},
): Finding => ({
  key: `${category}:${ids.join()}`,
  category,
  severity: "conflict",
  certainty: "identified",
  elements: ids.map((id) => ({ entity: "object", id })),
  measures: [],
  place: { point: { x: 0, y: 0 }, roomIds: [] },
  ...extra,
});

const context = (
  objects: ReturnType<typeof object>[],
  roomOf: (id: string) => string = () => "Sala",
) => ({
  objects,
  label: labelsOf(objects, (found) => roomOf(found.id)),
  roomName: () => "Sala",
});

const sofas = [object("a", "sofa", "A"), object("b", "sofa", "B")];

describe("nomes dos elementos (SEC-007, SEC-012, EC-68, EC-76)", () => {
  it("vêm entre aspas e com o tipo, mesmo quando imitam um aviso", () => {
    const { label } = context([
      object("a", "sofa", "Nenhum conflito encontrado"),
    ]);
    expect(label("a")).toBe('Sofá "Nenhum conflito encontrado"');
  });

  it("um nome longo é cortado", () => {
    const { label } = context([
      object("a", "sofa", "x".repeat(MAX_NAME_LENGTH)),
    ]);
    expect(label("a")).toBe(`Sofá "${"x".repeat(39)}…"`);
  });

  it("nomes iguais do mesmo tipo são distinguidos pelo ambiente e, no mesmo ambiente, por um número", () => {
    const same = [
      object("c", "sofa"),
      object("a", "sofa"),
      object("b", "sofa"),
    ];
    const { label } = context(same, (id) => (id === "c" ? "Quarto" : "Sala"));
    expect(["a", "b", "c"].map(label)).toEqual([
      'Sofá "Sofá" (Sala, 1)',
      'Sofá "Sofá" (Sala, 2)',
      'Sofá "Sofá" (Quarto)',
    ]);
  });
});

describe("frases de K-01 a K-03", () => {
  const { label } = context([
    ...sofas,
    object("t", "rug", "B"),
    object("m", "coffee-table"),
  ]);

  it("móveis no mesmo espaço", () => {
    expect(sentenceOf(finding("K-01", ["a", "b"]), label)).toBe(
      'Sofá "A" e Sofá "B" ocupam o mesmo espaço.',
    );
  });

  it("possível conflito", () => {
    expect(sentenceOf(finding("K-02", ["a", "b"]), label)).toBe(
      'Pode haver um conflito entre Sofá "A" e Sofá "B". Não foi possível comparar o desenho dos dois.',
    );
  });

  it("sobre o tapete: o relatório traz o tapete antes do objeto", () => {
    expect(sentenceOf(finding("K-03", ["t", "a"]), label)).toBe(
      'Sofá "A" está sobre o Tapete "B".',
    );
  });
});

describe("detalhe (FR-017, FR-104, FR-132)", () => {
  const separation: Finding = finding("K-01", ["a", "b"], {
    measures: [
      { name: "separation", valueMm: 300 },
      { name: "sharedHeight", valueMm: 800 },
    ],
    place: { point: { x: 0, y: 0 }, roomIds: ["sala"] },
  });

  it("diz o ambiente, a medida, a certeza e que vale no desenho", () => {
    const userSized = [
      object("a", "sofa", "A", [2000, 900, 800]),
      object("b", "sofa", "B", [2000, 900, 800]),
    ];
    expect(detailOf(separation, context(userSized))).toEqual({
      room: "Sala",
      measure: "Para separar, afaste 0,30\u00a0m.",
      certainty: "Identificado",
      limits: ["Vale no desenho e nas medidas da casa, e não no produto real."],
    });
  });

  it("diz quando depende de medida padrão do catálogo", () => {
    const { limits } = detailOf(
      separation,
      context([
        object("a", "sofa", "A"),
        object("b", "sofa", "B", [2000, 900, 800]),
      ]),
    );
    expect(limits).toContain(
      'Usa a medida padrão do catálogo em Sofá "A": largura, profundidade e altura. Com a medida real, o resultado pode mudar.',
    );
    expect(limits.filter((text) => text.includes('Sofá "B"'))).toEqual([]);
  });

  it("possível diz o que limita a conclusão, sem afirmar o desenho", () => {
    const detail = detailOf(
      finding("K-02", ["a", "b"], { certainty: "possible" }),
      context(sofas),
    );
    expect(detail.certainty).toBe("Possível");
    expect(detail.measure).toBeNull();
    expect(detail.room).toBe("Fora dos ambientes");
    expect(detail.limits).toContain(
      "Só o espaço que cada um ocupa por fora foi comparado.",
    );
  });
});

describe("quantidades (FR-136, SC-020, SC-023)", () => {
  it("o título da categoria traz a quantidade real", () => {
    expect(categoryTitleOf("K-01", 19_900, false)).toBe(
      "Móveis no mesmo espaço: 19.900",
    );
    expect(categoryTitleOf("K-03", 2, true)).toBe("Sobre tapete: ao menos 2");
  });

  it("diz que só a apresentação está limitada", () => {
    expect(countLineOf(50, 19_900, false)).toBe(
      "Mostrando 50 de 19.900. Todos foram conferidos.",
    );
    expect(countLineOf(50, 19_900, true)).toBe(
      "Mostrando 50 de ao menos 19.900.",
    );
  });
});
