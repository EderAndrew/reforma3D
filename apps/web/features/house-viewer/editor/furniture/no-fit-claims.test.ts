import { CATALOG, CATEGORIES } from "@repo/furniture/catalog";
import type { Finding, SpatialReport } from "@repo/spatial-validation/analyze";
import { objectAt } from "@repo/spatial-validation/fixtures";
import { describe, expect, it } from "vitest";

import {
  TOO_MANY_OBJECTS_TEXT,
  COLOR_TEXT,
  NAME_TEXT,
  editRejectionMessage,
} from "../rejection-texts";
import * as elementTexts from "../spatial/element-texts";
import * as findingTexts from "../spatial/finding-texts";
import { OUT_OF_RANGE, REQUESTED_LABEL } from "../spatial/requested-distance";
import {
  CHECK_TITLE,
  NOT_CHECKED,
  NOT_CHECKED_TITLE,
  RETRY,
  summaryOf,
} from "../spatial/spatial-texts";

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
 * Nenhum texto de objeto afirma que algo cabe, passa ou está bem posicionado (SPEC-005, FR-153, SC-019, P-04). O aviso
 * do P-19 nega o que o sistema não garante, e fica fora da varredura: o outro teste confere o que ele diz.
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

/** Os textos da conferência do espaço: resumo, lista e detalhe (SPEC-006). */
function spatialTexts(): readonly string[] {
  const objects = [
    objectAt({ id: "a", type: "sofa", at: [0, 0] }),
    objectAt({ id: "b", type: "rug", at: [0, 0] }),
  ];
  const label = findingTexts.labelsOf(objects, () => ROOM);
  const findings: Finding[] = (
    ["K-01", "K-02", "K-03", "K-07", "K-08", "K-09", "K-10", "K-11"] as const
  ).map((category) => ({
    key: category,
    category,
    severity: "conflict",
    certainty: category === "K-02" ? "possible" : "identified",
    elements: [
      { entity: "object", id: "a" },
      { entity: "object", id: "b" },
    ],
    measures: (
      [
        "separation",
        "objectTop",
        "wallTop",
        "floorDistance",
        "frontDistance",
        "requested",
      ] as const
    ).map((name) => ({ name, valueMm: 300 })),
    place: { point: { x: 0, y: 0 }, roomIds: [] },
  }));
  findings.push({
    key: "K-04",
    category: "K-04",
    severity: "conflict",
    certainty: "identified",
    elements: [
      { entity: "object", id: "a" },
      { entity: "wall", id: "w" },
    ],
    measures: [
      { name: "separation", valueMm: 300, of: { entity: "wall", id: "w" } },
    ],
    place: { point: { x: 0, y: 0 }, roomIds: [] },
  });
  findings.push(
    ...(
      [
        ["K-02", undefined],
        ["K-05", "whole"],
        ["K-05", "partial"],
        ["K-06", undefined],
        ["K-12", undefined],
      ] as const
    ).map(([category, extent]): Finding => ({
      key: `${category}:${extent ?? "o"}`,
      category,
      severity: "conflict",
      certainty: category === "K-02" ? "possible" : "identified",
      elements: [
        { entity: "object", id: "a" },
        { entity: "opening", id: "o" },
      ],
      measures: (["freeWidth", "occupiedWidth", "occupiedHeight"] as const).map(
        (name) => ({ name, valueMm: 300 }),
      ),
      place: { point: { x: 0, y: 0 }, roomIds: [] },
      ...(extent && { extent }),
    })),
  );
  const report: SpatialReport = {
    limits: "checked",
    status: "incomplete",
    findings,
    counts: { conflict: 2, attention: 1, info: 1 },
    unanalyzed: [{ entity: "object", id: "a" }],
  };
  const summaries = [
    summaryOf({ status: "running" }, 2, label),
    summaryOf({ status: "unavailable" }, 2, label),
    summaryOf({ status: "running" }, 0, label),
    ...(["complete", "incomplete", "editing"] as const).map((status) =>
      summaryOf(
        { status, report: { ...report, status: "complete" } },
        2,
        label,
      ),
    ),
    summaryOf({ status: "incomplete", report }, 2, label),
    summaryOf(
      { status: "incomplete", report: { ...report, limits: "no-rooms" } },
      2,
      label,
    ),
  ];
  const touching = (
    ["front", "back", "left", "right", "above", "below"] as const
  ).map((side) => ({
    element: { entity: "object", id: "b" } as const,
    side,
  }));
  const panel = [
    ...Object.values(elementTexts.PANEL_TEXTS),
    elementTexts.DOOR_LEAF_TEXT,
    elementTexts.roomsText([]),
    elementTexts.roomsText([ROOM, ROOM]),
    elementTexts.touchingText(touching, label, () => ROOM),
    elementTexts.partsClearText(label("b")),
    ...Object.values(elementTexts.SPACE_TEXTS),
    ...elementTexts.SPACE_SIDES.map(([, name]) => name),
    ...(
      [
        { kind: "none" },
        { kind: "inside", obstacle: { entity: "object", id: "b" } },
        {
          kind: "free",
          valueMm: 16,
          obstacle: { entity: "wall", id: "w" },
        },
      ] as const
    ).map((distance) => elementTexts.distanceText(distance, label, () => ROOM)),
  ];
  const doors = [
    ...Object.values(elementTexts.DOOR_SPACE_TEXTS),
    ...elementTexts.sideTitles([[], [ROOM, ROOM]]),
    ...(
      [
        { kind: "none" },
        { kind: "inside", obstacle: { entity: "object", id: "b" } },
        { kind: "free", valueMm: 50, obstacle: { entity: "object", id: "b" } },
      ] as const
    ).map((distance) =>
      elementTexts.doorDistanceText(distance, label, () => ROOM),
    ),
    REQUESTED_LABEL,
    OUT_OF_RANGE,
  ];
  return [
    ...doors,
    ...panel,
    CHECK_TITLE,
    RETRY,
    NOT_CHECKED_TITLE,
    ...NOT_CHECKED,
    ...summaries.flatMap(({ headline, details }) => [headline, ...details]),
    ...findings.flatMap((finding) => {
      const detail = findingTexts.detailOf(finding, {
        objects,
        label,
        roomName: () => ROOM,
        wallName: () => ROOM,
      });
      return [
        findingTexts.sentenceOf(
          finding,
          label,
          () => ROOM,
          () => ROOM,
          () => ROOM,
        ),
        ...findingTexts
          .selectTextsOf(
            finding,
            label,
            () => ROOM,
            () => ROOM,
          )
          .map(({ text }) => text),
        detail.room,
        detail.measure ?? "",
        detail.certainty,
        ...detail.limits,
        findingTexts.categoryTitleOf(finding.category, 2, true),
      ];
    }),
    findingTexts.countLineOf(50, 120, false),
    findingTexts.filteredLineOf(0, 120, false),
    findingTexts.filteredLineOf(3, 120, true),
    ...Object.values(findingTexts.SEVERITY_TEXTS),
    ...Object.values(findingTexts.LIST_TEXTS),
    findingTexts.moreText(50),
  ];
}

/** Termos que a pessoa não precisa entender (NFR-008). */
const JARGON =
  /(colisão de volumes|bounding|interseç|\beixos?\b|tolerância|three|fiber|drei)/iu;

describe("textos da conferência do espaço (FR-091, FR-162, SC-018)", () => {
  it("nenhum afirma que algo cabe ou passa, nem usa termo técnico", () => {
    const texts = spatialTexts();
    expect(texts.length).toBeGreaterThan(30);
    expect(
      texts.filter(
        (text) =>
          CLAIM.test(text) ||
          JARGON.test(text) ||
          /\b(segur[oa]s?|atende|sem problemas)\b/iu.test(text),
      ),
    ).toEqual([]);
  });

  it("a varredura de termos técnicos não é vazia", () => {
    expect(JARGON.test("Há colisão de volumes no eixo X")).toBe(true);
  });
});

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

  it("o aviso do P-19 diz o que o sistema não confere (SPEC-006, FR-160)", () => {
    expect(FREEDOM_NOTICE).toContain(
      "não confere a abertura de portas e janelas",
    );
  });
});
