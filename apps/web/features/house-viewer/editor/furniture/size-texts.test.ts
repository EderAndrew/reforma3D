import { proposeEdit } from "@repo/editor/edits";
import { openHouse, type House } from "@repo/editor/house";
import { furnishedHouse } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, it } from "vitest";

import { editOf, keyOf } from "../pending-value";

import {
  rangeHelp,
  restoredAnnouncement,
  objectMeasureAnnouncement,
  sizeHistoryLabel,
  objectMeasureRefusalText,
} from "./size-texts";

/** As medidas do objeto: faixa dita no campo e recusa com medida, valor e faixa (SPEC-005, FR-046, EC-11, EC-12). */
const opened = openHouse(
  JSON.parse(JSON.stringify(referenceHouse.project)),
  undefined,
  furnishedHouse.objects.map(({ object }) => object),
);
if (!opened.ok) throw new Error(opened.reason);
const house: House = opened.house;
const sofa = house.objects.find(({ type }) => type === "sofa");
if (!sofa) throw new Error("sem sofá");

const refusalOf = (valueMm: number) => {
  const result = proposeEdit(
    house,
    editOf({ type: "object-size", objectId: sofa.id, field: "width" }, valueMm),
  );
  if (result.ok) throw new Error("devia recusar");
  return objectMeasureRefusalText(result.rejection, {
    name: sofa.name,
    measure: "width",
    valueMm,
  });
};

describe("o alvo da medida de um objeto", () => {
  it("tem uma chave por objeto e medida, e pede a edição do domínio", () => {
    const target = {
      type: "object-size",
      objectId: "o1",
      field: "depth",
    } as const;
    expect(keyOf(target)).toBe("object:o1:depth");
    expect(editOf(target, 900)).toEqual({
      type: "object-size",
      objectId: "o1",
      dimension: "depth",
      valueMm: 900,
    });
  });
});

describe("os textos", () => {
  it("diz a faixa do tipo em metros, com a vírgula", () => {
    expect(rangeHelp(sofa, "width")).toMatch(
      /^de \d+,\d{2,3} a \d+,\d{2,3} m$/,
    );
  });

  it("não usa 'do' nem 'da', porque o nome é da pessoa", () => {
    expect(sizeHistoryLabel(sofa, "width")).toBe(`${sofa.name}, largura`);
    expect(objectMeasureAnnouncement(sofa.name, "height", 850)).toBe(
      `${sofa.name}, altura: 0,85\u00a0m`,
    );
    expect(restoredAnnouncement(sofa.name)).toBe(
      `Medidas padrão de ${sofa.name} restauradas`,
    );
  });

  it("a altura mínima do tapete aparece como 0,005 m (FR-029, EC-63)", () => {
    expect(objectMeasureAnnouncement("Tapete", "height", 5)).toBe(
      "Tapete, altura: 0,005\u00a0m",
    );
  });
});

describe("a recusa de uma medida fora da faixa", () => {
  it("acima do máximo cita a medida, o valor entendido e a faixa (EC-12)", () => {
    const text = refusalOf(4010);
    expect(text).toContain(`${sofa.name}, largura: 4,01`);
    expect(text).toMatch(/fica fora da faixa, de \d+,\d+ a 4,00 m\./);
    expect(text).toMatch(/Nada foi alterado\.$/);
  });

  it("abaixo do mínimo, e zero, citam a faixa e não cortam o valor (EC-11)", () => {
    expect(refusalOf(10)).toContain("largura: 0,01");
    expect(refusalOf(0)).toContain("largura: 0,00");
  });

  it("outros motivos ficam com o texto comum", () => {
    expect(
      objectMeasureRefusalText(
        { reason: "invalid-value", by: null, limits: null, issues: [] },
        { name: "Sofá", measure: "width", valueMm: 1 },
      ),
    ).toBeNull();
  });
});
