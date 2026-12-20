"use client";

import type { House } from "@repo/editor/house";
import type { FurnitureType, FurnitureTypeId } from "@repo/furniture/catalog";
import { MAX_OBJECTS } from "@repo/furniture/limits";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";

import { formatMeters } from "../../format";
import type { Selection } from "../editor-store";
import type { ElementNames } from "../element-names";
import { TOO_MANY_OBJECTS_TEXT } from "../rejection-texts";

import { searchCatalog } from "./catalog-search";
import { FurniturePreview } from "./furniture-preview";
import {
  insertionRoomOf,
  roomOptionsOf,
  type InsertionRoom,
} from "./insertion-room";
import { RoomChoice } from "./room-choice";

/** O aviso do P-19: aparece, sem bloquear nada, no topo do catálogo. */
export const FREEDOM_NOTICE =
  "Você pode posicionar e personalizar os objetos livremente. O sistema ainda não verifica se eles cabem no ambiente, se existem colisões ou se a circulação está livre.";
const ORDER_NOTICE = "As medidas são largura × profundidade × altura.";
const NO_RESULT = "Nenhum objeto encontrado";
const CHOOSE_FIRST = "Escolha o ambiente para poder inserir.";

/** Como a inserção terminou, para o catálogo se manter aberto ou fechar. */
export type InsertReport =
  { readonly ok: true } | { readonly ok: false; readonly message: string };

const measuresOf = (type: FurnitureType): string =>
  `${formatMeters(type.width.defaultMm)} × ${formatMeters(type.depth.defaultMm)} × ${formatMeters(type.height.defaultMm)} m`;

/**
 * O catálogo de objetos (SPEC-005, FR-012, FR-013, FR-040, FR-041, FR-045, FR-053, A-09, contracts/ui-furniture.md §
 * Catálogo). Só carrega ao abrir pela primeira vez (R-15). A inserção em si é da página do editor, que a confirma pelo
 * caminho único das alterações: aqui só se escolhe o tipo e o ambiente e se mostra o motivo de uma recusa.
 */
export function CatalogPanel({
  house,
  names,
  selection,
  viewedRoomId,
  onInsert,
  onClose,
}: {
  house: House;
  names: ElementNames;
  selection: Selection | null;
  viewedRoomId: string | null;
  /** Pede a inserção. `report` diz como terminou: o catálogo só fecha quando a página fecha. */
  onInsert: (
    type: FurnitureTypeId,
    roomId: string,
    report: (result: InsertReport) => void,
  ) => void;
  /** Fecha e devolve o foco ao botão "Adicionar objeto". */
  onClose: () => void;
}) {
  const id = useId();
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [chosenRoomId, setChosenRoomId] = useState<string | null>(null);
  const [isChanging, setIsChanging] = useState(false);
  const [refusal, setRefusal] = useState<{
    type: FurnitureTypeId;
    message: string;
  } | null>(null);

  useEffect(() => {
    search.current?.focus();
  }, []);

  const options = useMemo(
    () => roomOptionsOf(house, names.room),
    [house, names],
  );
  const room: InsertionRoom = insertionRoomOf({
    house,
    options,
    selection,
    viewedRoomId,
    chosenRoomId,
  });
  const groups = searchCatalog(query);
  // Sem resultado, as categorias continuam (EC-01).
  const shown = groups.length > 0 ? groups : searchCatalog("");
  const isFull = house.objects.length >= MAX_OBJECTS;
  const reason = isFull
    ? TOO_MANY_OBJECTS_TEXT
    : room.kind === "choose"
      ? CHOOSE_FIRST
      : null;
  const disabled = room.kind !== "room" || isFull;

  const insert = (type: FurnitureType) => {
    if (room.kind !== "room") return;
    setRefusal(null);
    onInsert(type.id, room.room.roomId, (result) => {
      if (result.ok) return;
      setRefusal({ type: type.id, message: result.message });
      // O foco volta ao botão que pediu: o motivo está ligado a ele.
      document.getElementById(`${id}-insert-${type.id}`)?.focus();
    });
  };

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6 shadow-card"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        // `Esc` fecha o catálogo e não limpa a seleção da cena.
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 id={`${id}-title`} className="text-base font-semibold">
          Catálogo de objetos
        </h2>
        <Button type="button" variant="outline" size="sm" onClick={onClose}>
          Fechar catálogo
        </Button>
      </div>
      <p className="rounded-md bg-muted px-3 py-2 text-sm">{FREEDOM_NOTICE}</p>
      <RoomChoice
        current={room}
        options={options}
        isChanging={isChanging}
        onChange={() => {
          setIsChanging(true);
        }}
        onChoose={(roomId) => {
          setChosenRoomId(roomId);
          setIsChanging(false);
        }}
      />
      {room.kind !== "none" && (
        <>
          <p className="text-sm text-muted-foreground">{ORDER_NOTICE}</p>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-search`} className="text-sm font-medium">
              Buscar objeto
            </label>
            <input
              ref={search}
              id={`${id}-search`}
              type="search"
              value={query}
              autoComplete="off"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
          </div>
          {reason && (
            <p id={`${id}-reason`} className="text-sm">
              {reason}
            </p>
          )}
          {groups.length === 0 && (
            <p role="status" className="text-sm font-medium">
              {NO_RESULT}
            </p>
          )}
          {shown.map((group) => (
            <section
              key={group.category}
              aria-labelledby={`${id}-group-${group.category}`}
              className="flex flex-col gap-2"
            >
              <h3
                id={`${id}-group-${group.category}`}
                className="text-sm font-semibold"
              >
                {group.title}
              </h3>
              <ul className="flex flex-col gap-2">
                {group.types.map((type) => (
                  <li
                    key={type.id}
                    className="flex items-center gap-3 rounded-md border border-border p-2"
                  >
                    <FurniturePreview type={type} />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="text-sm font-medium">{type.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {measuresOf(type)}
                      </span>
                      <Button
                        id={`${id}-insert-${type.id}`}
                        type="button"
                        size="sm"
                        className="self-start"
                        disabled={disabled}
                        aria-describedby={
                          refusal?.type === type.id
                            ? `${id}-refusal`
                            : reason
                              ? `${id}-reason`
                              : undefined
                        }
                        onClick={() => {
                          insert(type);
                        }}
                      >
                        Inserir {type.name}
                      </Button>
                      {refusal?.type === type.id && (
                        <p
                          id={`${id}-refusal`}
                          className="text-sm text-destructive"
                        >
                          {refusal.message}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </section>
  );
}
