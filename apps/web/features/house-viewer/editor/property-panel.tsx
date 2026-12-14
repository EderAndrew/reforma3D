import { Ruler } from "lucide-react";

import { cn } from "@/lib/utils";

import type {
  ElementProperties,
  Property,
  PropertyKind,
} from "./element-properties";

const GROUPS: readonly {
  readonly kind: PropertyKind;
  readonly title: string;
  /** Segue o nome de cada valor, para quem chega a ele sem passar pelo título. */
  readonly suffix: string;
}[] = [
  { kind: "input", title: "Medidas de entrada", suffix: "medida de entrada" },
  { kind: "calculated", title: "Resultado do desenho", suffix: "só leitura" },
];

/**
 * As propriedades do elemento escolhido, só para leitura nesta fase (SPEC-004, FR-040 a FR-044). As medidas de entrada e
 * o que resulta delas ficam em grupos com título, e as de entrada têm ícone, origem e situação. O nome acessível de cada
 * valor também diz qual é o caso: nada depende só da cor (FR-041).
 */
export function PropertyPanel({
  properties: { properties },
}: {
  properties: ElementProperties;
}) {
  return GROUPS.map(({ kind, title, suffix }) => {
    const rows = properties.filter((property) => property.kind === kind);
    if (rows.length === 0) return null;
    return (
      <div key={kind} className="mt-5 border-t border-border pt-4">
        <h4 className="flex items-center gap-2 text-sm font-semibold">
          {kind === "input" && (
            <Ruler aria-hidden="true" className="size-4 shrink-0" />
          )}
          {title}
        </h4>
        <dl className="mt-3 flex flex-col gap-3">
          {rows.map((property) => (
            <Row key={property.id} suffix={suffix} {...property} />
          ))}
        </dl>
      </div>
    );
  });
}

function Row({
  label,
  suffix,
  value,
  state,
  isUnreviewed,
}: Property & { suffix: string }) {
  return (
    <div>
      <dt className="text-sm text-pretty text-muted-foreground">
        {label}
        <span className="sr-only">, {suffix}</span>
      </dt>
      <dd className="font-medium wrap-anywhere tabular-nums">{value}</dd>
      {state !== null && (
        <dd
          className={cn(
            "text-sm",
            isUnreviewed ? "text-warning" : "text-muted-foreground",
          )}
        >
          {state}
        </dd>
      )}
    </div>
  );
}
