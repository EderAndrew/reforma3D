import {
  ChevronRight,
  CircleCheck,
  CircleDashed,
  CircleHelp,
  TriangleAlert,
} from "lucide-react";
import { useMemo, type ReactNode } from "react";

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
 * cota abre sob demanda (P-08). Nada é marcado na cena. No editor, `renderField` traz o campo do valor informado, e a
 * lista passa a ter todas as cotas, e não só as que pedem atenção (FR-102).
 */
export function MeasurementPanel({
  house,
  renderField,
}: {
  house: ReadyHouse;
  /** O campo que muda o valor informado de uma cota. Sem ele, a lista é só para leitura. */
  renderField?: (detail: DimensionDetail, index: number) => ReactNode;
}) {
  const { notices, details, dimensions } = useMemo(
    () => noticesOf(house),
    [house],
  );
  const shown = renderField ? dimensions : details;
  return (
    <>
      <ul className="mt-4 flex flex-col gap-4">
        {notices.map(({ kind, title, text, lines }) => {
          const { Icon, color } = ICONS[kind];
          return (
            <li key={kind} className="flex gap-3">
              <Icon
                aria-hidden="true"
                className={cn("mt-0.5 size-5 shrink-0", color)}
              />
              <div className="min-w-0">
                <p className="font-semibold">{title}</p>
                {(lines.length > 0 ? lines : [text]).map((line, index) => (
                  <p
                    key={index}
                    className="mt-1 text-sm text-pretty wrap-anywhere text-muted-foreground"
                  >
                    {line}
                  </p>
                ))}
              </div>
            </li>
          );
        })}
      </ul>

      {shown.length > 0 && (
        <details className="group mt-5 border-t border-border pt-3">
          <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 rounded-md text-sm font-medium text-primary-text hover:underline [&::-webkit-details-marker]:hidden">
            <ChevronRight
              aria-hidden="true"
              className="size-4 shrink-0 transition-transform group-open:rotate-90"
            />
            {renderField
              ? shown.length === 1
                ? "Ver 1 medida informada"
                : `Ver ${String(shown.length)} medidas informadas`
              : shown.length === 1
                ? "Ver 1 medida para conferir"
                : `Ver ${String(shown.length)} medidas para conferir`}
          </summary>
          <ul className="mt-2 flex flex-col divide-y divide-border">
            {shown.map((detail, index) => (
              <Detail
                key={detail.id}
                {...detail}
                field={renderField?.(detail, index)}
              />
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
  field,
}: DimensionDetail & { field?: ReactNode }) {
  return (
    <li className="py-3 text-sm last:pb-0">
      <p className="font-semibold wrap-anywhere">{place}</p>
      {field && <div className="mt-2">{field}</div>}
      <dl className="mt-2 flex flex-col gap-1">
        {field ? null : <Value label="Medida informada" value={declared} />}
        <Value label="Medida no desenho" value={drawn} />
        {difference !== null && <Value label="Diferença" value={difference} />}
      </dl>
      {conflictsWith.length > 0 && (
        <p className="mt-2 text-pretty">
          O mesmo trecho também foi informado com {list.format(conflictsWith)}.
        </p>
      )}
      {isUnconfirmed && !field && (
        <p className="mt-2 text-pretty">
          A medida informada ainda não foi revisada.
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
