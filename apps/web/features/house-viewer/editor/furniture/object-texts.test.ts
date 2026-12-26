import { openHouse, type House } from "@repo/editor/house";
import {
  customSizes,
  furnishedHouse,
  outsideRooms,
} from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, it } from "vitest";

import { elementNamesOf } from "../element-names";

import { FREEDOM_NOTICE, objectFactsOf } from "./object-texts";

/** O painel diz tipo, ambiente e medidas com a origem, sem coordenadas (SPEC-005, FR-043, FR-086, NFR-008). */
const houseOf = (objects: typeof furnishedHouse.objects): House => {
  const opened = openHouse(
    JSON.parse(JSON.stringify(referenceHouse.project)),
    undefined,
    objects.map(({ object }) => object),
  );
  if (!opened.ok) throw new Error(opened.reason);
  return opened.house;
};
const factsOf = (house: House, index: number) => {
  const object = house.objects[index];
  if (!object) throw new Error("sem objeto");
  return objectFactsOf(
    object,
    house,
    elementNamesOf(house.project, house.analysis, house.objects),
  );
};

describe("objectFactsOf", () => {
  const house = houseOf(furnishedHouse.objects);

  it("diz o tipo, o ambiente e as medidas padrão do sofá, com a origem em texto", () => {
    const sofa = factsOf(house, 0);
    expect(sofa.typeText).toBe("Sofá");
    expect(sofa.roomText).toBe("Sala de estar");
    expect(
      sofa.measures.map(({ label, value, origin }) => [label, value, origin]),
    ).toEqual([
      ["Largura", "2,00\u00a0m", "Padrão do catálogo"],
      ["Profundidade", "0,90\u00a0m", "Padrão do catálogo"],
      ["Altura", "0,85\u00a0m", "Padrão do catálogo"],
    ]);
    expect(sofa.elevation).toBe("0,00\u00a0m");
    expect(sofa.rotation).toBe("0°");
    expect(sofa.colorText).toBe("Cor padrão do tipo");
  });

  it("diz a elevação e o giro da televisão", () => {
    const tv = factsOf(house, 3);
    expect(tv.typeText).toBe("Televisão");
    expect(tv.elevation).toBe("0,55\u00a0m");
    expect(tv.rotation).toBe("180°");
  });

  it("diz 'Informada por você' nas medidas que a pessoa deu", () => {
    const custom = houseOf(customSizes.objects);
    const origins = custom.objects.flatMap((_, index) =>
      factsOf(custom, index).measures.map(({ origin }) => origin),
    );
    expect(new Set(origins)).toContain("Informada por você");
  });

  it("diz 'Fora dos ambientes' sem dizer que cabe ou não cabe (FR-086)", () => {
    const outside = houseOf(outsideRooms.objects);
    const texts = outside.objects.map(
      (_, index) => factsOf(outside, index).roomText,
    );
    expect(texts).toContain("Fora dos ambientes");
    expect(texts.join(" ")).not.toMatch(/cabe|dentro|inteiro/i);
  });

  it("não usa coordenadas, eixo, offset ou nome de biblioteca (NFR-008)", () => {
    const all = JSON.stringify(factsOf(house, 0)) + FREEDOM_NOTICE;
    expect(all).not.toMatch(/\b(x|y|eixo|offset|mesh|three)\b/i);
  });

  it("o aviso do P-19 é o texto decidido", () => {
    expect(FREEDOM_NOTICE).toBe(
      "Você pode deixar os objetos onde quiser. O sistema identifica conflitos e mede espaços com base nas medidas e no desenho simplificado do projeto. A análise não garante a compatibilidade com produtos reais, a circulação adequada nem a conformidade com normas, e não confere a abertura de portas e janelas.",
    );
  });
});
