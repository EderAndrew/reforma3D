import type { OpenedProject } from "@repo/renderer/open-project";
import { createContext, useContext } from "react";

import type { Viewpoints, ViewState } from "../view-state";

/** A única situação que pode ser desenhada. */
export type ReadyHouse = Extract<OpenedProject, { kind: "ready" }>;

export interface ShownHouse {
  readonly house: ReadyHouse;
  /** Calculados com a casa, e não a cada troca de modo (FR-134). */
  readonly viewpoints: Viewpoints;
  readonly view: ViewState;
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
