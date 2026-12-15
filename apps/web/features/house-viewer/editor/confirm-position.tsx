"use client";

import { CircleAlert } from "lucide-react";
import { useId, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";

import { applyEdit } from "./apply-edit";
import { messageOf } from "./apply-field";
import { confirmSummaryOf } from "./edit-summary";
import { useEditorStore, useEditorStoreApi } from "./editor-store-provider";
import { elementNamesOf } from "./element-names";
import {
  confirmItemsOf,
  initiallyMarked,
  type PositionItem,
  positionListOf,
} from "./position-list";
import {
  confirmLabelOf,
  NO_POSITIONS_TEXT,
  positionLinesOf,
  positionTitleOf,
} from "./position-texts";
import { STALE_LIST_TEXT } from "./rejection-texts";

/**
 * "Revisar posição" (SPEC-004, FR-078, FR-079, FR-086, FR-087, contracts/ui-editor.md § Revisar). Lista as posições
 * pendentes ligadas à parede, com uma caixa por item e "Marcar todos", e confirma só as marcadas, em uma só ação. As
 * pontas compartilhadas começam desmarcadas. A lista é uma foto do projeto no momento em que foi aberta: se algum valor
 * mudar depois, a confirmação é recusada inteira e a lista é refeita (D-13, EC-66).
 */
export function ConfirmPosition({
  wallId,
  announce,
}: {
  wallId: string;
  announce: (message: string) => void;
}) {
  const id = useId();
  const store = useEditorStoreApi();
  const house = useEditorStore((state) => state.house);
  const names = useMemo(
    () => elementNamesOf(house.project, house.analysis),
    [house],
  );
  const [items, setItems] = useState<readonly PositionItem[] | null>(null);
  const [marked, setMarked] = useState<ReadonlySet<string>>(new Set());
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const open = () => {
    const made = positionListOf(store.getState().house, wallId);
    setItems(made);
    setMarked(initiallyMarked(made));
    setProblem(null);
  };
  const close = () => {
    setItems(null);
    setProblem(null);
  };
  const toggle = (key: string, isOn: boolean) => {
    setMarked((current) => {
      const next = new Set(current);
      if (isOn) next.add(key);
      else next.delete(key);
      return next;
    });
  };

  async function confirm() {
    if (!items || isBusy) return;
    const chosen = confirmItemsOf(items, marked);
    if (chosen.length === 0) return;
    setIsBusy(true);
    setProblem(null);
    try {
      const result = await applyEdit(
        store,
        { type: "confirm", items: chosen },
        "revisão de posição",
      );
      if (!result.ok) {
        if ("rejection" in result && result.rejection.reason === "stale-list") {
          // Tudo recusado: a lista é refeita com o que vale hoje.
          open();
          setProblem(`${STALE_LIST_TEXT} Nada foi alterado.`);
        } else setProblem(messageOf(result, store));
        return;
      }
      announce(confirmSummaryOf(chosen.length));
      close();
    } finally {
      setIsBusy(false);
    }
  }

  const count = items ? confirmItemsOf(items, marked).length : 0;
  const allMarked =
    items !== null && items.length > 0 && count === items.length;

  return (
    <div className="mt-5 border-t border-border pt-4">
      <h4 className="text-sm font-semibold">Revisar posição</h4>
      {items === null ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={open}
        >
          Revisar posição
        </Button>
      ) : (
        <div className="mt-3">
          {problem && (
            <p
              role="alert"
              className="mb-3 flex items-start gap-1.5 text-sm text-destructive"
            >
              <CircleAlert
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              {problem}
            </p>
          )}
          {items.length === 0 ? (
            <p className="text-sm text-pretty text-muted-foreground">
              {NO_POSITIONS_TEXT}
            </p>
          ) : (
            <>
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={allMarked}
                  onChange={(event) => {
                    setMarked(
                      event.target.checked
                        ? new Set(items.map(({ key }) => key))
                        : new Set(),
                    );
                  }}
                  className="size-4 accent-primary"
                />
                Marcar todos
              </label>
              <ul className="mt-3 flex flex-col gap-3">
                {items.map((item, index) => (
                  <li
                    key={item.key}
                    className="rounded-md border border-border px-3 py-2"
                  >
                    <label
                      htmlFor={`${id}-${String(index)}`}
                      className="flex items-start gap-2 text-sm font-medium"
                    >
                      <input
                        id={`${id}-${String(index)}`}
                        type="checkbox"
                        checked={marked.has(item.key)}
                        aria-describedby={`${id}-${String(index)}-text`}
                        onChange={(event) => {
                          toggle(item.key, event.target.checked);
                        }}
                        className="mt-0.5 size-4 shrink-0 accent-primary"
                      />
                      {positionTitleOf(item, names)}
                    </label>
                    <div
                      id={`${id}-${String(index)}-text`}
                      className="mt-1 flex flex-col gap-0.5 pl-6 text-sm text-pretty text-muted-foreground"
                    >
                      {positionLinesOf(item, names).map((line) => (
                        <p key={line}>{line}</p>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {items.length > 0 && (
              <Button
                type="button"
                size="sm"
                disabled={isBusy || count === 0}
                onClick={() => {
                  void confirm();
                }}
              >
                {confirmLabelOf(count)}
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={close}>
              Fechar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
