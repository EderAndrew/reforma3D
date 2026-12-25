"use client";

import { useId, useRef, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { Situation } from "./check-state";
import { LIST_TEXTS } from "./finding-texts";
import { CHECK_TITLE, RETRY, summaryOf } from "./spatial-texts";

/**
 * O resumo da conferência do espaço, sempre à vista, fora do painel que rola (SPEC-006, R-12, FR-131). Os atributos
 * `data-` dizem a situação e as quantidades, para os testes esperarem o fim da análise sem tempo fixo.
 */
export function SpatialSummary({
  situation,
  runs,
  objectCount,
  nameOf,
  onRetry,
  onShowList,
  className,
  children,
}: {
  situation: Situation;
  runs: number;
  objectCount: number;
  nameOf: (objectId: string) => string;
  onRetry: () => void;
  /** Leva o foco ao título da lista. Ausente enquanto não há lista. */
  onShowList?: (() => void) | undefined;
  className?: string;
  /** O que vem no fim da seção. */
  children?: ReactNode;
}) {
  const id = useId();
  const title = useRef<HTMLHeadingElement>(null);
  const { headline, details } = summaryOf(situation, objectCount, nameOf);
  const counts = "report" in situation ? situation.report.counts : null;
  return (
    <section
      aria-labelledby={id}
      data-spatial-status={situation.status}
      data-runs={runs}
      data-conflicts={counts?.conflict}
      data-attentions={counts?.attention}
      data-infos={counts?.info}
      className={cn("flex flex-col gap-1", className)}
    >
      <h2 ref={title} id={id} tabIndex={-1} className="text-base font-semibold">
        {CHECK_TITLE}
      </h2>
      <p className="text-sm text-pretty wrap-anywhere">{headline}</p>
      {details.map((detail) => (
        <p
          key={detail}
          className="text-sm text-pretty wrap-anywhere text-muted-foreground"
        >
          {detail}
        </p>
      ))}
      {onShowList && (
        <Button
          type="button"
          variant="outline"
          className="mt-2 self-start"
          onClick={onShowList}
        >
          {LIST_TEXTS.show}
        </Button>
      )}
      {situation.status === "unavailable" && objectCount > 0 && (
        <Button
          type="button"
          variant="outline"
          className="mt-2 self-start"
          onClick={() => {
            // O botão sai da tela ao tentar de novo: o foco vai para o título.
            title.current?.focus();
            onRetry();
          }}
        >
          {RETRY}
        </Button>
      )}
      {children}
    </section>
  );
}
