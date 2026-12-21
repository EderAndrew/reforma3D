import type { Appearance } from "@repo/editor/appearance";
import type { FurnitureObject } from "@repo/furniture/object";
import type { HouseScene } from "@repo/renderer/house-scene";
import type { OpenedProject } from "@repo/renderer/open-project";
import { createContext, useContext, type RefObject } from "react";

import type { EditGuideTarget, Selection } from "../editor/editor-store";
import type { Viewpoints, ViewState } from "../view-state";

import type { CommandCamera } from "./camera-commands";
import type { PaintPreview } from "./paint";

/** A única situação que pode ser desenhada. */
export type ReadyHouse = Extract<OpenedProject, { kind: "ready" }>;

/**
 * Só com edição (SPEC-004, FR-081, FR-084, R-06): a cena já gerada e as duas chaves. A da casa aberta recria as câmeras e
 * o conjunto de paredes ocultas, e a da cena recria só o modelo. Sem isto, a cena gera a sua, uma por casa.
 */
export interface EditedScene {
  /** `null` até a primeira alteração geométrica: a cena gera a sua, uma vez por casa aberta. */
  readonly scene: HouseScene | null;
  readonly openedKey: number;
  readonly sceneKey: number;
  /** As cores escolhidas. Trocá-las só reescreve a cor dos trechos que mudaram: não refaz a cena (FR-083). */
  readonly appearance: Appearance;
  /** A cor no meio do arraste, só na cena (EC-41). */
  readonly preview: PaintPreview | null;
  /** Os objetos de mobília. Uma alteração deles troca só a camada dos objetos, e nunca a casa (SPEC-005, SC-013). */
  readonly objects: readonly FurnitureObject[];
}

/** Só com edição: a seleção e o que fazer com o clique na cena (SPEC-004, FR-020, FR-023). */
export interface Picking {
  readonly selection: Selection | null;
  /** Com identidade estável. Um clique em nada cancela a seleção, com `null`. */
  readonly onSelect: (selection: Selection | null) => void;
  /** A parede do elemento selecionado passou a estar oculta, ou deixou de estar. Com identidade estável. */
  readonly onHiddenChange: (isHidden: boolean) => void;
  /** A abertura que está sendo mudada, para a cena mostrar a ponta que fica parada (FR-063). */
  readonly guide: EditGuideTarget | null;
  /** Soltar um arraste de objeto (SPEC-005, FR-082): uma só alteração. `true` quando a posição mudou. Identidade estável. */
  readonly onMoveObject: (
    objectId: string,
    to: { readonly xMm: number; readonly yMm: number },
  ) => Promise<boolean>;
  /** O arraste de um objeto começou ou terminou. Identidade estável. */
  readonly onDragChange: (isDragging: boolean) => void;
}

export interface ShownHouse {
  readonly house: ReadyHouse;
  /** Ausente em `HouseViewer` sem edição, que continua como na SPEC-003. */
  readonly edited?: EditedScene;
  /** Ausente sem edição: a cena não escolhe nada. */
  readonly picking?: Picking;
  /** Calculados com a casa, e não a cada troca de modo (FR-134). */
  readonly viewpoints: Viewpoints;
  readonly view: ViewState;
  /** A câmera do modo atual, para os botões (R-09). `null` enquanto não há cena. */
  readonly camera: RefObject<CommandCamera | null>;
  /** A cena avisa quando existe, para os controles só funcionarem com ela. Deve ter identidade estável. */
  readonly onSceneChange: (hasScene: boolean) => void;
}

/**
 * Entrega a casa e o que mostrar dela à cena, que é carregada à parte e não recebe propriedades da página. Assim,
 * trocar de projeto não recria a região da cena nem o contexto gráfico.
 */
export const HouseContext = createContext<ShownHouse | null>(null);

export function useShownHouse(): ShownHouse {
  const shown = useContext(HouseContext);
  if (!shown) throw new Error("HouseContext ausente");
  return shown;
}
