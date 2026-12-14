import { Ruler } from "lucide-react";

import { cn } from "@/lib/utils";

import { AllWallsHeightAction } from "./all-walls-height-action";
import type {
  ElementProperties,
  Property,
  PropertyKind,
} from "./element-properties";
import { MeasureField } from "./measure-field";
import { NameField } from "./name-field";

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
 * As propriedades do elemento escolhido (SPEC-004, FR-040 a FR-044). As medidas de entrada e o que resulta delas ficam
 * em grupos com título, e as de entrada têm ícone, origem e situação. As de entrada que podem ser mudadas são campos, e
 * o resultado do desenho é texto, nunca um campo desabilitado. O nome acessível de cada valor também diz qual é o
 * caso: nada depende só da cor (FR-041).
 */
export function PropertyPanel({
  properties: { properties, name },
  where,
  announce,
}: {
  properties: ElementProperties;
  /** O elemento escolhido, para o aviso de valor não aplicado. */
  where: string;
  announce: (message: string) => void;
}) {
  const groups = GROUPS.map(({ kind, title, suffix }) => {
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
        <div className="mt-3 flex flex-col gap-3">
          {rows.map((property) => {
            const { editor } = property;
            if (!editor)
              return (
                <dl key={property.id}>
                  <Row suffix={suffix} {...property} />
                </dl>
              );
            const isWallHeight =
              editor.target.type === "wall-size" &&
              editor.target.field === "height";
            return (
              <MeasureField
                key={property.id}
                property={{ ...property, editor }}
                where={where}
                rank={properties.indexOf(property)}
                announce={announce}
              >
                {isWallHeight && (
                  <AllWallsHeightAction
                    fieldKey={editor.key}
                    currentMm={editor.valueMm}
                    announce={announce}
                  />
                )}
              </MeasureField>
            );
          })}
        </div>
      </div>
    );
  });
  return (
    <>
      {name && (
        <NameField
          editor={name}
          label="Nome do ambiente"
          where={where}
          rank={-1}
          announce={announce}
          className="mt-5 border-t border-border pt-4"
        />
      )}
      {groups}
    </>
  );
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
