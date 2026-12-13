"use client";

import { openProject, type OpenedProject } from "@repo/renderer/open-project";
import { useId, useMemo } from "react";

import { SceneSlot, type SceneLoader } from "@/components/scene/scene-slot";

import { formatRoomCount } from "./format";
import { HouseSummary } from "./house-summary";
import { HouseContext, type ReadyHouse } from "./scene/house-context";

/** Textos de contracts/ui-visualization.md (SPEC-003). */
const UNSUPPORTED_BROWSER =
  "Seu navegador ou dispositivo não suporta a visualização 3D. As informações da casa continuam disponíveis.";

const NOT_SHOWN: Record<Exclude<OpenedProject["kind"], "ready">, string> = {
  incomplete:
    "Não é possível mostrar a casa sem todas as medidas das paredes e aberturas.",
  unsupported: "O projeto usa um recurso que a visualização ainda não aceita.",
  draft: "Ele precisa ser concluído e validado antes de aparecer em 3D.",
  invalid: "Não é possível mostrar a casa até que eles sejam corrigidos.",
};

const NOT_SHOWN_TITLE: typeof NOT_SHOWN = {
  incomplete: "Faltam medidas",
  unsupported: "Ainda não conseguimos mostrar esta casa",
  draft: "Este projeto é um rascunho",
  invalid: "Este projeto tem problemas",
};

const loadHouse: SceneLoader = () =>
  import("./scene/house-canvas").then((module) => module.HouseCanvas);

/**
 * Visualização de uma casa: cena à esquerda e informações à direita, ou empilhadas em telas estreitas. Recebe qualquer
 * dado como projeto, e só o que passa na validação é desenhado (FR-011, FR-165).
 */
export function HouseViewer({ project }: { project: unknown }) {
  const opened = useMemo(() => openProject(project), [project]);
  const id = useId();
  const titleId = `${id}-scene`;
  const descriptionId = `${id}-description`;
  const summaryId = `${id}-summary`;
  const house = opened.kind === "ready" ? opened : null;
  const drawable = house?.isEmpty ? null : house;

  return (
    <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section
        aria-labelledby={titleId}
        aria-describedby={drawable ? descriptionId : undefined}
        className="group/scene flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-card lg:sticky lg:top-6 lg:min-h-[36rem]"
      >
        <h2 id={titleId} className="sr-only">
          Casa em 3D
        </h2>
        {drawable ? (
          <>
            <HouseContext value={drawable}>
              <SceneSlot
                loadScene={loadHouse}
                unsupportedMessage={UNSUPPORTED_BROWSER}
              />
            </HouseContext>
            <p
              id={descriptionId}
              className="border-t border-border px-5 py-3 text-sm text-muted-foreground group-has-[[role=alert]]/scene:hidden"
            >
              {descriptionOf(drawable)}
            </p>
          </>
        ) : (
          <NotShown opened={opened} />
        )}
      </section>

      {house && (
        <section
          aria-labelledby={summaryId}
          className="rounded-xl border border-border bg-card p-6 shadow-card"
        >
          <h2 id={summaryId} className="text-base font-semibold">
            Sobre a casa
          </h2>
          <HouseSummary {...house} />
        </section>
      )}
    </div>
  );
}

const descriptionOf = ({ project: { rooms } }: ReadyHouse): string =>
  rooms.length === 0
    ? "Paredes da casa vistas de cima e de lado."
    : `Casa com ${formatRoomCount(rooms.length)}, vista de cima e de lado. Os nomes e as áreas também estão em Sobre a casa.`;

function NotShown({ opened }: { opened: OpenedProject }) {
  const [title, text] =
    opened.kind === "ready"
      ? [
          "Casa sem paredes",
          "Este projeto ainda não tem paredes nem ambientes.",
        ]
      : [NOT_SHOWN_TITLE[opened.kind], NOT_SHOWN[opened.kind]];
  return (
    <div className="flex min-h-[26rem] flex-1 flex-col items-center justify-center gap-2 bg-secondary px-6 text-center">
      <h3 className="font-semibold">{title}</h3>
      <p className="max-w-prose text-pretty text-muted-foreground">{text}</p>
    </div>
  );
}
