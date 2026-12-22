"use client";

import type { House } from "@repo/editor/house";
import { readHouse, writeHouse } from "@repo/editor/house-file";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";

import { loadHouse } from "../house-viewer";

import { downloadText } from "./storage/download-text";
import { HouseEditor } from "./house-editor";
import { houseFileName } from "./storage/house-file-name";
import {
  houseStorage,
  readStoredHouse,
  removeStoredHouse,
} from "./storage/house-storage";
import { createSaveQueue } from "./storage/save-queue";
import type { SavingSession } from "./storage/save-session";
import {
  DAMAGED_TITLE,
  DOWNLOAD_KEPT,
  ERASE_FAILED,
} from "./storage/save-texts";

type Opening =
  | { readonly phase: "loading" }
  | {
      readonly phase: "damaged";
      readonly text: string;
    }
  | {
      readonly phase: "open";
      readonly house: House | null;
      readonly session: SavingSession;
    };

/** `null` quando a casa não pode virar texto: a fila a trata como falha. */
const textOfHouse = (house: House): string | null => {
  const result = writeHouse(house);
  return result.ok ? result.text : null;
};

const queueFor = (
  status: "unchanged" | "saved" | "disabled",
  revision: number | null,
) =>
  createSaveQueue({
    storage: houseStorage,
    textOf: textOfHouse,
    status,
    revision,
  });

/**
 * A abertura da página (SPEC-004, data-model.md § Abertura da página, FR-132 a FR-136, EC-48). Lê o que o navegador
 * guardou, em paralelo ao código 3D, e abre uma de quatro coisas: o exemplo (nada guardado), a casa gravada, a escolha
 * diante de um dado com problema, ou o exemplo sem gravação (armazenamento indisponível). O dado lido nunca é apagado
 * nem trocado sem a pessoa escolher, e nunca é aproveitado em parte.
 */
export function OpenSavedHouse({ example }: { example: unknown }) {
  const [opening, setOpening] = useState<Opening>({ phase: "loading" });

  useEffect(() => {
    let isCurrent = true;
    // O código da cena carrega enquanto a leitura acontece, e não depois dela.
    void loadHouse().catch(() => undefined);
    void readStoredHouse().then((stored) => {
      if (!isCurrent) return;
      if (stored.kind === "unavailable")
        setOpening({
          phase: "open",
          house: null,
          session: { queue: null, example, keptText: null },
        });
      else if (stored.kind === "none")
        setOpening({
          phase: "open",
          house: null,
          session: {
            queue: queueFor("unchanged", null),
            example,
            keptText: null,
          },
        });
      else if (stored.kind === "damaged")
        setOpening({ phase: "damaged", text: stored.text });
      else {
        const read = readHouse(stored.text);
        setOpening(
          read.ok
            ? {
                phase: "open",
                house: read.house,
                session: {
                  queue: queueFor("saved", stored.revision),
                  example,
                  keptText: null,
                },
              }
            : { phase: "damaged", text: stored.text },
        );
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [example]);

  if (opening.phase === "loading")
    return (
      <>
        <PageTitle />
        <p
          role="status"
          className="px-4 py-10 text-sm text-muted-foreground sm:px-6"
        >
          Abrindo a casa…
        </p>
      </>
    );
  if (opening.phase === "damaged")
    return (
      <>
        <PageTitle />
        <DamagedStorage
          text={opening.text}
          onContinue={() => {
            setOpening({
              phase: "open",
              house: null,
              session: {
                queue: queueFor("disabled", null),
                example,
                keptText: opening.text,
              },
            });
          }}
          onErased={() => {
            setOpening({
              phase: "open",
              house: null,
              session: {
                queue: queueFor("unchanged", null),
                example,
                keptText: null,
              },
            });
          }}
        />
      </>
    );
  return (
    <HouseEditor
      project={opening.house?.project ?? example}
      initial={opening.house}
      session={opening.session}
    />
  );
}

/** O título da página, o mesmo da barra do editor: sempre visível, também antes de haver uma casa aberta. */
function PageTitle() {
  return (
    <div className="border-b border-border bg-card px-4 py-3 sm:px-6">
      <h1 className="text-lg font-semibold tracking-[-0.02em] text-balance">
        Casa de exemplo
      </h1>
    </div>
  );
}

/** Dado guardado com problema: nenhuma casa abre, e as três escolhas são da pessoa (EC-48, FR-136). */
function DamagedStorage({
  text,
  onContinue,
  onErased,
}: {
  text: string;
  onContinue: () => void;
  onErased: () => void;
}) {
  const first = useRef<HTMLButtonElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    first.current?.focus();
  }, []);

  return (
    <section
      aria-labelledby="damaged-title"
      className="m-4 flex max-w-xl flex-col gap-4 rounded-xl border border-border bg-card p-6 shadow-card sm:m-6"
    >
      <h2 id="damaged-title" className="text-lg font-semibold text-balance">
        {DAMAGED_TITLE}
      </h2>
      <p className="text-sm text-pretty text-muted-foreground">
        Os dados continuam guardados. Você pode baixá-los antes de decidir.
      </p>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {ERASE_FAILED}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          ref={first}
          type="button"
          variant="outline"
          onClick={() => {
            downloadText(houseFileName(new Date()), text);
          }}
        >
          {DOWNLOAD_KEPT}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            void removeStoredHouse().then((done) => {
              if (done) onErased();
              else setFailed(true);
            });
          }}
        >
          Apagar e começar
        </Button>
        <Button type="button" variant="outline" onClick={onContinue}>
          Continuar com a gravação desligada
        </Button>
      </div>
    </section>
  );
}
