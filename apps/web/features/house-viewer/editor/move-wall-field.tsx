"use client";

import { CircleAlert, TriangleAlert } from "lucide-react";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { WallSide } from "@repo/geometry/project";
import { wallMoveOf } from "@repo/geometry/move-wall";

import { applyEdit } from "./apply-edit";
import { messageOf } from "./apply-field";
import { useEditorStore, useEditorStoreApi } from "./editor-store-provider";
import { editSummaryOf } from "./edit-summary";
import { elementNamesOf } from "./element-names";
import { createMovePreview } from "./move-preview";
import {
  CALCULATING_TEXT,
  MOVE_NOTICE,
  PREVIEW_TITLE,
  previewLinesOf,
  sideLabelOf,
} from "./move-texts";
import {
  editRejectionMessage,
  moveRefusalText,
  NOT_A_NUMBER,
  withNothingChanged,
} from "./rejection-texts";
import { rememberFocus } from "./return-focus";

/**
 * "Mover parede" (SPEC-004, FR-061, FR-088, FR-106, FR-108, contracts/ui-editor.md § Campos): o lado em termos da casa,
 * a distância em metros, a seta na cena, a prévia em texto e o aviso fixo. Sem arraste na cena e sem limite por lado
 * (P-28). Uma parede que não pode ser movida mostra o motivo no lugar do campo. `Enter` ou "Aplicar" aplicam, e sair do
 * campo só calcula a prévia.
 */
export function MoveWallField({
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
  const move = useMemo(
    () => wallMoveOf(house.project, wallId),
    [house.project, wallId],
  );
  const [preview] = useState(() =>
    createMovePreview({ getHouse: () => store.getState().house }),
  );
  const shown = useSyncExternalStore(
    preview.subscribe,
    preview.state,
    preview.state,
  );
  const [chosen, setChosen] = useState<WallSide | null>(null);
  const [text, setText] = useState("");
  const [hasFocus, setHasFocus] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const sides = move.available ? move.sides : [];
  const side =
    chosen && sides.some((item) => item.side === chosen)
      ? chosen
      : (sides[0]?.side ?? null);
  const hasText = text.trim() !== "";

  useEffect(() => {
    preview.sync();
    preview.input(side && hasText ? { wallId, side, text } : null);
  }, [preview, house, wallId, side, text, hasText]);
  useEffect(
    () => () => {
      preview.reset();
    },
    [preview],
  );

  // A seta fica na cena enquanto o campo está em uso (FR-088).
  const showsGuide = side !== null && (hasFocus || hasText);
  useEffect(() => {
    if (!showsGuide) return;
    store.getState().setGuide({ wallId, side });
    return () => {
      store.getState().setGuide(null);
    };
  }, [showsGuide, side, wallId, store]);

  const context = { project: house.project, names };
  const previewLines = useMemo((): readonly string[] => {
    if (shown.kind === "ready")
      return previewLinesOf(shown.before, shown.after, names);
    if (shown.kind === "refused")
      return [
        editRejectionMessage(shown.rejection, {
          project: house.project,
          names,
        }),
      ];
    return [];
  }, [shown, names, house.project]);
  const previewText = previewLines.length > 0 ? previewLines.join(" ") : null;

  // Uma vez por resultado, sem tirar o foco (FR-106).
  const lastAnnounced = useRef<string | null>(null);
  useEffect(() => {
    if (shown.kind === "none" || shown.kind === "waiting") {
      lastAnnounced.current = null;
      return;
    }
    if (previewText === null || previewText === lastAnnounced.current) return;
    lastAnnounced.current = previewText;
    announce(`${PREVIEW_TITLE}: ${previewText}`);
  }, [shown, previewText, announce]);

  async function apply() {
    if (isBusy || side === null || !hasText) return;
    const request = { wallId, side, text };
    const proposal = preview.take(request);
    if (!proposal) {
      setProblem(withNothingChanged(NOT_A_NUMBER));
      return;
    }
    const returnFocus = rememberFocus();
    setIsBusy(true);
    setProblem(null);
    try {
      const result = await applyEdit(
        store,
        proposal.edit,
        `mover ${names.wall(wallId).toLowerCase()}`,
        undefined,
        proposal,
      );
      if (!result.ok) {
        setProblem(messageOf(result, store));
        return;
      }
      setText("");
      if (result.unchanged) return;
      const { house: after, description } = store.getState();
      announce(
        editSummaryOf({
          effects: result.effects,
          subject: [],
          house: description,
          names: elementNamesOf(after.project, after.analysis),
        }).join(" "),
      );
    } finally {
      setIsBusy(false);
      returnFocus(input.current);
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void apply();
    } else if (event.key === "Escape" && hasText) {
      event.preventDefault();
      event.stopPropagation();
      setText("");
      setProblem(null);
    }
  };

  const noticeId = `${id}-notice`;
  const previewId = `${id}-preview`;
  const problemId = `${id}-problem`;

  return (
    <div className="mt-5 border-t border-border pt-4">
      <h4 className="text-sm font-semibold">Mover parede</h4>
      {move.available ? (
        <>
          <RadioGroup
            aria-label="Para onde mover a parede"
            value={side ?? undefined}
            onValueChange={(value) => {
              setChosen(value as WallSide);
            }}
            className="mt-3 gap-2"
          >
            {move.sides.map((item) => (
              <div key={item.side} className="flex items-start gap-2">
                <RadioGroupItem
                  value={item.side}
                  id={`${id}-${item.side}`}
                  className="mt-1"
                />
                <Label
                  htmlFor={`${id}-${item.side}`}
                  className="text-sm leading-snug text-pretty"
                >
                  {sideLabelOf(item, names)}
                </Label>
              </div>
            ))}
          </RadioGroup>
          <label
            htmlFor={`${id}-distance`}
            className="mt-3 block text-sm text-pretty text-muted-foreground"
          >
            Distância
          </label>
          <div className="mt-1 flex items-center gap-2">
            <input
              ref={input}
              id={`${id}-distance`}
              aria-label="Distância para mover a parede, em metros"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              value={text}
              aria-invalid={problem ? true : undefined}
              aria-describedby={[
                noticeId,
                previewText || shown.kind === "waiting" ? previewId : null,
                problem ? problemId : null,
              ]
                .filter(Boolean)
                .join(" ")}
              onChange={(event) => {
                setProblem(null);
                setText(event.target.value);
              }}
              onKeyDown={onKeyDown}
              onFocus={() => {
                setHasFocus(true);
              }}
              onBlur={() => {
                setHasFocus(false);
                preview.leave();
              }}
              className="min-h-10 w-28 rounded-md border border-input bg-card px-3 font-medium tabular-nums transition-colors hover:border-primary-text aria-[invalid=true]:border-destructive"
            />
            <span aria-hidden="true" className="text-sm text-muted-foreground">
              m
            </span>
            {hasText && (
              <Button
                type="button"
                size="sm"
                disabled={isBusy}
                onClick={() => {
                  void apply();
                }}
              >
                Aplicar
              </Button>
            )}
          </div>
          {problem && (
            <p
              id={problemId}
              role="alert"
              className="mt-1 flex items-start gap-1.5 text-sm text-destructive"
            >
              <CircleAlert
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              {problem}
            </p>
          )}
          {(shown.kind === "waiting" || previewText) && (
            <div id={previewId} className="mt-2 text-sm text-pretty">
              <p className="font-medium">{PREVIEW_TITLE}</p>
              <p
                className={
                  shown.kind === "refused"
                    ? "text-destructive"
                    : "text-muted-foreground"
                }
              >
                {shown.kind === "waiting"
                  ? CALCULATING_TEXT
                  : previewLines.map((line) => (
                      <span key={line} className="block">
                        {line}
                      </span>
                    ))}
              </p>
            </div>
          )}
        </>
      ) : (
        <p className="mt-2 text-sm text-pretty text-muted-foreground">
          {moveRefusalText(move, context)}
        </p>
      )}
      <p
        id={noticeId}
        className="mt-3 flex items-start gap-1.5 rounded-md bg-muted px-3 py-2 text-sm text-pretty"
      >
        <TriangleAlert
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-warning"
        />
        {MOVE_NOTICE}
      </p>
    </div>
  );
}
