import type { Appearance } from "@repo/editor/appearance";

import type { ReadyHouse } from "./scene/house-context";

import { formatArea, formatRoomCount } from "./format";
import { floorColorsOf, floorColorsWith } from "./scene/palette";

/**
 * O que a cena mostra, em texto: nome, ambientes e áreas úteis (FR-161). É a alternativa para quem não vê a cena. A
 * área útil nunca é chamada de total ou construída (C-8).
 */
export function HouseSummary({
  project,
  analysis,
  appearance,
}: ReadyHouse & {
  /** Só no editor: o piso escolhido tem a mesma cor aqui e na cena (FR-092). */
  appearance?: Appearance;
}) {
  const colors = floorColorsWith(
    floorColorsOf(project),
    appearance?.floors ?? [],
  );
  const areas = new Map(
    analysis.rooms.map((room) => [
      room.id,
      room.available ? room.usableAreaMm2 : null,
    ]),
  );
  // Uma área que depende de medida não confirmada nunca aparece como revisada (US-008).
  const unconfirmed = new Set(
    analysis.rooms.flatMap((room) =>
      room.available && !room.isConfirmed ? [room.id] : [],
    ),
  );
  const { totalUsableArea } = analysis;

  return (
    <>
      <p className="mt-1 text-pretty wrap-anywhere text-muted-foreground">
        {project.name}
      </p>

      <dl className="mt-5 flex flex-col gap-2 border-t border-border pt-5">
        <div className="flex items-baseline justify-between gap-4">
          <dt>Situação</dt>
          {/* Só um projeto aprovado na validação chega aqui (FR-161). As medidas têm a própria região. */}
          <dd className="font-semibold">Projeto válido</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt>Área útil</dt>
          <dd className="font-semibold tabular-nums">
            {formatArea(
              totalUsableArea.complete ? totalUsableArea.usableAreaMm2 : null,
            )}
          </dd>
        </div>
      </dl>
      {unconfirmed.size > 0 && (
        <p className="mt-1 text-sm text-pretty text-muted-foreground">
          Calculada com medidas ainda não revisadas.
        </p>
      )}

      <h3 className="mt-5 border-t border-border pt-5 font-semibold">
        {formatRoomCount(project.rooms.length)}
      </h3>
      {project.rooms.length > 0 && (
        <ul className="mt-3 flex flex-col gap-3">
          {project.rooms.map(({ id, name }) => (
            <li key={id} className="flex items-baseline gap-3">
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                className="size-4 shrink-0 self-center"
              >
                <rect
                  x="0.5"
                  y="0.5"
                  width="15"
                  height="15"
                  rx="3"
                  fill={colors.get(id)}
                  stroke="var(--input)"
                />
              </svg>
              <span className="min-w-0 flex-1 wrap-anywhere">
                {name}
                {unconfirmed.has(id) && (
                  <span className="block text-sm text-muted-foreground">
                    Área não revisada
                  </span>
                )}
              </span>
              <span className="text-muted-foreground tabular-nums">
                {formatArea(areas.get(id) ?? null)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
