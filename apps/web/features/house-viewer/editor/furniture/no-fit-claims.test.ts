import { CATALOG, CATEGORIES } from "@repo/furniture/catalog";
import { describe, expect, it } from "vitest";

import {
  TOO_MANY_OBJECTS_TEXT,
  COLOR_TEXT,
  NAME_TEXT,
  editRejectionMessage,
} from "../rejection-texts";

import * as labels from "./object-labels";
import { DIRECTION_TEXTS, STEP_TEXTS } from "./move-texts";
import { FREEDOM_NOTICE, ORIGIN_TEXT } from "./object-texts";
import {
  alreadyRotated,
  rotationRefusalText,
  TURN_TEXTS,
  understoodText,
} from "./rotate-texts";
import { ALREADY_DEFAULT, SIZE_LABELS } from "./size-texts";

/**
 * Nenhum texto de objeto afirma que algo cabe, passa ou está bem posicionado (SPEC-005, FR-153, SC-019, P-04). O aviso do
 * P-19 diz o contrário, de propósito, e por isso fica fora da varredura: o outro teste confere que ele existe.
 */
const CLAIM =
  /\b(cabe|cabem|caber|passa|passam|encaixa|encaixam|bem posicionad[oa]s?|posição (ideal|correta)|sem colis(ão|ões))\b/iu;

const NAME = "Sofá";
const ROOM = "Sala";

function objectTexts(): readonly string[] {
  const rejections = (
    [
      { reason: "too-many-objects" },
      { reason: "no-insertion-point" },
      { reason: "outside-envelope" },
      { reason: "invalid-name" },
      { reason: "invalid-color" },
    ] as const
  ).map((rejection) =>
    editRejectionMessage({ ...rejection, issues: [], by: null, limits: null }, {
      names: {
        wall: () => "parede",
        opening: () => "abertura",
        room: () => ROOM,
        virtualBoundary: () => "limite",
      },
    } as never),
  );
  return [
    ...rejections,
    TOO_MANY_OBJECTS_TEXT,
    COLOR_TEXT,
    NAME_TEXT,
    ...Object.values(ORIGIN_TEXT),
    ...Object.values(DIRECTION_TEXTS),
    ...Object.values(STEP_TEXTS),
    ...Object.values(TURN_TEXTS),
    ...Object.values(SIZE_LABELS),
    ALREADY_DEFAULT,
    alreadyRotated(90),
    understoodText(370, 10) ?? "",
    rotationRefusalText(NAME, "1,5", "fraction"),
    labels.insertedLabel(NAME),
    labels.insertedAnnouncement(NAME, ROOM),
    labels.removedLabel(NAME),
    labels.removedAnnouncement(NAME),
    labels.duplicatedLabel(NAME),
    labels.duplicatedAnnouncement(NAME),
    labels.movedStepLabel(NAME, 100, "front"),
    labels.movedStepAnnouncement(NAME, 100, "front"),
    labels.draggedLabel(NAME),
    labels.draggedAnnouncement(NAME),
    labels.takenToRoomLabel(NAME, ROOM),
    labels.takenToRoomAnnouncement(NAME, ROOM),
    labels.turnedLabel(NAME, "left"),
    labels.rotatedLabel(NAME),
    labels.rotatedAnnouncement(NAME, 90),
    labels.resizedLabel(NAME, "width"),
    labels.restoredLabel(NAME),
    labels.restoredAnnouncement(NAME),
    labels.paintedLabel(NAME),
    labels.paintedAnnouncement(NAME, "#c3d9e8"),
    labels.renamedLabel(NAME),
    labels.renamedAnnouncement(NAME),
    ...Object.values(CATEGORIES),
    ...CATALOG.flatMap((type) => [type.name, type.frontLabel]),
  ];
}

describe("textos de objetos (FR-153, SC-019)", () => {
  it("nenhum afirma que o objeto cabe, passa ou está bem posicionado", () => {
    const texts = objectTexts();
    expect(texts.length).toBeGreaterThan(60);
    expect(texts.filter((text) => CLAIM.test(text))).toEqual([]);
  });

  it("a varredura reconhece uma afirmação (o teste não é vazio)", () => {
    for (const claim of [
      "O sofá cabe aqui.",
      "Passa pela porta.",
      "Bem posicionado",
    ])
      expect(CLAIM.test(claim), claim).toBe(true);
  });

  it("o aviso do P-19 diz o que o sistema ainda não verifica", () => {
    expect(FREEDOM_NOTICE).toContain("ainda não verifica");
  });
});
