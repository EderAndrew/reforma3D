"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Announcer } from "../announcer";

import type { Situation } from "./check-state";
import { summaryOf } from "./spatial-texts";

const DELAY_MS = 1000;

interface Words {
  readonly objectCount: number;
  readonly nameOf: (objectId: string) => string;
}

/**
 * Decide o que dizer (SPEC-006, NFR-014, R-16): 1 s depois da última alteração, e só se as quantidades de conflitos ou
 * de atenções são outras que as já ditas. O primeiro relatório de uma casa é só o ponto de partida. Durante um arraste,
 * uma falha ou uma análise em andamento, nada é dito.
 */
export function createSpatialAnnouncer(say: (message: string) => void) {
  let told: {
    openedCount: number;
    conflict: number;
    attention: number;
  } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(timer);
  };
  return {
    stop,
    update(situation: Situation, openedCount: number, words: Words) {
      stop();
      if (situation.status !== "complete" && situation.status !== "incomplete")
        return;
      const { conflict, attention } = situation.report.counts;
      const next = { openedCount, conflict, attention };
      if (told?.openedCount !== openedCount) {
        told = next;
        return;
      }
      if (told.conflict === conflict && told.attention === attention) return;
      timer = setTimeout(() => {
        told = next;
        say(summaryOf(situation, words.objectCount, words.nameOf).headline);
      }, DELAY_MS);
    },
  };
}

/** Uma região própria, para o anúncio não interromper o da operação. */
export function SpatialAnnouncer({
  situation,
  openedCount,
  objectCount,
  nameOf,
}: Words & { situation: Situation; openedCount: number }) {
  const [message, setMessage] = useState("");
  const [speaker] = useState(() => createSpatialAnnouncer(setMessage));
  const words = useRef<Words>({ objectCount, nameOf });
  useLayoutEffect(() => {
    words.current = { objectCount, nameOf };
  });
  // Só a situação e o relatório reiniciam a espera: um nome ou uma cor não são uma alteração da conferência.
  const report = "report" in situation ? situation.report : null;
  const latest = useRef(situation);
  useLayoutEffect(() => {
    latest.current = situation;
  });
  useEffect(() => {
    speaker.update(latest.current, openedCount, words.current);
  }, [speaker, situation.status, report, openedCount]);
  useEffect(() => speaker.stop, [speaker]);
  return <Announcer message={message} />;
}
