"use client";

import { openHouse, type House } from "@repo/editor/house";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { SceneSlot } from "@/components/scene/scene-slot";

import { CameraControls } from "../camera-controls";
import { DisplayControls } from "../display-controls";
import { HouseSummary } from "../house-summary";
import {
  descriptionOf,
  HouseViewer,
  loadHouse,
  PANEL,
  UNSUPPORTED_BROWSER,
} from "../house-viewer";
import { MeasurementPanel } from "../measurement-panel";
import { ModeControls } from "../mode-controls";
import type { CommandCamera } from "../scene/camera-commands";
import { HouseContext } from "../scene/house-context";

import { Announcer } from "./announcer";
import { applyField } from "./apply-field";
import { DimensionField } from "./dimension-field";
import type { Selection } from "./editor-store";
import {
  EditorStoreProvider,
  useEditorStore,
  useEditorStoreApi,
} from "./editor-store-provider";
import { ElementList } from "./element-list";
import { elementListOf } from "./element-list-items";
import { elementNamesOf, type ElementNames } from "./element-names";
import { propertiesOf } from "./element-properties";
import { HistoryControls } from "./history-controls";
import { PendingDialog } from "./pending-dialog";
import { PROJECT_NAME_KEY, ProjectName } from "./project-name";
import {
  inScreenOrder,
  keyOf,
  losing,
  resolveChoice,
  type Choice,
  type PendingAction,
} from "./pending-value";
import { SelectionPanel } from "./selection-panel";
import { nextStepLabel, travelHistory, type Direction } from "./travel-history";
import { useHistoryShortcuts } from "./use-history-shortcuts";

/**
 * A página do editor (SPEC-004, contracts/ui-editor.md § Regiões): barra, cena, painel e lista. Recebe qualquer dado
 * como projeto. Só uma casa válida e com algo para desenhar é editável. Vazia, incompleta ou não apresentável, ela
 * aparece como na SPEC-003, sem edição (EC-52).
 */
export function HouseEditor({ project }: { project: unknown }) {
  const opened = useMemo(() => openHouse(project), [project]);
  const editable =
    opened.ok &&
    (opened.house.project.walls.length > 0 ||
      opened.house.project.rooms.length > 0);
  return (
    <>
      {editable ? (
        <EditorStoreProvider house={opened.house}>
          <EditorWorkspace />
        </EditorStoreProvider>
      ) : (
        <>
          <EditorBar name={opened.ok ? opened.house.project.name : null} />
          <HouseViewer project={project} />
        </>
      )}
    </>
  );
}

/** Sempre visível. As mudanças ainda não são gravadas, e a barra diz isso (FR-010, FR-011). */
function EditorBar({
  name,
  children,
}: {
  /** O nome em texto, quando não há campo para mudá-lo. */
  name: string | null;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 border-b border-border pb-4">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <h1 className="text-3xl font-semibold tracking-[-0.04em] text-balance sm:text-4xl">
          Casa de exemplo
        </h1>
        {children}
      </div>
      <p className="text-sm text-muted-foreground">
        {name !== null && (
          <span className="font-medium text-foreground wrap-anywhere">
            {name}.{" "}
          </span>
        )}
        Este projeto é um exemplo. As mudanças se perdem ao fechar a página.
      </p>
    </div>
  );
}

/** As cotas vêm depois dos campos do elemento, na ordem da tela. */
const DIMENSION_RANK = 1000;

/** Os campos que a tela teria com esta seleção: a escolha mantém o valor de quem continua nela. */
function fieldKeysOf(
  selection: Selection | null,
  house: House,
  names: ElementNames,
): ReadonlySet<string> {
  // O nome do projeto está na barra, com qualquer seleção.
  if (selection === null)
    return new Set([
      PROJECT_NAME_KEY,
      ...house.project.dimensions.map(({ id }) =>
        keyOf({ type: "dimension-value", dimensionId: id }),
      ),
    ]);
  const properties = propertiesOf(
    selection,
    house.project,
    house.analysis,
    names,
  );
  return new Set([
    PROJECT_NAME_KEY,
    ...(properties?.name ? [properties.name.key] : []),
    ...(properties?.properties.flatMap(({ editor }) =>
      editor ? [editor.key] : [],
    ) ?? []),
  ]);
}

const announcementOf = (selection: Selection | null, names: ElementNames) =>
  selection ? `${names.of(selection)}, selecionado` : "Seleção limpa";

function EditorWorkspace() {
  const id = useId();
  const store = useEditorStoreApi();
  const house = useEditorStore((state) => state.house);
  const description = useEditorStore((state) => state.description);
  const viewpoints = useEditorStore((state) => state.viewpoints);
  const view = useEditorStore((state) => state.view);
  const selection = useEditorStore((state) => state.selection);
  const scene = useEditorStore((state) => state.scene);
  const openedKey = useEditorStore((state) => state.openedCount);
  const sceneKey = useEditorStore((state) => state.sceneVersion);
  const dispatchView = useEditorStore((state) => state.dispatchView);
  const guide = useEditorStore((state) => state.guide);
  const appearance = useEditorStore((state) => state.house.appearance);
  const preview = useEditorStore((state) => state.paintPreview);

  const names = useMemo(
    () => elementNamesOf(house.project, house.analysis),
    [house],
  );
  const sections = useMemo(
    () => elementListOf(house.project, house.analysis, names),
    [house, names],
  );

  const [hasScene, setHasScene] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [isHidden, setIsHidden] = useState(false);
  const camera = useRef<CommandCamera>(null);

  // Uma só entrada para escolher, da cena, da lista e do teclado. Identidade estável: a cena a guarda durante o gesto.
  const namesRef = useRef(names);
  useLayoutEffect(() => {
    namesRef.current = names;
  }, [names]);
  // Um aviso igual ao anterior não seria lido de novo: um espaço no fim o torna outro texto.
  const announce = useCallback((message: string) => {
    setAnnouncement((previous) =>
      previous === message ? `${message}\u00a0` : message,
    );
  }, []);

  // Uma ação que perderia o valor digitado pergunta antes (FR-059). Passar a outro campo que continua na tela não.
  const [asking, setAsking] = useState<{
    action: PendingAction;
    proceed: () => void;
  } | null>(null);
  const guarded = useCallback(
    (
      action: PendingAction,
      remains: (key: string) => boolean,
      proceed: () => void,
    ) => {
      if (losing(store.getState().pending, remains).length === 0) proceed();
      else setAsking({ action, proceed });
    },
    [store],
  );
  const choose = useCallback(
    (next: Selection | null) => {
      if (store.getState().selection === null && next === null) return;
      const keys = fieldKeysOf(next, store.getState().house, namesRef.current);
      guarded(
        next ? "select" : "clear-selection",
        (key) => keys.has(key),
        () => {
          store.getState().select(next);
          announce(announcementOf(next, namesRef.current));
        },
      );
    },
    [store, guarded, announce],
  );
  // Desfazer e refazer perdem o que está digitado: antes, a pessoa escolhe o que fazer com o valor (EC-44).
  const travel = useCallback(
    (direction: Direction) => {
      if (nextStepLabel(store.getState().history, direction) === null) return;
      guarded(
        direction,
        () => false,
        () => {
          void travelHistory(store, direction).then((result) => {
            if (result.ok)
              announce(
                `${direction === "undo" ? "Desfeito" : "Refeito"}: ${result.label}`,
              );
            else if (result.reason === "scene-failed")
              announce("Não foi possível desenhar a casa. Nada foi alterado.");
            else if (result.reason === "outdated")
              announce("A casa mudou enquanto isso. Tente de novo.");
          });
        },
      );
    },
    [store, guarded, announce],
  );
  useHistoryShortcuts(travel);

  async function onChoose(choice: Choice) {
    const ask = asking;
    if (!ask) return;
    setAsking(null);
    const values = inScreenOrder(store.getState().pending);
    const result = await resolveChoice(choice, values, ask.action, (value) =>
      applyField(store, value, announce),
    );
    if (choice === "discard")
      store.getState().dropPending(values.map(({ key }) => key));
    if (result.proceed) ask.proceed();
    else if (result.refused !== null)
      // O motivo está no campo: o foco vai para ele.
      document
        .querySelector<HTMLInputElement>(
          `[data-field="${CSS.escape(result.refused)}"]`,
        )
        ?.focus();
  }

  // `Esc` cancela, menos dentro de um campo de texto, onde é do texto.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const target = event.target;
      // Na janela de escolha, `Esc` é dela.
      if (target instanceof Element && target.closest("dialog")) return;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
      )
        return;
      choose(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [choose]);

  const edited = useMemo(
    () => ({ scene, openedKey, sceneKey, appearance, preview }),
    [scene, openedKey, sceneKey, appearance, preview],
  );
  const picking = useMemo(
    () => ({
      selection,
      onSelect: choose,
      onHiddenChange: setIsHidden,
      guide,
    }),
    [selection, choose, guide],
  );

  return (
    <>
      <EditorBar name={null}>
        <ProjectName announce={announce} />
        <HistoryControls onTravel={travel} />
      </EditorBar>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section
          aria-labelledby={`${id}-scene`}
          aria-describedby={hasScene ? `${id}-description` : undefined}
          className="group/scene flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-card lg:sticky lg:top-6 lg:min-h-[36rem]"
        >
          <h2 id={`${id}-scene`} className="sr-only">
            Casa em 3D
          </h2>
          <HouseContext
            value={{
              house: description,
              viewpoints,
              view,
              camera,
              edited,
              picking,
              onSceneChange: setHasScene,
            }}
          >
            <SceneSlot
              loadScene={loadHouse}
              unsupportedMessage={UNSUPPORTED_BROWSER}
            />
          </HouseContext>
          <p
            id={`${id}-description`}
            className="border-t border-border px-5 py-3 text-sm text-muted-foreground group-has-[[role=alert]]/scene:hidden"
          >
            {descriptionOf(description, view)}
          </p>
        </section>
        <div className="flex min-w-0 flex-col gap-6">
          {/* Primeiro, para o resultado de um clique na cena estar à vista (FR-011). */}
          {selection && (
            <SelectionPanel
              selection={selection}
              names={names}
              properties={propertiesOf(
                selection,
                house.project,
                house.analysis,
                names,
              )}
              sections={sections}
              isHidden={isHidden}
              viewedRoomId={view.mode === "interior" ? view.roomId : null}
              onSelect={choose}
              announce={announce}
            />
          )}
          <section aria-labelledby={`${id}-controls`} className={PANEL}>
            <h2 id={`${id}-controls`} className="text-base font-semibold">
              Controles de visualização
            </h2>
            <ModeControls
              rooms={description.project.rooms}
              viewpoints={viewpoints}
              view={view}
              disabled={!hasScene}
              onAction={dispatchView}
            />
            <CameraControls
              mode={view.mode}
              disabled={!hasScene}
              onCommand={(command) => camera.current?.(command)}
            />
            <DisplayControls
              view={view}
              disabled={!hasScene}
              onAction={dispatchView}
            />
          </section>
          {!selection && (
            <>
              <section aria-labelledby={`${id}-summary`} className={PANEL}>
                <h2 id={`${id}-summary`} className="text-base font-semibold">
                  Sobre a casa
                </h2>
                <HouseSummary {...description} appearance={house.appearance} />
                <p className="mt-4 text-sm text-muted-foreground">
                  Este projeto tem uma só versão. O editor não compara a casa de
                  hoje com a mudança que você está testando.
                </p>
              </section>
              <section aria-labelledby={`${id}-measurements`} className={PANEL}>
                <h2
                  id={`${id}-measurements`}
                  className="text-base font-semibold"
                >
                  Medidas
                </h2>
                <MeasurementPanel
                  key={description.project.id}
                  house={description}
                  renderField={(detail, index) => (
                    <DimensionField
                      detail={detail}
                      rank={DIMENSION_RANK + index}
                      announce={announce}
                    />
                  )}
                />
              </section>
            </>
          )}
          <ElementList
            sections={sections}
            selection={selection}
            onSelect={choose}
          />
        </div>
        {asking && (
          <PendingDialog
            values={inScreenOrder(store.getState().pending)}
            onChoose={(choice) => {
              void onChoose(choice);
            }}
          />
        )}
        <Announcer message={announcement} />
      </div>
    </>
  );
}
