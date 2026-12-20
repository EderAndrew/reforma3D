/**
 * O que o painel do objeto diz dele (SPEC-005, FR-043, FR-044, FR-086, NFR-008). Funções puras, sem coordenadas, "eixo"
 * ou "offset". O que a pessoa pode mudar, o que é derivado e o que é só leitura ficam em grupos separados, e a origem de
 * cada medida é dita em texto, nunca só pela cor.
 */
import type { House } from "@repo/editor/house";
import { referenceRoomOf } from "@repo/editor/objects";
import { typeOf } from "@repo/furniture/catalog";
import type { FurnitureObject, SizeOrigin } from "@repo/furniture/object";

import { formatLength } from "../../format";
import { OUTSIDE_ROOMS } from "../element-list-items";
import type { ElementNames } from "../element-names";

/** O aviso do P-19, no fim do painel do objeto e no topo do catálogo. */
export const FREEDOM_NOTICE =
  "Você pode posicionar e personalizar os objetos livremente. O sistema ainda não verifica se eles cabem no ambiente, se existem colisões ou se a circulação está livre.";

export const ORIGIN_TEXT: Readonly<Record<SizeOrigin, string>> = {
  catalog: "Padrão do catálogo",
  user: "Informada por você",
};

export interface ObjectMeasure {
  readonly id: "width" | "depth" | "height";
  readonly label: string;
  /** Com unidade: "2,00 m". */
  readonly value: string;
  readonly origin: string;
}

export interface ObjectFacts {
  readonly typeText: string;
  /** "Sala de estar" ou "Fora dos ambientes": só contexto, nunca prova de que o objeto cabe (FR-086). */
  readonly roomText: string;
  readonly measures: readonly ObjectMeasure[];
  readonly elevation: string;
  readonly rotation: string;
  readonly colorText: string;
}

export function objectFactsOf(
  object: FurnitureObject,
  house: House,
  names: ElementNames,
): ObjectFacts {
  const type = typeOf(object.type);
  const roomId = referenceRoomOf(house, {
    x: object.position.xMm,
    y: object.position.yMm,
  });
  const measure = (
    id: ObjectMeasure["id"],
    label: string,
    valueMm: number,
    origin: SizeOrigin,
  ): ObjectMeasure => ({
    id,
    label,
    value: formatLength(valueMm),
    origin: ORIGIN_TEXT[origin],
  });
  return {
    typeText: type.name,
    roomText: roomId === null ? OUTSIDE_ROOMS : names.room(roomId),
    measures: [
      measure("width", "Largura", object.widthMm, object.sizeOrigin.width),
      measure("depth", "Profundidade", object.depthMm, object.sizeOrigin.depth),
      measure("height", "Altura", object.heightMm, object.sizeOrigin.height),
    ],
    elevation: formatLength(object.elevationMm),
    rotation: `${String(object.rotationDeg)}°`,
    colorText: object.color ?? "Cor padrão do tipo",
  };
}
