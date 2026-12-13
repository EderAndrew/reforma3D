import {
  ChevronRight,
  CircleCheck,
  CircleDashed,
  CircleHelp,
  TriangleAlert,
} from "lucide-react";
import { useMemo } from "react";

import { cn } from "@/lib/utils";

import {
  noticesOf,
  type DimensionDetail,
  type NoticeKind,
} from "./measurement-notices";
import type { ReadyHouse } from "./scene/house-context";

const ICONS = {
  confirmed: { Icon: CircleCheck, color: "text-success" },
  unconfirmed: { Icon: CircleHelp, color: "text-warning" },
  inconsistent: { Icon: TriangleAlert, color: "text-warning" },
  empty: { Icon: CircleDashed, color: "text-muted-foreground" },
} as const satisfies Record<NoticeKind, unknown>;

const list = new Intl.ListFormat("pt-BR", { type: "conjunction" });

/**
 * Quanto se pode confiar nas medidas (US-008): o resumo fica sempre à vista, com ícone e texto, e o detalhe de cada
 * cota abre sob demanda (P-08). Nada é marcado na cena.
 */
export function MeasurementPanel({ house }: { house: ReadyHouse }) {
  const { notices, details } = useMemo(() => noticesOf(house), [house]);
  return (
    <>
      <ul className="mt-4 flex flex-col gap-4">
        {notices.map(({ kind, title, text }) => {
          const { Icon, color } = ICONS[kind];
          return (
            <li key={kind} className="flex gap-3">
              <Icon
                aria-hidden="true"
                className={cn("mt-0.5 size-5 shrink-0", color)}
              />
              <div className="min-w-0">
                <p className="font-semibold">{title}</p>
                <p className="mt-1 text-sm text-pretty text-muted-foreground">
                  {text}
                </p>
              </div>
            </li>
          );
        })}
      </ul>

      {details.length > 0 && (
        <details className="group mt-5 border-t border-border pt-3">
          <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 rounded-md text-sm font-medium text-primary-text hover:underline [&::-webkit-details-marker]:hidden">
            <ChevronRight
              aria-hidden="true"
              className="size-4 shrink-0 transition-transform group-open:rotate-90"
            />
            {details.length === 1
              ? "Ver 1 medida para conferir"
              : `Ver ${String(details.length)} medidas para conferir`}
          </summary>
          <ul className="mt-2 flex flex-col divide-y divide-border">
            {details.map((detail) => (
              <Detail key={detail.id} {...detail} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function Detail({
  place,
  declared,
  drawn,
  difference,
  isUnconfirmed,
  conflictsWith,
}: DimensionDetail) {
  return (
    <li className="py-3 text-sm last:pb-0">
      <p className="font-semibold wrap-anywhere">{place}</p>
      <dl className="mt-1 flex flex-col gap-1">
        <Value label="Medida informada" value={declared} />
        <Value label="Medida no desenho" value={drawn} />
        {difference !== null && <Value label="Diferença" value={difference} />}
      </dl>
      {conflictsWith.length > 0 && (
        <p className="mt-2 text-pretty">
          O mesmo trecho também foi informado com {list.format(conflictsWith)}.
        </p>
      )}
      {isUnconfirmed && (
        <p className="mt-2 text-pretty">
          A medida informada ainda não foi confirmada.
        </p>
      )}
    </li>
  );
}

function Value({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}
