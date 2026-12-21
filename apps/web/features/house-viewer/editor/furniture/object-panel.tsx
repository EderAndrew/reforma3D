import type { House } from "@repo/editor/house";

import { Button } from "@/components/ui/button";

import type { ElementNames } from "../element-names";

import { FREEDOM_NOTICE, objectFactsOf } from "./object-texts";

/**
 * O objeto selecionado (SPEC-005, FR-043, FR-044, FR-086, NFR-008): tipo e ambiente em texto, e as medidas só para ler,
 * cada uma com a origem. O título com o nome fica no painel do elemento, que recebe o foco. Os campos de edição chegam
 * com as histórias seguintes.
 */
export function ObjectPanel({
  objectId,
  house,
  names,
  onRemove,
}: {
  objectId: string;
  house: House;
  names: ElementNames;
  /** Remove o objeto, sem confirmação: desfazer o devolve (FR-122). */
  onRemove: (objectId: string) => void;
}) {
  const object = house.objects.find(({ id }) => id === objectId);
  if (!object) return null;
  const facts = objectFactsOf(object, house, names);
  return (
    <>
      <dl className="mt-2 flex flex-col gap-1 text-sm">
        <div className="flex gap-1">
          <dt className="text-muted-foreground">Tipo:</dt>
          <dd className="font-medium">{facts.typeText}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="text-muted-foreground">Ambiente:</dt>
          <dd className="font-medium">{facts.roomText}</dd>
        </div>
      </dl>
      <div className="mt-5 border-t border-border pt-4">
        <h4 className="text-sm font-semibold">Medidas</h4>
        <dl className="mt-3 flex flex-col gap-3">
          {facts.measures.map(({ id, label, value, origin }) => (
            <div key={id}>
              <dt className="text-sm text-muted-foreground">
                {label}
                <span className="sr-only">, só leitura</span>
              </dt>
              <dd className="font-medium tabular-nums">{value}</dd>
              <dd className="text-sm text-muted-foreground">{origin}</dd>
            </div>
          ))}
          <div>
            <dt className="text-sm text-muted-foreground">
              Altura do chão
              <span className="sr-only">, só leitura</span>
            </dt>
            <dd className="font-medium tabular-nums">{facts.elevation}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">
              Giro<span className="sr-only">, só leitura</span>
            </dt>
            <dd className="font-medium tabular-nums">{facts.rotation}</dd>
          </div>
        </dl>
      </div>
      <div className="mt-5 border-t border-border pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            onRemove(objectId);
          }}
        >
          Remover
          <span className="sr-only"> {object.name}</span>
        </Button>
      </div>
      <p className="mt-4 rounded-md bg-muted px-3 py-2 text-sm">
        {FREEDOM_NOTICE}
      </p>
    </>
  );
}
