import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { buildHouseScene, type HouseScene } from "@repo/renderer/house-scene";
import { describe, expect, it } from "vitest";

import { sameSelection } from "../editor/selection";

import { elementAt, type HitPart } from "./element-at";

/** Cada papel da tabela da R-07 leva a um só tipo de seleção (FR-022, EC-02 a EC-04). */

const WALL = { wallId: "middle" };
const OPENING = {
  ...WALL,
  openingId: "bedroom-door",
  openingType: "door",
} as const;
const place = { start: 0, count: 3 };

const part = (role: string, origin: object): HitPart =>
  ({ role, origin, ...place }) as unknown as HitPart;

describe("elementAt", () => {
  it("face leva ao lado, no trecho do ambiente ou fora", () => {
    const inRoom = {
      ...WALL,
      side: "left",
      space: { kind: "room", roomId: "living" },
    };
    expect(elementAt(part("face", inRoom))).toEqual({
      kind: "face",
      wallId: "middle",
      side: "left",
      roomId: "living",
    });
    expect(
      elementAt(
        part("face", { ...inRoom, side: "right", space: { kind: "exterior" } }),
      ),
    ).toEqual({ kind: "face", wallId: "middle", side: "right", roomId: null });
    expect(
      elementAt(part("face", { ...inRoom, space: { kind: "unassigned" } })),
    ).toMatchObject({ roomId: null });
  });

  it.each(["top", "bottom", "footprint"])("%s leva à parede", (role) => {
    expect(elementAt(part(role, WALL))).toEqual({
      kind: "wall",
      wallId: "middle",
    });
  });

  it("ponta livre leva à parede", () => {
    expect(
      elementAt(part("free-end", { ...WALL, space: { kind: "exterior" } })),
    ).toEqual({
      kind: "wall",
      wallId: "middle",
    });
  });

  it("contato leva à parede que o mostra, e não à vizinha", () => {
    expect(
      elementAt(part("contact", { ...WALL, neighborId: "south" })),
    ).toEqual({
      kind: "wall",
      wallId: "middle",
    });
  });

  it.each(["jamb", "head", "sill", "frame", "glass", "threshold"])(
    "%s leva à abertura",
    (role) => {
      expect(elementAt(part(role, OPENING))).toEqual({
        kind: "opening",
        openingId: "bedroom-door",
      });
    },
  );

  it("piso leva ao ambiente", () => {
    expect(elementAt(part("floor", { roomId: "kitchen" }))).toEqual({
      kind: "room",
      roomId: "kitchen",
    });
  });
});

describe("na Fixture F", () => {
  const project = referenceHouse.project;
  const result = buildHouseScene(project, analyzeProject(project));
  if (!result.ok) throw new Error(result.reason);
  const scene: HouseScene = result.scene;
  const parts = [
    ...scene.floors.parts,
    ...scene.thresholds.parts,
    ...scene.walls.flatMap(({ solid, frames, glass, footprint }) => [
      ...solid.parts,
      ...(frames?.parts ?? []),
      ...(glass?.parts ?? []),
      ...footprint.parts,
    ]),
  ];

  it("todo trecho da cena leva a um elemento que existe", () => {
    const wallIds = new Set(project.walls.map(({ id }) => id));
    const openingIds = new Set(project.openings.map(({ id }) => id));
    const roomIds = new Set(project.rooms.map(({ id }) => id));
    expect(parts.length).toBeGreaterThan(0);
    for (const hit of parts) {
      const selected = elementAt(hit);
      if (selected.kind === "opening")
        expect(openingIds).toContain(selected.openingId);
      else if (selected.kind === "room")
        expect(roomIds).toContain(selected.roomId);
      else if (selected.kind === "object")
        throw new Error("a casa não tem trecho de objeto");
      else expect(wallIds).toContain(selected.wallId);
    }
  });

  it("os quatro tipos de seleção aparecem", () => {
    expect(new Set(parts.map((hit) => elementAt(hit).kind))).toEqual(
      new Set(["wall", "face", "room", "opening"]),
    );
  });

  it("um trecho de objeto leva ao objeto, mesmo com uma parede de mesma identidade (FR-063, A-03)", () => {
    const paint = { role: "main" };
    const hit = part("object", { objectId: "middle", paint });
    expect(elementAt(hit)).toEqual({ kind: "object", objectId: "middle" });
    // A parede de mesma identidade continua sendo uma parede: cada malha devolve o seu tipo.
    expect(elementAt(part("top", WALL))).toEqual({
      kind: "wall",
      wallId: "middle",
    });
    expect(sameSelection(elementAt(hit), elementAt(part("top", WALL)))).toBe(
      false,
    );
  });
});
