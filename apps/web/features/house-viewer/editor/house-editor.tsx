"use client";

import { openHouse, type House } from "@repo/editor/house";
import { readHouse } from "@repo/editor/house-file";
import { Plus } from "lucide-react";
import type { FurnitureTypeId } from "@repo/furniture/catalog";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ComponentType,
  type ReactNode,
} from "react";

import { SceneSlot } from "@/components/scene/scene-slot";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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
import { ConfirmDialog } from "./confirm-dialog";
import { DimensionField } from "./dimension-field";
import { downloadText } from "./storage/download-text";
import type { Selection } from "./editor-store";
import {
  EditorStoreProvider,
  useEditorStore,
  useEditorStoreApi,
} from "./editor-store-provider";
import { ElementList } from "./element-list";
import { elementListOf, objectSectionsOf } from "./element-list-items";
import { elementNamesOf, type ElementNames } from "./element-names";
import { propertiesOf } from "./element-properties";
import { FileMenu } from "./file-menu";
import type { CatalogPanel, InsertReport } from "./furniture/catalog-panel";
import { DELETE_CONTEXT, useDeleteKey } from "./furniture/delete-key";
import { insertObject } from "./furniture/insert-object";
import { dropObject } from "./furniture/move-object";
import { duplicateObject } from "./furniture/duplicate-object";
import { removeObject } from "./furniture/remove-object";
import { ReplaceHouseFlow, type ReplaceRequest } from "./replace-house-dialog";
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
import { SaveStatusView } from "./save-status";
import { SelectionPanel } from "./selection-panel";
import { FindingList } from "./spatial/finding-list";
import { NotChecked } from "./spatial/not-checked";
import {
  SpatialCheckProvider,
  SpatialCheckSummary,
} from "./spatial/spatial-check";
import { downloadHouse } from "./storage/house-download";
import { houseFileName } from "./storage/house-file-name";
import {
  houseStorage,
  readStoredHouse,
  removeStoredHouse,
} from "./storage/house-storage";
import type { SavingSession } from "./storage/save-session";
import {
  DOWNLOAD_KEPT,
  ERASE_FAILED,
  ERASE_QUESTION,
  EXPORT_TOO_LARGE,
  EXPORTED,
  OTHER_TAB_FAILED,
} from "./storage/save-texts";
import { nextStepLabel, travelHistory, type Direction } from "./travel-history";
import { useHistoryShortcuts } from "./use-history-shortcuts";

/**
 * A página do editor (SPEC-004, contracts/ui-editor.md § Regiões): barra, cena, painel e lista. Recebe qualquer dado
 * como projeto. Só uma casa válida e com algo para desenhar é editável. Vazia, incompleta ou não apresentável, ela
 * aparece como na SPEC-003, sem edição (EC-52).
 */
export function HouseEditor({
  project,
  initial = null,
  session,
}: {
  project: unknown;
  /** Uma casa já conferida, como a lida do navegador: evita conferir de novo. */
  initial?: House | null;
  /** Sem sessão, a casa não é gravada nem tem o menu "Arquivo". */
  session?: SavingSession;
}) {
  const opened = useMemo(
    () =>
      initial ? { ok: true as const, house: initial } : openHouse(project),
    [project, initial],
  );
  const editable =
    opened.ok &&
    (opened.house.project.walls.length > 0 ||
      opened.house.project.rooms.length > 0);
  return (
    <>
      {editable ? (
        <EditorStoreProvider house={opened.house}>
          <EditorWorkspace session={session} />
        </EditorStoreProvider>
      ) : (
        <>
          <EditorBar name={opened.ok ? opened.house.project.name : null} />
          <div className="px-4 pb-6 sm:px-6">
            <HouseViewer project={project} />
          </div>
        </>
      )}
    </>
  );
}

/** Sempre visível, com a situação da gravação quando há uma (FR-010, FR-011, FR-132). */
function EditorBar({
  name,
  children,
  status,
}: {
  /** O nome em texto, quando não há campo para mudá-lo. */
  name: string | null;
  children?: ReactNode;
  /** A situação da gravação e as ações dela. */
  status?: ReactNode;
}) {
  return (
    // A faixa de título da captura 18.14.13: o nome e a situação à esquerda, as ações à direita.
    <div className="flex shrink-0 flex-col gap-3 border-b border-border bg-card px-4 py-3 sm:px-6 xl:flex-row xl:items-end xl:justify-between xl:gap-6">
      <div className="flex min-w-0 flex-col gap-0.5">
        <h1 className="text-lg font-semibold tracking-[-0.02em] text-balance">
          Casa de exemplo
        </h1>
        {name !== null && (
          <p className="text-sm font-medium wrap-anywhere">{name}</p>
        )}
        {status}
      </div>
      {children && (
        <div className="flex flex-wrap items-end gap-x-3 gap-y-3">
          {children}
        </div>
      )}
    </div>
  );
}

/** O catálogo e as prévias só carregam na primeira vez que a pessoa o abre (SPEC-005, R-15). */
type CatalogComponent = ComponentType<ComponentProps<typeof CatalogPanel>>;
const loadCatalogPanel = async (): Promise<CatalogComponent> =>
  (await import("./furniture/catalog-panel")).CatalogPanel;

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
  // Um objeto escolhido mostra as medidas e o giro dele (SPEC-005, FR-070, FR-091).
  const objectKeys =
    selection.kind === "object"
      ? [
          ...(["width", "depth", "height"] as const).map((field) =>
            keyOf({ type: "object-size", objectId: selection.objectId, field }),
          ),
          keyOf({ type: "object-elevation", objectId: selection.objectId }),
          keyOf({ type: "object-rotation", objectId: selection.objectId }),
        ]
      : [];
  return new Set([
    PROJECT_NAME_KEY,
    ...objectKeys,
    ...(properties?.name ? [properties.name.key] : []),
    ...(properties?.properties.flatMap(({ editor }) =>
      editor ? [editor.key] : [],
    ) ?? []),
  ]);
}

const announcementOf = (selection: Selection | null, names: ElementNames) =>
  selection ? `${names.of(selection)}, selecionado` : "Seleção limpa";

function EditorWorkspace({ session }: { session: SavingSession | undefined }) {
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
  const objects = useEditorStore((state) => state.house.objects);

  const names = useMemo(
    () => elementNamesOf(house.project, house.analysis, house.objects),
    [house],
  );
  const sections = useMemo(
    () => [
      ...elementListOf(house.project, house.analysis, names),
      ...objectSectionsOf(house, names),
    ],
    [house, names],
  );

  const [hasScene, setHasScene] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [isHidden, setIsHidden] = useState(false);
  const camera = useRef<CommandCamera>(null);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  // Um arraste de objeto em andamento: o Delete não remove nada enquanto ele dura (SPEC-005, P-18).
  const [isDragging, setIsDragging] = useState(false);
  // O código do catálogo chega na primeira abertura: o botão avisa que está abrindo e o catálogo aparece quando ele chega.
  const [Catalog, setCatalog] = useState<CatalogComponent | null>(null);
  const [isOpening, setIsOpening] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  // Depois de inserir, o foco vai para o título do painel do objeto (FR-052). O contador pede; o efeito foca já com o
  // painel na tela.
  const [titleRequests, setTitleRequests] = useState(0);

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
  // Inserir um objeto (SPEC-005, FR-050 a FR-054, A-09): o resultado volta ao catálogo, que só fecha se a inserção valeu.
  const insert = useCallback(
    (
      type: FurnitureTypeId,
      roomId: string,
      report: (result: InsertReport) => void,
    ) => {
      guarded(
        "select",
        (key) => key === PROJECT_NAME_KEY,
        () => {
          void insertObject(store, type, roomId, namesRef.current).then(
            (result) => {
              if (!result.ok) {
                report(result);
                announce(result.message);
                return;
              }
              setTitleRequests((count) => count + 1);
              setIsCatalogOpen(false);
              report({ ok: true });
              announce(result.announcement);
            },
          );
        },
      );
    },
    [store, guarded, announce],
  );
  const closeCatalog = useCallback(() => {
    setIsCatalogOpen(false);
    addButton.current?.focus();
  }, []);
  useEffect(() => {
    if (titleRequests > 0)
      document.querySelector<HTMLElement>("[data-selection-title]")?.focus();
  }, [titleRequests]);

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

  // Remover um objeto (SPEC-005, FR-122): sem confirmação, porque desfazer devolve. Um valor digitado que se perderia
  // pergunta antes, como em qualquer troca de seleção.
  const remove = useCallback(
    (objectId: string) => {
      guarded(
        "select",
        (key) => key === PROJECT_NAME_KEY,
        () => {
          void removeObject(store, objectId).then((result) => {
            announce(result.ok ? result.announcement : result.message);
            if (!result.ok) return;
            // O painel saiu da tela e levou o foco: ele volta para um lugar que existe.
            requestAnimationFrame(() => {
              if (
                document.activeElement === null ||
                document.activeElement === document.body
              )
                addButton.current?.focus();
            });
          });
        },
      );
    },
    [store, guarded, announce],
  );
  // Duplicar (SPEC-005, FR-120): a cópia fica selecionada e o foco vai para o título do painel dela, como ao
  // inserir. O motivo de uma recusa volta para o painel, que o mostra junto do botão (EC-08, EC-53).
  const duplicate = useCallback(
    (objectId: string, report: (message: string | null) => void) => {
      guarded(
        "select",
        (key) => key === PROJECT_NAME_KEY,
        () => {
          void duplicateObject(store, objectId, names).then((result) => {
            announce(result.ok ? result.announcement : result.message);
            report(result.ok ? null : result.message);
            if (result.ok) setTitleRequests((count) => count + 1);
          });
        },
      );
    },
    [store, guarded, announce, names],
  );
  const selectedObjectId =
    selection?.kind === "object" ? selection.objectId : null;
  useDeleteKey(
    {
      hasSelectedObject: selectedObjectId !== null,
      isCatalogOpen,
      isDragging,
    },
    useCallback(() => {
      if (selectedObjectId !== null) remove(selectedObjectId);
    }, [selectedObjectId, remove]),
  );

  // Gravação (FR-130 a FR-138). Toda alteração confirmada, inclusive desfazer e refazer, segue para a fila. Abrir outra
  // casa troca o número de abertura e não é uma alteração: quem a abre recomeça a fila.
  const queue = session?.queue ?? null;
  const [keptText, setKeptText] = useState(session?.keptText ?? null);
  const [confirming, setConfirming] = useState(false);
  const [replacing, setReplacing] = useState<ReplaceRequest | null>(null);
  useEffect(() => {
    if (!queue) return;
    return store.subscribe((state, previous) => {
      if (
        state.house !== previous.house &&
        state.openedCount === previous.openedCount
      )
        queue.change(state.house);
    });
  }, [store, queue]);

  // A gravação desligou no meio da edição, por um registro danificado (H08): o dado guardado fica disponível para
  // baixar antes de apagá-lo ou substituí-lo (M04).
  useEffect(() => {
    if (!queue) return;
    let isCurrent = true;
    const stop = queue.subscribe(() => {
      if (queue.status() !== "disabled") return;
      void readStoredHouse().then((stored) => {
        if (isCurrent && stored.kind === "damaged")
          setKeptText((kept) => kept ?? stored.text);
      });
    });
    return () => {
      isCurrent = false;
      stop();
    };
  }, [queue]);

  const downloadKept =
    keptText === null
      ? null
      : () => {
          downloadText(houseFileName(new Date()), keptText);
        };

  async function eraseSaved() {
    if (!queue || !session) return;
    const before = queue.status();
    const revision = queue.revision();
    // Para o que esperava e ignora o que está em andamento: nada renasce depois de apagar (EC-73).
    queue.restart({ status: "unchanged", revision: null });
    const done = await removeStoredHouse();
    const example = openHouse(session.example);
    if (done && example.ok) {
      store.getState().openHouse(example.house);
      setKeptText(null);
      announce("Dados salvos apagados. O exemplo original foi aberto.");
      return;
    }
    // Nada mudou: a fila volta ao ponto em que estava, e o que ainda não estava gravado volta a esperar.
    if (before === "disabled") queue.disable();
    else {
      queue.restart({
        status: before === "unchanged" ? "unchanged" : "saved",
        revision,
      });
      if (before !== "unchanged" && before !== "saved")
        queue.change(store.getState().house);
    }
    announce(
      done ? "Não foi possível abrir o exemplo original." : ERASE_FAILED,
    );
  }

  async function openOther() {
    if (!queue) return;
    const stored = await readStoredHouse();
    const read = stored.kind === "found" ? readHouse(stored.text) : null;
    if (stored.kind !== "found" || !read?.ok) {
      announce(OTHER_TAB_FAILED);
      return;
    }
    store.getState().openHouse(read.house);
    queue.restart({ status: "saved", revision: stored.revision });
    announce("Projeto da outra aba aberto.");
  }

  const askToErase = () => {
    guarded(
      "erase",
      () => false,
      () => {
        setConfirming(true);
      },
    );
  };

  // Exportar, abrir um arquivo e voltar ao exemplo perderiam o valor digitado e ainda não aplicado: perguntam antes
  // (FR-059). O arquivo traz só o último estado confirmado (EC-64), e sai mesmo com a gravação falha (EC-65).
  const askToExport = () => {
    guarded(
      "export",
      () => false,
      () => {
        const result = downloadHouse(store.getState().house, new Date());
        announce(result.ok ? EXPORTED : EXPORT_TOO_LARGE);
      },
    );
  };
  const askToReplace = (action: "import" | "restore", next: ReplaceRequest) => {
    guarded(
      action,
      () => false,
      () => {
        setReplacing(next);
      },
    );
  };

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
    () => ({ scene, openedKey, sceneKey, appearance, preview, objects }),
    [scene, openedKey, sceneKey, appearance, preview, objects],
  );
  const moveObject = useCallback(
    async (objectId: string, to: { xMm: number; yMm: number }) => {
      const result = await dropObject(store, objectId, to);
      announce(result.ok ? result.announcement : result.message);
      return result.ok && result.announcement !== "";
    },
    [store, announce],
  );
  const picking = useMemo(
    () => ({
      selection,
      onSelect: choose,
      onHiddenChange: setIsHidden,
      guide,
      onMoveObject: moveObject,
      onDragChange: setIsDragging,
    }),
    [selection, choose, guide, moveObject],
  );

  return (
    <>
      <EditorBar
        name={null}
        status={
          session && (
            <SaveStatusView
              queue={queue}
              announce={announce}
              onOpenOther={() => {
                guarded(
                  "import",
                  () => false,
                  () => void openOther(),
                );
              }}
              onDownloadKept={downloadKept}
              onEraseAndStart={askToErase}
              onExport={askToExport}
            />
          )
        }
      >
        <ProjectName announce={announce} />
        <HistoryControls onTravel={travel} />
        {queue && (
          <FileMenu
            onExport={askToExport}
            onOpenFile={(file) => {
              askToReplace("import", { kind: "file", file });
            }}
            onRestore={() => {
              askToReplace("restore", { kind: "example" });
            }}
            onErase={askToErase}
          />
        )}
        <Button
          ref={addButton}
          type="button"
          aria-expanded={isCatalogOpen}
          aria-busy={isOpening}
          aria-controls={isCatalogOpen ? `${id}-catalog` : undefined}
          onClick={() => {
            if (isCatalogOpen) setIsCatalogOpen(false);
            else if (Catalog) setIsCatalogOpen(true);
            else {
              setIsOpening(true);
              void loadCatalogPanel().then(
                (loaded) => {
                  setCatalog(() => loaded);
                  setIsCatalogOpen(true);
                  setIsOpening(false);
                },
                () => {
                  setIsOpening(false);
                  announce("Não foi possível abrir o catálogo. Tente de novo.");
                },
              );
            }
          }}
        >
          <Plus aria-hidden="true" />
          Adicionar objeto
        </Button>
      </EditorBar>
      {/*
        Três colunas da altura da janela (`wide`), como na captura 18.14.13: os controles de visualização à esquerda, a
        cena no meio e, à direita, o resumo da conferência do espaço, fixo, sobre o painel do que está escolhido, cada
        painel com a própria rolagem. Sem largura ou altura
        para isso, a partir de 1024 px, duas colunas: a página rola com a cena e os controles, e o painel a acompanha,
        para a cena continuar à vista. Em telas estreitas, a ordem do código: a cena primeiro, depois os controles e o
        painel (NFR-004 da SPEC-003). Os painéis que rolam são posicionados, para o texto só de leitores de tela, que é
        absoluto, não esticar a página.
      */}
      <SpatialCheckProvider
        isEditing={isDragging}
        movingId={
          isDragging && selection?.kind === "object" ? selection.objectId : null
        }
        names={names}
      >
        <div className="flex flex-col gap-6 p-4 sm:p-6 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start wide:min-h-0 wide:flex-1 wide:grid-cols-[16rem_minmax(0,1fr)_24rem] wide:grid-rows-[auto_minmax(0,1fr)] wide:items-stretch wide:gap-0 wide:p-0">
          <div className="flex min-w-0 flex-col gap-6 wide:contents">
            <section
              aria-labelledby={`${id}-scene`}
              aria-describedby={hasScene ? `${id}-description` : undefined}
              {...{ [DELETE_CONTEXT]: "" }}
              className="group/scene relative flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-card wide:col-start-2 wide:row-span-2 wide:row-start-1 wide:min-h-0 wide:rounded-none wide:border-0 wide:shadow-none"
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
                className="border-t border-border px-5 py-3 text-sm text-muted-foreground group-has-[[role=alert]]/scene:hidden wide:bg-card"
              >
                {descriptionOf(description, view)}
              </p>
            </section>
            {/* Logo abaixo da cena; em três colunas, no topo da coluna da direita, fora da rolagem (R-12). */}
            <SpatialCheckSummary
              className={cn(
                PANEL,
                "wide:col-start-3 wide:row-start-1 wide:rounded-none wide:border-0 wide:border-b wide:border-l wide:p-5 wide:shadow-none",
              )}
            />
            <section
              aria-labelledby={`${id}-controls`}
              className={cn(
                PANEL,
                "wide:relative wide:col-start-1 wide:row-span-2 wide:row-start-1 wide:overflow-y-auto wide:rounded-none wide:border-0 wide:border-r wide:p-5 wide:shadow-none",
              )}
            >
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
          </div>
          <div className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto wide:relative wide:top-0 wide:col-start-3 wide:row-start-2 wide:max-h-none wide:min-h-0 wide:gap-0 wide:border-l wide:border-border wide:bg-card wide:*:rounded-none wide:*:border-0 wide:*:border-b wide:*:shadow-none">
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
                onRemoveObject={remove}
                onDuplicateObject={duplicate}
                announce={announce}
              />
            )}
            <FindingList
              names={names}
              onSelectObject={(objectId) => {
                choose({ kind: "object", objectId });
              }}
            />
            <NotChecked />
            {!selection && (
              <>
                <section aria-labelledby={`${id}-summary`} className={PANEL}>
                  <h2 id={`${id}-summary`} className="text-base font-semibold">
                    Sobre a casa
                  </h2>
                  <HouseSummary
                    {...description}
                    appearance={house.appearance}
                  />
                  <p className="mt-4 text-sm text-muted-foreground">
                    Este projeto tem uma só versão. O editor não compara a casa
                    de hoje com a mudança que você está testando.
                  </p>
                </section>
                <section
                  aria-labelledby={`${id}-measurements`}
                  className={PANEL}
                >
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
            {isCatalogOpen && Catalog && (
              <div
                id={`${id}-catalog`}
                className="wide:*:rounded-none wide:*:border-0 wide:*:shadow-none"
              >
                <Catalog
                  house={house}
                  names={names}
                  selection={selection}
                  viewedRoomId={view.mode === "interior" ? view.roomId : null}
                  onInsert={insert}
                  onClose={closeCatalog}
                />
              </div>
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
          {queue && session && replacing && (
            <ReplaceHouseFlow
              request={replacing}
              store={store}
              queue={queue}
              storage={houseStorage}
              example={session.example}
              announce={announce}
              onDownloadKept={downloadKept}
              onReplaced={() => {
                setKeptText(null);
              }}
              onClose={() => {
                setReplacing(null);
              }}
            />
          )}
          {confirming && (
            <ConfirmDialog
              title={ERASE_QUESTION}
              safeValue="cancel"
              actions={[
                ...(downloadKept && queue?.status() === "disabled"
                  ? [
                      {
                        value: "download-kept",
                        label: DOWNLOAD_KEPT,
                        stays: true,
                      },
                    ]
                  : []),
                { value: "cancel", label: "Cancelar" },
                { value: "erase", label: "Apagar", variant: "destructive" },
              ]}
              onStay={() => {
                downloadKept?.();
              }}
              onChoose={(value) => {
                setConfirming(false);
                if (value === "erase") void eraseSaved();
              }}
            />
          )}
        </div>
      </SpatialCheckProvider>
    </>
  );
}
