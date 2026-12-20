import {
  type Appearance,
  paintFloor,
  paintWalls,
  type WallStretch,
} from "@repo/editor/appearance";
import type { HouseScene } from "@repo/renderer/house-scene";
import { type BufferAttribute, Color } from "three";

import { type WallPaint, floorColorsWith, wallPaintOf } from "./palette";

/**
 * Como a cor escolhida chega à malha (SPEC-004, FR-081, FR-083, SC-022). Nada aqui toca em posição, em geometria ou em
 * material: só a cor de cada trecho, e só a do trecho que mudou.
 */

type Part = HouseScene["floors"]["parts"][number];
/** O que a escrita de cor precisa de um trecho: onde ele começa e quantos vértices tem. Vale para os de um objeto também. */
type Span = Pick<Part, "start" | "count">;

/** A cor que a pessoa ainda está escolhendo, no arraste do seletor. Não é projeto e não entra no histórico (EC-41). */
export type PaintPreview =
  | {
      readonly kind: "walls";
      readonly targets: readonly WallStretch[];
      readonly color: string | null;
    }
  | {
      readonly kind: "floor";
      readonly roomId: string;
      readonly color: string | null;
    };

/** A aparência com a prévia por cima. Sem prévia, é a mesma, e nada é refeito. */
export function shownAppearance(
  appearance: Appearance,
  preview: PaintPreview | null,
): Appearance {
  if (preview === null) return appearance;
  return preview.kind === "walls"
    ? paintWalls(appearance, preview.targets, preview.color)
    : paintFloor(appearance, preview.roomId, preview.color);
}

export function paintOf(
  defaults: ReadonlyMap<string, string>,
  appearance: Appearance,
  preview: PaintPreview | null,
): { floorColors: ReadonlyMap<string, string>; wallPaint: WallPaint } {
  const shown = shownAppearance(appearance, preview);
  return {
    floorColors: floorColorsWith(defaults, shown.floors),
    wallPaint: wallPaintOf(shown.walls),
  };
}

/** A cor de cada trecho da malha, na ordem da tabela. */
export const colorsOfParts = (
  parts: readonly Part[],
  floorColors: ReadonlyMap<string, string>,
  wallPaint: WallPaint,
  colorOf: (
    part: Part,
    floorColors: ReadonlyMap<string, string>,
    wallPaint: WallPaint,
  ) => string,
): readonly string[] =>
  parts.map((part) => colorOf(part, floorColors, wallPaint));

/**
 * Escreve em `target` só os vértices dos trechos cuja cor mudou, no lugar, sem alocar outro vetor. Com `previous`
 * nulo, escreve tudo. Devolve se algo foi escrito: sem isso, a cena não precisa ser desenhada de novo.
 */
export function writeChangedColors(
  target: Float32Array,
  parts: readonly Span[],
  previous: readonly string[] | null,
  next: readonly string[],
): boolean {
  let written = false;
  parts.forEach((part, index) => {
    const color = next[index];
    if (color === undefined || previous?.[index] === color) return;
    const rgb = new Color(color).toArray();
    for (let vertex = part.start; vertex < part.start + part.count; vertex += 1)
      target.set(rgb, vertex * 3);
    written = true;
  });
  return written;
}

/** O mesmo, sobre o atributo de cor da malha, que passa a pedir o envio à GPU quando algo mudou. */
export function updateColorAttribute(
  attribute: BufferAttribute,
  parts: readonly Span[],
  previous: readonly string[] | null,
  next: readonly string[],
): boolean {
  const written = writeChangedColors(
    attribute.array as Float32Array,
    parts,
    previous,
    next,
  );
  if (written) attribute.needsUpdate = true;
  return written;
}
