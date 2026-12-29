"use client";

import { useEffect, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";

import type { SaveQueue, SaveStatus } from "./storage/save-queue";
import {
  ANNOUNCED,
  DOWNLOAD_KEPT,
  SAVE_TEXTS,
  TOO_LARGE_CAUSE,
  UNAVAILABLE_TEXT,
} from "./storage/save-texts";

/**
 * A situação da gravação na barra, em texto (SPEC-004, contracts/ui-editor.md § Gravação, FR-132 a FR-136). Só falha,
 * conflito e gravação desligada são anunciados. As ações são as de cada situação: nenhuma troca a casa sozinha.
 */
export function SaveStatusView({
  queue,
  announce,
  onOpenOther,
  onDownloadKept,
  onEraseAndStart,
  onExport,
}: {
  /** `null`: o navegador não deixou usar o armazenamento. */
  queue: SaveQueue | null;
  announce: (message: string) => void;
  onOpenOther: () => void;
  onDownloadKept: (() => void) | null;
  onEraseAndStart: () => void;
  /** "Exportar", a saída oferecida quando a gravação falhou, tem conflito ou está desligada (FR-135, EC-65). */
  onExport: () => void;
}) {
  if (queue === null)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {UNAVAILABLE_TEXT}
      </p>
    );
  return (
    <Situation
      queue={queue}
      announce={announce}
      onOpenOther={onOpenOther}
      onDownloadKept={onDownloadKept}
      onEraseAndStart={onEraseAndStart}
      onExport={onExport}
    />
  );
}

function Situation({
  queue,
  announce,
  onOpenOther,
  onDownloadKept,
  onEraseAndStart,
  onExport,
}: {
  queue: SaveQueue;
  announce: (message: string) => void;
  onOpenOther: () => void;
  onDownloadKept: (() => void) | null;
  onEraseAndStart: () => void;
  onExport: () => void;
}) {
  const status = useSyncExternalStore<SaveStatus>(
    queue.subscribe,
    queue.status,
    () => "unchanged",
  );
  const tooLarge = useSyncExternalStore(
    queue.subscribe,
    queue.tooLarge,
    () => false,
  );
  const cause = status === "failed" && tooLarge ? TOO_LARGE_CAUSE : null;
  useEffect(() => {
    if (ANNOUNCED.has(status))
      announce(
        cause === null ? SAVE_TEXTS[status] : `${SAVE_TEXTS[status]}. ${cause}`,
      );
  }, [status, cause, announce]);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <p className="text-sm text-muted-foreground" data-save-status={status}>
        {SAVE_TEXTS[status]}
      </p>
      {cause !== null && (
        <p className="text-sm text-pretty text-muted-foreground">{cause}</p>
      )}
      {status === "failed" && (
        <Button type="button" size="sm" variant="outline" onClick={queue.retry}>
          Tentar de novo
        </Button>
      )}
      {status === "other-tab" && (
        <>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onOpenOther}
          >
            Abrir a outra
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={queue.keepThis}
          >
            Manter esta
          </Button>
        </>
      )}
      {status === "disabled" && (
        <>
          {onDownloadKept && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onDownloadKept}
            >
              {DOWNLOAD_KEPT}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onEraseAndStart}
          >
            Apagar e começar
          </Button>
        </>
      )}
      {(status === "failed" ||
        status === "other-tab" ||
        status === "disabled") && (
        <Button type="button" size="sm" variant="outline" onClick={onExport}>
          Exportar
        </Button>
      )}
    </div>
  );
}
