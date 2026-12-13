import type { Viewpoint } from "@repo/renderer/viewpoint";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ModeControls } from "./mode-controls";
import type { ReadyHouse } from "./scene/house-context";
import { initialView, reduceView, type Viewpoints } from "./view-state";

/** Quando a visão interna não pode ser usada, e por quê (FR-119, EC-52, US-005). */
const OPEN: Viewpoint = {
  available: true,
  position: [0, 1.6, 0],
  direction: [1, 0, 0],
};
const NARROW: Viewpoint = { available: false, reason: "too-narrow" };

type Rooms = ReadyHouse["project"]["rooms"];
const room = (id: string, name: string): Rooms[number] => ({
  id,
  name,
  walls: [],
});

/** Cada opção pelo nome: se está desabilitada, e o texto associado a ela por `aria-describedby`. */
function optionsOf(
  rooms: Rooms,
  viewpoints: Viewpoints,
  mode: "overview" | "interior" = "overview",
) {
  const markup = renderToStaticMarkup(
    createElement(ModeControls, {
      rooms,
      viewpoints,
      view: reduceView(
        initialView(viewpoints),
        { type: "mode", mode },
        viewpoints,
      ),
      disabled: false,
      onAction: () => undefined,
    }),
  );
  const textOf = (id: string) =>
    new RegExp(`<p id="${id}"[^>]*>([^<]*)</p>`).exec(markup)?.[1];
  return Object.fromEntries<{ disabled: boolean; reason: string | null }>(
    [...markup.matchAll(/<button[^>]*role="radio"[^>]*>/g)].map(([tag]) => {
      const attribute = (name: string) =>
        new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1] ?? "";
      const name = new RegExp(
        `<label[^>]*for="${attribute("id")}"[^>]*>([^<]*)</label>`,
      ).exec(markup)?.[1];
      return [
        name ?? "",
        {
          disabled: tag.includes(' disabled=""'),
          reason: textOf(attribute("aria-describedby")) ?? null,
        },
      ];
    }),
  );
}

const available = { disabled: false, reason: null };

describe("visão interna indisponível", () => {
  it("um ambiente estreito continua na lista, desabilitado e com o motivo, sem afetar os outros", () => {
    const rooms = [room("shaft", "Depósito"), room("living", "Sala")];
    const viewpoints: Viewpoints = new Map<string, Viewpoint>([
      ["shaft", NARROW],
      ["living", OPEN],
    ]);

    expect(optionsOf(rooms, viewpoints, "interior")).toEqual({
      "Visão 3D": available,
      "Vista superior": available,
      "Visão interna": available,
      Depósito: {
        disabled: true,
        reason: "Ambiente estreito demais para a visão interna.",
      },
      Sala: available,
    });
  });

  it.each<[string, Rooms, Viewpoints, string]>([
    [
      "sem ambientes",
      [],
      new Map(),
      "Esta casa não tem ambientes para ver por dentro.",
    ],
    [
      "só com ambientes estreitos",
      [room("shaft", "Depósito")],
      new Map([["shaft", NARROW]]),
      "Os ambientes desta casa são estreitos demais para a visão interna.",
    ],
  ])(
    "casa %s: só esse modo fica desabilitado, com o motivo",
    (_, rooms, viewpoints, reason) => {
      expect(optionsOf(rooms, viewpoints)).toEqual({
        "Visão 3D": available,
        "Vista superior": available,
        "Visão interna": { disabled: true, reason },
      });
    },
  );
});
