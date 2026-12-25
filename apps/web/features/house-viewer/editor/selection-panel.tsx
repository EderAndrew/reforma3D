"use client";

import { useId } from "react";

import { Button } from "@/components/ui/button";

import { PANEL } from "../house-viewer";

import type { Selection } from "./editor-store";
import { isInRoom, type ListSection } from "./element-list-items";
import type { ElementNames } from "./element-names";
import type { ElementProperties } from "./element-properties";
import { ColorPicker } from "./color-picker";
import { colorSectionsOf } from "./color-sections";
import { useEditorStore } from "./editor-store-provider";
import { ConfirmPosition } from "./confirm-position";
import { MoveWallField } from "./move-wall-field";
import { DELETE_CONTEXT } from "./furniture/delete-key";
import { ObjectPanel } from "./furniture/object-panel";
import { ElementFindings } from "./spatial/element-findings";
import { PropertyPanel } from "./property-panel";

const NOTE = "mt-3 rounded-md bg-muted px-3 py-2 text-sm";

const BUTTON = "h-auto justify-start py-2 text-left whitespace-normal";

/**
 * O elemento escolhido (SPEC-004, FR-040 a FR-044, FR-060). Mostra as medidas, com campos nas que podem ser mudadas, e
 * permite limpar a escolha e passar do lado para a parede inteira, e de volta.
 */
export function SelectionPanel({
  selection,
  names,
  properties,
  sections,
  isHidden,
  viewedRoomId,
  onSelect,
  onRemoveObject,
  onDuplicateObject,
  announce,
}: {
  selection: Selection;
  names: ElementNames;
  /** As medidas do elemento. `null` quando o elemento não está mais na casa. */
  properties: ElementProperties | null;
  sections: readonly ListSection[];
  /** A parede do elemento está oculta nesta visão. */
  isHidden: boolean;
  /** O ambiente da visão interna. `null` nos outros modos. */
  viewedRoomId: string | null;
  onSelect: (selection: Selection | null) => void;
  /** Remove o objeto escolhido (SPEC-005, FR-122). */
  onRemoveObject: (objectId: string) => void;
  /** Duplica o objeto escolhido e seleciona a cópia (SPEC-005, FR-120). */
  onDuplicateObject: (
    objectId: string,
    report: (message: string | null) => void,
  ) => void;
  /** Diz o que uma alteração aplicada mudou. */
  announce: (message: string) => void;
}) {
  const id = useId();
  const house = useEditorStore((state) => state.house);
  const colors = colorSectionsOf(selection, house, names);
  const wallId =
    selection.kind === "wall" || selection.kind === "face"
      ? selection.wallId
      : null;
  // Um lado aparece na lista uma vez por ambiente para onde olha.
  const faces = sections
    .flatMap(({ items }) => items)
    .flatMap(({ selection: item }) =>
      item.kind === "face" && item.wallId === wallId ? [item] : [],
    );

  return (
    <section
      aria-labelledby={`${id}-title`}
      className={PANEL}
      {...{ [DELETE_CONTEXT]: "" }}
    >
      <h2 id={`${id}-title`} className="text-base font-semibold">
        Elemento selecionado
      </h2>
      <h3
        tabIndex={-1}
        data-selection-title=""
        className="mt-3 text-lg font-semibold text-balance outline-offset-4"
      >
        {names.of(selection)}
      </h3>
      {properties && (
        <p className="mt-1 text-sm text-muted-foreground">{properties.kind}</p>
      )}
      {isHidden && (
        <p className={NOTE}>
          {selection.kind === "opening"
            ? "A parede desta abertura está oculta nesta visão."
            : "Esta parede está oculta nesta visão."}{" "}
          A marca no chão mostra onde ela fica. Para mostrá-la, desligue
          “Ocultar paredes da frente”.
        </p>
      )}
      {viewedRoomId !== null &&
        selection.kind !== "object" &&
        !isInRoom(sections, viewedRoomId, selection) && (
          <p className={NOTE}>
            Este elemento é de outro ambiente e pode não estar à vista.
          </p>
        )}
      {properties && (
        <PropertyPanel
          properties={properties}
          where={names.of(selection)}
          announce={announce}
        />
      )}
      {selection.kind === "object" && (
        <ObjectPanel
          key={selection.objectId}
          objectId={selection.objectId}
          house={house}
          names={names}
          onRemove={onRemoveObject}
          onDuplicate={onDuplicateObject}
          announce={announce}
        />
      )}
      {selection.kind !== "room" && (
        <ElementFindings
          key={`findings:${selection.kind === "object" ? selection.objectId : selection.kind === "opening" ? selection.openingId : selection.wallId}`}
          selection={selection}
          names={names}
          onSelectObject={(objectId) => {
            onSelect({ kind: "object", objectId });
          }}
        />
      )}
      {selection.kind === "wall" && (
        <MoveWallField
          key={`move:${selection.wallId}`}
          wallId={selection.wallId}
          announce={announce}
        />
      )}
      {selection.kind === "wall" && (
        <ConfirmPosition
          key={`review:${selection.wallId}`}
          wallId={selection.wallId}
          announce={announce}
        />
      )}
      {colors.map((section) => (
        <ColorPicker
          key={`${names.of(selection)}:${section.kind}`}
          section={section}
          announce={announce}
        />
      ))}
      <div className="mt-4 flex flex-col gap-2">
        {selection.kind === "face" && (
          <Button
            variant="outline"
            type="button"
            className={BUTTON}
            onClick={() => {
              onSelect({ kind: "wall", wallId: selection.wallId });
            }}
          >
            Selecionar a parede inteira
          </Button>
        )}
        {selection.kind === "wall" &&
          faces.map((face) => {
            const text = names.side(face.wallId, face.side, face.roomId);
            return (
              <Button
                variant="outline"
                key={text}
                type="button"
                className={BUTTON}
                onClick={() => {
                  onSelect(face);
                }}
              >
                Selecionar {text}
              </Button>
            );
          })}
        <Button
          variant="outline"
          type="button"
          className={BUTTON}
          onClick={() => {
            onSelect(null);
          }}
        >
          Limpar seleção
        </Button>
      </div>
    </section>
  );
}
