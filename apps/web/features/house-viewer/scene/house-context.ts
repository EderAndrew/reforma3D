import type { OpenedProject } from "@repo/renderer/open-project";
import { createContext, useContext } from "react";

/** A única situação que pode ser desenhada. */
export type ReadyHouse = Extract<OpenedProject, { kind: "ready" }>;

/**
 * Entrega a casa à cena, que é carregada à parte e não recebe propriedades da página. Assim, trocar de projeto não
 * recria a região da cena nem o contexto gráfico.
 */
export const HouseContext = createContext<ReadyHouse | null>(null);

export function useHouse(): ReadyHouse {
  const house = useContext(HouseContext);
  if (!house) throw new Error("HouseContext ausente");
  return house;
}
