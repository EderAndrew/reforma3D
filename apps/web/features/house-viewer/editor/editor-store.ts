/**
 * Estado da edição (SPEC-004, data-model.md § Estados da aplicação, FR-120, FR-121, R-15). Uma store por Provider.
 * Guarda a casa, a casa aberta, o histórico, a seleção e a visualização. A câmera, as paredes ocultas e o que está sob o
 * ponteiro ficam na cena (FR-122). A store só chama `@repo/editor`: as regras ficam lá.
 */
import { type History, startHistory, record } from "@repo/editor/history";
import type { House } from "@repo/editor/house";
import { sceneOriginOf, type SceneOrigin } from "@repo/renderer/coordinates";
import type { HouseScene } from "@repo/renderer/house-scene";
import { describeProject } from "@repo/renderer/open-project";
import { createStore } from "zustand/vanilla";

import type { ReadyHouse } from "../scene/house-context";
import {
  initialView,
  keepView,
  reduceView,
  viewpointsOf,
  type ViewAction,
  type Viewpoints,
  type ViewState,
} from "../view-state";

/** data-model.md `Selection`. A seleção sobrevive a toda alteração e é limpa ao trocar a casa. */
export type Selection =
  | { readonly kind: "wall"; readonly wallId: string }
  | {
      readonly kind: "face";
      readonly wallId: string;
      readonly side: "left" | "right";
      readonly roomId: string | null;
    }
  | { readonly kind: "room"; readonly roomId: string }
  | { readonly kind: "opening"; readonly openingId: string };

/** O que uma alteração confirmada troca de uma vez: casa, descrição, cena e passo do histórico (FR-080, FR-085). */
export interface Commit {
  readonly house: House;
  /** A alteração em palavras, para o histórico (FR-117). */
  readonly label: string;
  /** Cena nova quando a alteração é geométrica. `null` reaproveita a atual. */
  readonly scene: HouseScene | null;
}

export interface EditorState {
  readonly house: House;
  /** A situação para os avisos e a cena, derivada da casa. Trocada junto com ela. */
  readonly description: ReadyHouse;
  /** Muda ao abrir outra casa. A cena recria a câmera e as paredes ocultas só quando ele muda (FR-081). */
  readonly openedCount: number;
  /** Origem da cena: fica a mesma enquanto a casa está aberta (R-06, S2). */
  readonly origin: SceneOrigin;
  /** `null` até a primeira alteração geométrica: antes disso a cena gera a sua, uma vez (FR-083). */
  readonly scene: HouseScene | null;
  /** Muda a cada cena nova, para a cena trocar as malhas sem recriar a câmera. */
  readonly sceneVersion: number;
  readonly history: History;
  readonly selection: Selection | null;
  readonly viewpoints: Viewpoints;
  readonly view: ViewState;
}

export interface EditorActions {
  /** Abre outra casa: histórico, seleção e visualização recomeçam (EC-37). */
  openHouse: (house: House) => void;
  /** Troca tudo o que uma alteração confirmada muda, de uma só vez. */
  commit: (change: Commit) => void;
  select: (selection: Selection | null) => void;
  dispatchView: (action: ViewAction) => void;
}

export type EditorStore = EditorState & EditorActions;

function opening(house: House, openedCount: number) {
  const description = describeProject(house.project, house.analysis);
  const viewpoints = viewpointsOf(description);
  return {
    house,
    description,
    openedCount,
    origin: sceneOriginOf(house.analysis.bounds),
    scene: null,
    sceneVersion: 0,
    history: startHistory(house),
    selection: null,
    viewpoints,
    view: initialView(viewpoints),
  } satisfies EditorState;
}

export function createEditorStore(house: House) {
  return createStore<EditorStore>()((set) => ({
    ...opening(house, 1),
    openHouse: (next) => {
      set((state) => opening(next, state.openedCount + 1));
    },
    commit: ({ house: next, label, scene }) => {
      set((state) => {
        // Sem outra geometria, os pontos de observação são os mesmos.
        const viewpoints = scene
          ? viewpointsOf(next, state.origin)
          : state.viewpoints;
        return {
          house: next,
          description: describeProject(next.project, next.analysis),
          scene: scene ?? state.scene,
          sceneVersion: scene ? state.sceneVersion + 1 : state.sceneVersion,
          history: record(state.history, next, label),
          viewpoints,
          view: keepView(state.view, viewpoints),
        };
      });
    },
    select: (selection) => {
      set({ selection });
    },
    dispatchView: (action) => {
      set((state) => {
        const view = reduceView(state.view, action, state.viewpoints);
        return view === state.view ? state : { view };
      });
    },
  }));
}

export type EditorStoreApi = ReturnType<typeof createEditorStore>;
