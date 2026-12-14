"use client";

import { openHouse } from "@repo/editor/house";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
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
import { SelectionPanel } from "./selection-panel";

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
      <EditorBar name={opened.ok ? opened.house.project.name : null} />
      {editable ? (
        <EditorStoreProvider house={opened.house}>
          <EditorWorkspace />
        </EditorStoreProvider>
      ) : (
        <HouseViewer project={project} />
      )}
    </>
  );
}

/** Sempre visível. As mudanças ainda não são gravadas, e a barra diz isso (FR-010, FR-011). */
function EditorBar({ name }: { name: string | null }) {
  return (
    <div className="flex flex-col gap-1 border-b border-border pb-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em] text-balance sm:text-4xl">
        Casa de exemplo
      </h1>
      <p className="text-sm text-muted-foreground">
        {name !== null && (
          <span className="font-medium text-foreground">{name}. </span>
        )}
        Este projeto é um exemplo. As mudanças se perdem ao fechar a página.
      </p>
    </div>
  );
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
  const choose = useCallback(
    (next: Selection | null) => {
      if (store.getState().selection === null && next === null) return;
      store.getState().select(next);
      setAnnouncement(announcementOf(next, namesRef.current));
    },
    [store],
  );

  // `Esc` cancela, menos dentro de um campo de texto, onde é do texto.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const target = event.target;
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
    () => ({ scene, openedKey, sceneKey }),
    [scene, openedKey, sceneKey],
  );
  const picking = useMemo(
    () => ({ selection, onSelect: choose, onHiddenChange: setIsHidden }),
    [selection, choose],
  );

  return (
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
              <HouseSummary {...description} />
              <p className="mt-4 text-sm text-muted-foreground">
                Este projeto tem uma só versão. O editor não compara a casa de
                hoje com a mudança que você está testando.
              </p>
            </section>
            <section aria-labelledby={`${id}-measurements`} className={PANEL}>
              <h2 id={`${id}-measurements`} className="text-base font-semibold">
                Medidas
              </h2>
              <MeasurementPanel
                key={description.project.id}
                house={description}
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
      <Announcer message={announcement} />
    </div>
  );
}
