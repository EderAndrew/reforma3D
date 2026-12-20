import { typeOf } from "@repo/furniture/catalog";
import type { FurnitureObject } from "@repo/furniture/object";
import { TONES } from "@repo/furniture/shapes";
import type { FurniturePart } from "@repo/renderer/furniture-mesh";
import type { BufferAttribute } from "three";

import { updateColorAttribute } from "./paint";

/**
 * Como a cor chega à malha de um objeto (SPEC-005, FR-036, FR-089). A cor principal é a do objeto, ou a do tipo quando o
 * objeto não tem uma; as partes de tom fixo têm sempre o mesmo. Pintar reescreve só os vértices que mudaram, no mesmo
 * vetor, sem refazer a geometria nem criar material.
 */

/** A cor das partes `main`: a escolhida para o objeto, ou a padrão do tipo. */
export const mainColorOf = ({ color, type }: FurnitureObject): string =>
  color ?? typeOf(type).defaultColor;

/** A cor de cada trecho, na ordem da tabela. */
export const furnitureColorsOf = (
  parts: readonly FurniturePart[],
  mainColor: string,
): readonly string[] =>
  parts.map(({ origin: { paint } }) =>
    paint.role === "main" ? mainColor : TONES[paint.tone],
  );

/** Escreve só o que mudou. Devolve se algo foi escrito, para a cena saber se precisa ser desenhada de novo. */
export const updateFurnitureColors = (
  attribute: BufferAttribute,
  parts: readonly FurniturePart[],
  previous: readonly string[] | null,
  next: readonly string[],
): boolean => updateColorAttribute(attribute, parts, previous, next);
