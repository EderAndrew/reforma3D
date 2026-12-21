"use client";

import type { House } from "@repo/editor/house";
import { useEffect, useState } from "react";

import { Problems } from "../project-status";

import { ConfirmDialog } from "./confirm-dialog";
import type { EditorStoreApi } from "./editor-store";
import {
  continueWithoutSaving,
  prepareFromFile,
  prepareReplacement,
  replaceHouse,
  type Refusal,
} from "./replace-house";
import { downloadHouse } from "./storage/house-download";
import type { HouseStorage, SaveQueue } from "./storage/save-queue";
import {
  CONTINUE_NOTE,
  CONTINUE_TITLE,
  EXPORT_TOO_LARGE,
  EXPORTED,
  NOTHING_CHANGED,
  OPENED_EXAMPLE,
  OPENED_FROM_FILE,
  OPENED_UNSAVED,
  OTHER_TAB_REPLACE,
  DAMAGED_REPLACE,
  DOWNLOAD_KEPT,
  REFUSAL_TITLES,
  REPLACE_CURRENT,
  REPLACE_DISABLED_NOTE,
  REPLACE_FROM_FILE,
  REPLACE_NOTE,
  REPLACE_OBJECTS,
  REPLACE_TITLE,
  REPLACE_WRITE_FAILED,
  RESTORE_NOTE,
  RESTORE_TITLE,
} from "./storage/save-texts";

/** O que a pessoa pediu: abrir um arquivo ou voltar ao exemplo original. */
export type ReplaceRequest =
  { readonly kind: "file"; readonly file: File } | { readonly kind: "example" };

type Phase =
  | { readonly step: "preparing" }
  | { readonly step: "refused"; readonly refusal: Refusal }
  | { readonly step: "confirm"; readonly candidate: Candidate }
  | { readonly step: "replacing" }
  | { readonly step: "write-failed"; readonly candidate: Candidate }
  | { readonly step: "continue"; readonly candidate: Candidate };

interface Candidate {
  readonly house: House;
  /** `null` no exemplo original. */
  readonly fileName: string | null;
}

/**
 * Cada etapa tem a sua `key`: sem ela o React reaproveitaria o mesmo `<dialog>`, já fechado pela escolha anterior, e a
 * janela seguinte (por exemplo, a segunda confirmação) nunca abriria.
 *
 * As janelas de importar e de voltar ao exemplo original (SPEC-004, contracts/ui-editor.md § Trocar de casa, FR-142,
 * FR-144, FR-145, FR-147). A sequência é a de `replace-house.ts`: valida e gera a cena antes de perguntar, grava antes
 * de trocar, e só a falha de gravação oferece a segunda confirmação. Em todas as janelas o foco inicial é o botão seguro
 * ("Cancelar" ou "Fechar"), nunca o que troca. O nome do arquivo e os nomes dos projetos aparecem só como texto.
 */
export function ReplaceHouseFlow({
  request,
  store,
  queue,
  storage,
  example,
  announce,
  onDownloadKept,
  onReplaced,
  onClose,
}: {
  request: ReplaceRequest;
  store: EditorStoreApi;
  queue: SaveQueue;
  storage: HouseStorage;
  /** O exemplo original, como a página o recebeu. */
  example: unknown;
  announce: (message: string) => void;
  /** Baixa o dado guardado com problema, que a troca substituiria (M04). `null` quando não há. */
  onDownloadKept: (() => void) | null;
  /** A casa foi trocada e gravada: o dado guardado que não abriu já não existe. */
  onReplaced: () => void;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<Phase>({ step: "preparing" });

  useEffect(() => {
    let cancelled = false;
    const candidate =
      request.kind === "file"
        ? prepareFromFile(request.file)
        : prepareReplacement({ kind: "example", example });
    void candidate.then((result) => {
      if (cancelled) return;
      setPhase(
        result.ok
          ? {
              step: "confirm",
              candidate: { house: result.house, fileName: result.fileName },
            }
          : { step: "refused", refusal: result.refusal },
      );
    });
    return () => {
      cancelled = true;
    };
  }, [request, example]);

  async function replace(candidate: Candidate) {
    setPhase({ step: "replacing" });
    const result = await replaceHouse(candidate.house, {
      store,
      queue,
      storage,
    });
    if (result.ok) {
      announce(candidate.fileName === null ? OPENED_EXAMPLE : OPENED_FROM_FILE);
      onReplaced();
      onClose();
    } else if (result.reason === "damaged") {
      // A barra já mostra a gravação desligada e "Baixar os dados guardados". Nada foi trocado.
      announce(DAMAGED_REPLACE);
      onClose();
    } else if (result.reason === "other-tab") {
      // A fila já mostra o aviso e as ações de "Outra aba". Nada foi trocado.
      announce(OTHER_TAB_REPLACE);
      onClose();
    } else setPhase({ step: "write-failed", candidate });
  }

  function exportCurrent() {
    const result = downloadHouse(store.getState().house, new Date());
    announce(result.ok ? EXPORTED : EXPORT_TOO_LARGE);
  }

  if (phase.step === "refused")
    return (
      <ConfirmDialog
        key="refused"
        title={REFUSAL_TITLES[phase.refusal.kind]}
        safeValue="close"
        actions={[{ value: "close", label: "Fechar" }]}
        onChoose={onClose}
      >
        {phase.refusal.detail !== undefined && (
          <p className="max-w-prose break-words">{phase.refusal.detail}</p>
        )}
        {phase.refusal.issues.length > 0 && (
          <Problems
            issues={phase.refusal.issues}
            truncated={phase.refusal.truncated}
            className="max-w-prose text-left"
          />
        )}
        <p>{NOTHING_CHANGED}</p>
      </ConfirmDialog>
    );

  if (phase.step === "confirm") {
    const { house, fileName } = phase.candidate;
    const currentName = store.getState().house.project.name;
    const currentObjects = store.getState().house.objects.length;
    const replacesKept =
      queue.status() === "disabled" && onDownloadKept !== null;
    return (
      <ConfirmDialog
        key="confirm"
        title={fileName === null ? RESTORE_TITLE : REPLACE_TITLE}
        safeValue="cancel"
        actions={[
          ...(replacesKept
            ? [{ value: "download-kept", label: DOWNLOAD_KEPT, stays: true }]
            : []),
          { value: "export", label: "Exportar antes", stays: true },
          { value: "replace", label: "Substituir", variant: "destructive" },
          { value: "cancel", label: "Cancelar" },
        ]}
        onStay={(value) => {
          if (value === "download-kept") onDownloadKept?.();
          else exportCurrent();
        }}
        onChoose={(value) => {
          if (value === "replace") void replace(phase.candidate);
          else onClose();
        }}
      >
        {fileName === null ? (
          <p>{RESTORE_NOTE(currentName)}</p>
        ) : (
          <>
            <p>{REPLACE_CURRENT(currentName)}</p>
            {/* Uma frase só, num nó de texto só: o leitor de tela a lê de uma vez. O nome do arquivo é texto, e quebra em
                qualquer ponto para um nome longo não estourar a janela (EC-84). */}
            <p className="[overflow-wrap:anywhere]">
              {`${REPLACE_FROM_FILE(house.project.name)}, em ${fileName}.`}
            </p>
            <p>{REPLACE_NOTE}</p>
          </>
        )}
        <p>{REPLACE_OBJECTS(currentObjects)}</p>
        {queue.status() === "disabled" && <p>{REPLACE_DISABLED_NOTE}</p>}
      </ConfirmDialog>
    );
  }

  if (phase.step === "write-failed")
    return (
      <ConfirmDialog
        key="write-failed"
        title={REPLACE_WRITE_FAILED}
        safeValue="cancel"
        actions={[
          { value: "cancel", label: "Cancelar" },
          { value: "retry", label: "Tentar de novo" },
          { value: "continue", label: "Continuar sem salvar" },
        ]}
        onChoose={(value) => {
          if (value === "retry") void replace(phase.candidate);
          else if (value === "continue")
            setPhase({ step: "continue", candidate: phase.candidate });
          else onClose();
        }}
      />
    );

  if (phase.step === "continue")
    return (
      <ConfirmDialog
        key="continue"
        title={CONTINUE_TITLE}
        safeValue="cancel"
        actions={[
          { value: "cancel", label: "Cancelar" },
          {
            value: "continue",
            label: "Continuar sem salvar",
            variant: "destructive",
          },
        ]}
        onChoose={(value) => {
          if (value === "continue") {
            continueWithoutSaving(phase.candidate.house, { store, queue });
            announce(OPENED_UNSAVED);
          }
          onClose();
        }}
      >
        <p>{CONTINUE_NOTE}</p>
      </ConfirmDialog>
    );

  // Preparando ou trocando: nada a perguntar. A janela seguinte abre quando o passo termina.
  return null;
}
