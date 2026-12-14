"use client";

import { TriangleAlert } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";

import { editSummaryOf } from "./edit-summary";
import { allWallsHeightOf } from "./all-walls-height";
import { applyEdit } from "./apply-edit";
import { messageOf } from "./apply-field";
import { useEditorStore, useEditorStoreApi } from "./editor-store-provider";
import { elementNamesOf } from "./element-names";
import { formatMeters } from "../format";
import { refOf } from "./pending-value";

/**
 * "Aplicar esta altura a todas as paredes", abaixo do campo de altura (SPEC-004, FR-105, contracts/ui-editor.md §
 * Altura em todas as paredes). O resumo diz quantas mudam e de quanto para quanto, e pede atenção quando as alturas de
 * hoje diferem. Sem janela de confirmação: um só passo, que desfaz tudo. `Enter` no campo continua valendo só para a
 * parede selecionada.
 */
export function AllWallsHeightAction({
  fieldKey,
  currentMm,
  announce,
}: {
  /** O campo de altura da parede selecionada: o botão acompanha o que está nele. */
  fieldKey: string;
  currentMm: number;
  announce: (message: string) => void;
}) {
  const id = useId();
  const store = useEditorStoreApi();
  const project = useEditorStore((state) => state.house.project);
  const typed = useEditorStore((state) => state.pending[fieldKey]?.text);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const state = allWallsHeightOf(project, typed ?? formatMeters(currentMm));

  async function apply() {
    if (!state.available || isBusy) return;
    setIsBusy(true);
    setProblem(null);
    // As que mudam são as que diferem da pedida: só elas perdem a revisão.
    const changing = project.walls.filter(
      ({ height }) => height.value !== state.heightMm,
    );
    try {
      const result = await applyEdit(
        store,
        { type: "all-walls-height", heightMm: state.heightMm },
        "altura de todas as paredes",
      );
      if (!result.ok) {
        // O motivo detalhado, citando a parede e a abertura, vem com a próxima história (US-004).
        setProblem(
          "rejection" in result && result.rejection.reason === "invalid-project"
            ? "Esta altura não cabe em todas as paredes. Nenhuma mudou."
            : messageOf(result),
        );
        return;
      }
      store.getState().dropPending([fieldKey]);
      if (result.unchanged) return;
      const { house, description } = store.getState();
      announce(
        editSummaryOf({
          effects: result.effects,
          subject: changing.map(({ id: wallId }) =>
            refOf({ type: "wall-size", wallId, field: "height" }),
          ),
          house: description,
          names: elementNamesOf(house.project, house.analysis),
        }).join(" "),
      );
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div className="mt-3">
      {state.available ? (
        <p
          id={`${id}-summary`}
          className={
            state.hasDifferent
              ? "flex items-start gap-1.5 rounded-md bg-muted px-3 py-2 text-sm font-medium"
              : "text-sm text-pretty text-muted-foreground"
          }
        >
          {state.hasDifferent && (
            <TriangleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-warning"
            />
          )}
          {state.summary}
        </p>
      ) : (
        <p
          id={`${id}-summary`}
          className="text-sm text-pretty text-muted-foreground"
        >
          {state.reason}
        </p>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-2 h-auto py-1.5 text-left whitespace-normal"
        disabled={!state.available || isBusy}
        aria-describedby={`${id}-summary`}
        onClick={() => {
          void apply();
        }}
      >
        Aplicar esta altura a todas as paredes
      </Button>
      {problem && (
        <p role="alert" className="mt-1 text-sm text-destructive">
          {problem}
        </p>
      )}
    </div>
  );
}
