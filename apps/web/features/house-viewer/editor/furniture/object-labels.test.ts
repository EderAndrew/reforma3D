import { describe, expect, it } from "vitest";

import {
  draggedAnnouncement,
  draggedLabel,
  duplicatedAnnouncement,
  duplicatedLabel,
  elevatedLabel,
  insertedAnnouncement,
  insertedLabel,
  movedStepAnnouncement,
  movedStepLabel,
  paintedAnnouncement,
  paintedLabel,
  removedAnnouncement,
  removedLabel,
  renamedAnnouncement,
  renamedLabel,
  resizedAnnouncement,
  resizedLabel,
  restoredAnnouncement,
  restoredLabel,
  rotatedAnnouncement,
  rotatedLabel,
  takenToRoomAnnouncement,
  takenToRoomLabel,
  turnedLabel,
} from "./object-labels";

/**
 * Os rótulos do histórico e os anúncios (SPEC-005, FR-164, contracts/ui-furniture.md § Anúncios e rótulos do histórico).
 * Os textos esperados são escritos à mão, a partir do contrato.
 */
describe("rótulos do histórico", () => {
  it("dizem o verbo e o nome do objeto, no formato do contrato", () => {
    expect(insertedLabel("Sofá 2")).toBe("inserir Sofá 2");
    expect(removedLabel("Sofá")).toBe("remover Sofá");
    expect(duplicatedLabel("Sofá")).toBe("duplicar Sofá");
    expect(draggedLabel("Sofá")).toBe("mover Sofá");
    expect(movedStepLabel("Sofá", 100, "back")).toBe(
      "mover Sofá 10 cm para trás",
    );
    expect(movedStepLabel("Sofá", 10, "left")).toBe(
      "mover Sofá 1 cm para a esquerda",
    );
    expect(takenToRoomLabel("Sofá", "Cozinha")).toBe("levar Sofá para Cozinha");
    expect(turnedLabel("Sofá", "left")).toBe("girar Sofá 90° para a esquerda");
    expect(turnedLabel("Sofá", "right")).toBe("girar Sofá 90° para a direita");
    expect(rotatedLabel("Sofá")).toBe("Sofá, giro");
    expect(restoredLabel("Sofá")).toBe("medidas padrão de Sofá");
    expect(paintedLabel("Sofá")).toBe("cor de Sofá");
    expect(renamedLabel("Sofá")).toBe("nome de Sofá");
  });

  it("a medida vem depois do nome, sem 'do' nem 'da', porque o nome é da pessoa", () => {
    expect(resizedLabel("Sofá", "width")).toBe("Sofá, largura");
    expect(resizedLabel("Sofá", "depth")).toBe("Sofá, profundidade");
    expect(resizedLabel("Sofá", "height")).toBe("Sofá, altura");
    expect(elevatedLabel("Televisão")).toBe("Televisão, altura do chão");
  });

  it("dois objetos do mesmo tipo têm rótulos diferentes", () => {
    expect(insertedLabel("Sofá")).not.toBe(insertedLabel("Sofá 2"));
    expect(removedLabel("Sofá")).not.toBe(removedLabel("Sofá 2"));
  });
});

describe("anúncios", () => {
  it("dizem o que aconteceu com o objeto, em palavras", () => {
    expect(insertedAnnouncement("Sofá", "Sala de estar")).toBe(
      "Sofá inserido na Sala de estar",
    );
    expect(removedAnnouncement("Sofá")).toBe(
      "Sofá removido. Use Desfazer para trazer de volta",
    );
    expect(duplicatedAnnouncement("Sofá 2")).toBe("Cópia criada: Sofá 2");
    expect(draggedAnnouncement("Sofá")).toBe("Sofá movido");
    expect(movedStepAnnouncement("Sofá", 100, "front")).toBe(
      "Sofá movido 10 cm para a frente",
    );
    expect(movedStepAnnouncement("Sofá", 10, "right")).toBe(
      "Sofá movido 1 cm para a direita",
    );
    expect(takenToRoomAnnouncement("Sofá", "Cozinha")).toBe(
      "Sofá levado para Cozinha",
    );
    expect(rotatedAnnouncement("Sofá", 90)).toBe("Sofá girado para 90°");
    expect(restoredAnnouncement("Sofá")).toBe(
      "Medidas padrão de Sofá restauradas",
    );
    expect(paintedAnnouncement("Sofá", "#a0785a")).toBe("Sofá, cor: #a0785a");
    expect(renamedAnnouncement("Sala")).toBe("Nome alterado para Sala");
  });

  it("a medida é dita com a unidade, e o tapete mostra 0,005 m (FR-029)", () => {
    expect(resizedAnnouncement("Sofá", "height", 850)).toBe(
      "Sofá, altura: 0,85\u00a0m",
    );
    expect(resizedAnnouncement("Tapete", "height", 5)).toBe(
      "Tapete, altura: 0,005\u00a0m",
    );
    expect(resizedAnnouncement("Sofá", "elevation", 0)).toBe(
      "Sofá, altura do chão: 0,00\u00a0m",
    );
  });
});
