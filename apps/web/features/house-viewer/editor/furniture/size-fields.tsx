"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";

import { applyEdit } from "../apply-edit";
import { useEditorStoreApi } from "../editor-store-provider";
import type { Property } from "../element-properties";
import { MeasureField } from "../measure-field";
import { keyOf } from "../pending-value";

import {
  elevatedLabel,
  resizedLabel,
  restoredAnnouncement,
  restoredLabel,
} from "./object-labels";
import { ORIGIN_TEXT } from "./object-texts";
import {
  ALREADY_DEFAULT,
  DIMENSIONS,
  elevationHelp,
  rangeHelp,
  SIZE_LABELS,
} from "./size-texts";
import { formatLength } from "../../format";
import type { FurnitureObject } from "@repo/furniture/object";

const FAILED = "Não foi possível restaurar as medidas. Nada foi alterado.";

/**
 * Largura, profundidade e altura de um objeto (SPEC-005, US-003, FR-025 a FR-029, FR-046, FR-070 a FR-073). Cada uma é o
 * campo de medida da SPEC-004, com a faixa do tipo, a origem em texto e a recusa que cita medida, valor e faixa. Aplicar
 * é um passo do histórico, e "Restaurar medidas padrão" é um só passo para as três.
 */
export function SizeFields({
  object,
  announce,
}: {
  object: FurnitureObject;
  announce: (message: string) => void;
}) {
  const store = useEditorStoreApi();
  const [failed, setFailed] = useState(false);
  const values = {
    width: object.widthMm,
    depth: object.depthMm,
    height: object.heightMm,
  };

  async function restore() {
    setFailed(false);
    const result = await applyEdit(
      store,
      { type: "object-restore-size", objectId: object.id },
      restoredLabel(object.name),
    );
    if (!result.ok) setFailed(true);
    else
      announce(
        result.unchanged ? ALREADY_DEFAULT : restoredAnnouncement(object.name),
      );
  }

  return (
    <div className="flex flex-col gap-3">
      {DIMENSIONS.map((dimension, index) => {
        const target = {
          type: "object-size",
          objectId: object.id,
          field: dimension,
        } as const;
        const property: Property & {
          editor: NonNullable<Property["editor"]>;
        } = {
          id: `${object.id}:${dimension}`,
          label: SIZE_LABELS[dimension],
          kind: "input",
          value: formatLength(values[dimension]),
          // A origem é só de onde veio o valor: não é revisão nem verificação (FR-028).
          state: ORIGIN_TEXT[object.sizeOrigin[dimension]],
          isUnreviewed: false,
          editor: {
            key: keyOf(target),
            target,
            valueMm: values[dimension],
            help: rangeHelp(object, dimension),
            historyLabel: resizedLabel(object.name, dimension),
            confirm: null,
            reapplies: object.sizeOrigin[dimension] === "catalog",
          },
        };
        return (
          <MeasureField
            key={dimension}
            property={property}
            where={object.name}
            rank={index}
            announce={announce}
          />
        );
      })}
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {FAILED}
        </p>
      )}
      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            void restore();
          }}
        >
          Restaurar medidas padrão
          <span className="sr-only"> de {object.name}</span>
        </Button>
      </div>
    </div>
  );
}

/**
 * A altura do chão do objeto (SPEC-005, FR-101, FR-103): o campo de medida, de zero até onde o topo chega no limite.
 * Só a elevação muda, e nenhuma outra medida (FR-083).
 */
export function ElevationField({
  object,
  announce,
}: {
  object: FurnitureObject;
  announce: (message: string) => void;
}) {
  const target = { type: "object-elevation", objectId: object.id } as const;
  const property: Property & { editor: NonNullable<Property["editor"]> } = {
    id: `${object.id}:elevation`,
    label: "Altura do chão",
    kind: "input",
    value: formatLength(object.elevationMm),
    state: null,
    isUnreviewed: false,
    editor: {
      key: keyOf(target),
      target,
      valueMm: object.elevationMm,
      help: elevationHelp(object),
      historyLabel: elevatedLabel(object.name),
      confirm: null,
    },
  };
  return (
    <MeasureField
      property={property}
      where={object.name}
      rank={3}
      announce={announce}
    />
  );
}
