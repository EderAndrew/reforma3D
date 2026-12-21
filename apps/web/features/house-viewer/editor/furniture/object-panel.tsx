import type { House } from "@repo/editor/house";

import { useState } from "react";

import { Button } from "@/components/ui/button";

import type { ElementNames } from "../element-names";
import { NameField } from "../name-field";
import { keyOf, type NameTarget } from "../pending-value";

import { ColorField } from "./color-field";
import { renamedLabel } from "./object-labels";

import { FREEDOM_NOTICE, objectFactsOf } from "./object-texts";
import { MoveControls } from "./move-controls";
import { RotateControls } from "./rotate-controls";
import { ElevationField, SizeFields } from "./size-fields";
import { TakeToRoom } from "./take-to-room";

/**
 * O objeto selecionado (SPEC-005, FR-043, FR-044, FR-086, NFR-008): tipo e ambiente em texto, e as medidas só para ler,
 * cada uma com a origem. O título com o nome fica no painel do elemento, que recebe o foco. Os campos de edição chegam
 * com as histórias seguintes.
 */
export function ObjectPanel({
  objectId,
  house,
  names,
  onRemove,
  onDuplicate,
  announce,
}: {
  objectId: string;
  house: House;
  names: ElementNames;
  /** Remove o objeto, sem confirmação: desfazer o devolve (FR-122). */
  onRemove: (objectId: string) => void;
  /** Duplica o objeto e seleciona a cópia, em um só passo (FR-120). */
  onDuplicate: (
    objectId: string,
    report: (message: string | null) => void,
  ) => void;
  /** Diz o que uma alteração aplicada mudou. */
  announce: (message: string) => void;
}) {
  const [refusal, setRefusal] = useState<string | null>(null);
  const object = house.objects.find(({ id }) => id === objectId);
  if (!object) return null;
  const facts = objectFactsOf(object, house, names);
  const nameTarget: NameTarget = { type: "object-name", objectId: object.id };
  return (
    <>
      <dl className="mt-2 flex flex-col gap-1 text-sm">
        <div className="flex gap-1">
          <dt className="text-muted-foreground">Tipo:</dt>
          <dd className="font-medium">{facts.typeText}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="text-muted-foreground">Ambiente:</dt>
          <dd className="font-medium">{facts.roomText}</dd>
        </div>
      </dl>
      <NameField
        key={object.id}
        className="mt-4"
        label="Nome do objeto"
        where={object.name}
        rank={-1}
        announce={announce}
        editor={{
          key: keyOf(nameTarget),
          target: nameTarget,
          value: object.name,
          historyLabel: renamedLabel(object.name),
        }}
      />
      <ColorField
        key={`${object.id}:color`}
        object={object}
        announce={announce}
      />
      <div className="mt-5 border-t border-border pt-4">
        <h4 className="text-sm font-semibold">Medidas</h4>
        <div className="mt-3">
          <SizeFields object={object} announce={announce} />
        </div>
        <div className="mt-3">
          <ElevationField object={object} announce={announce} />
        </div>
      </div>
      <RotateControls key={object.id} object={object} announce={announce} />
      <MoveControls object={object} announce={announce} />
      <TakeToRoom object={object} names={names} announce={announce} />
      <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            onDuplicate(objectId, setRefusal);
          }}
        >
          Duplicar
          <span className="sr-only"> {object.name}</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            onRemove(objectId);
          }}
        >
          Remover
          <span className="sr-only"> {object.name}</span>
        </Button>
      </div>
      {refusal && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {refusal}
        </p>
      )}
      <p className="mt-4 rounded-md bg-muted px-3 py-2 text-sm">
        {FREEDOM_NOTICE}
      </p>
    </>
  );
}
