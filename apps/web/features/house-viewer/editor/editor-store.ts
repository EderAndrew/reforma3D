/**
 * Estado da edição (SPEC-004, data-model.md § Estados da aplicação, FR-120, FR-121, R-15). Uma store por Provider.
 * Guarda a casa, a casa aberta, o histórico, a seleção e a visualização. A câmera, as paredes ocultas e o que está sob o
 * ponteiro ficam na cena (FR-122). A store só chama `@repo/editor`: as regras ficam lá.
 */
import { type History, startHistory, record } from "@repo/editor/history";
import type { House } from "@repo/editor/house";
import type { WallSide } from "@repo/geometry/project";
import { sceneOriginOf, type SceneOrigin } from "@repo/renderer/coordinates";
import type { HouseScene } from "@repo/renderer/house-scene";
import { describeProject } from "@repo/renderer/open-project";
import { createStore } from "zustand/vanilla";

import type { ReadyHouse } from "../scene/house-context";
import type { PaintPreview } from "../scene/paint";
import {
  initialView,
  keepView,
  reduceView,
  viewpointsOf,
  type ViewAction,
  type Viewpoints,
  type ViewState,
} from "../view-state";

import { existsIn } from "./selection";
import {
  dropPending,
  setPending,
  type PendingValue,
  type PendingValues,
} from "./pending-value";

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
  | { readonly kind: "opening"; readonly openingId: string }
  /** Um objeto de mobília, da casa e não do projeto (SPEC-005, A-03). A identidade só vale com o tipo da entidade. */
  | { readonly kind: "object"; readonly objectId: string };

/** A abertura e a medida que a pessoa está mudando, para a cena mostrar a ponta fixa e o sentido (FR-063). */
export type EditGuideTarget =
  | {
      readonly openingId: string;
      readonly field: "width" | "height";
    }
  /** A parede que vai ser movida e o lado: a seta do deslocamento (FR-088, P-28). */
  | { readonly wallId: string; readonly side: WallSide };

/** O que uma alteração confirmada troca de uma vez: casa, descrição, cena e passo do histórico (FR-080, FR-085). */
export interface Commit {
  readonly house: House;
  /** A alteração em palavras, para o histórico (FR-117). */
  readonly label: string;
  /** Cena nova quando a alteração é geométrica. `null` reaproveita a atual. */
  readonly scene: HouseScene | null;
}

/** O resultado de desfazer ou refazer, já calculado: `history.present` é a casa para a qual se vai. */
export interface Travel {
  readonly history: History;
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
  /** O valor digitado e ainda não aplicado de cada campo aberto. Não é projeto, e não vai para o histórico (FR-121). */
  readonly pending: PendingValues;
  /** Só enquanto o campo está em uso. Não é projeto, e não vai para o histórico. */
  readonly guide: EditGuideTarget | null;
  /** A cor no meio do arraste do seletor. Não é projeto, e não vai para o histórico (EC-41). */
  readonly paintPreview: PaintPreview | null;
}

export interface EditorActions {
  /** Abre outra casa: histórico, seleção e visualização recomeçam (EC-37). */
  openHouse: (house: House) => void;
  /** Troca tudo o que uma alteração confirmada muda, de uma só vez. */
  commit: (change: Commit) => void;
  /** Vai para outro ponto do histórico, com a cena nova só se a geometria é outra (FR-083, FR-111). */
  travel: (move: Travel) => void;
  select: (selection: Selection | null) => void;
  dispatchView: (action: ViewAction) => void;
  /** Guarda o que foi digitado no campo, trocando o anterior. */
  setPending: (value: PendingValue) => void;
  dropPending: (keys: readonly string[]) => void;
  setGuide: (guide: EditGuideTarget | null) => void;
  /** Mostra a cor só na cena, sem alterar a casa. Uma alteração confirmada a encerra. */
  setPaintPreview: (preview: PaintPreview | null) => void;
}

export type EditorStore = EditorState & EditorActions;

/**
 * A mesma descrição enquanto projeto e análise são os mesmos objetos, como numa troca de cor: quem desenha a cena
 * então não vê nada novo para refazer (FR-083, SC-022).
 */
const descriptionFor = (state: EditorState, next: House): ReadyHouse =>
  next.project === state.house.project && next.analysis === state.house.analysis
    ? state.description
    : describeProject(next.project, next.analysis);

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
    pending: {},
    guide: null,
    paintPreview: null,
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
          description: descriptionFor(state, next),
          scene: scene ?? state.scene,
          sceneVersion: scene ? state.sceneVersion + 1 : state.sceneVersion,
          history: record(state.history, next, label),
          paintPreview: null,
          viewpoints,
          view: keepView(state.view, viewpoints),
        };
      });
    },
    travel: ({ history, scene }) => {
      set((state) => {
        const next = history.present;
        const viewpoints = scene
          ? viewpointsOf(next, state.origin)
          : state.viewpoints;
        return {
          house: next,
          description: descriptionFor(state, next),
          scene: scene ?? state.scene,
          sceneVersion: scene ? state.sceneVersion + 1 : state.sceneVersion,
          history,
          paintPreview: null,
          viewpoints,
          view: keepView(state.view, viewpoints),
          // A seleção fica, se o elemento ainda existe (FR-028, EC-43).
          selection:
            state.selection && existsIn(state.selection, next)
              ? state.selection
              : null,
        };
      });
    },
    select: (selection) => {
      set({ selection });
    },
    setPending: (value) => {
      set((state) => ({ pending: setPending(state.pending, value) }));
    },
    dropPending: (keys) => {
      set((state) => {
        const pending = dropPending(state.pending, keys);
        return pending === state.pending ? state : { pending };
      });
    },
    setGuide: (guide) => {
      set((state) =>
        JSON.stringify(state.guide) === JSON.stringify(guide)
          ? state
          : { guide },
      );
    },
    setPaintPreview: (preview) => {
      set((state) =>
        state.paintPreview === preview ? state : { paintPreview: preview },
      );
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
