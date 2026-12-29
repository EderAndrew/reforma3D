import { analyzeProject } from "@repo/geometry/analysis";
import type { Project } from "@repo/geometry/project";
import type { FurnitureObject } from "@repo/furniture/object";
import type { Budget } from "@repo/materials-budget/budget";
import type { Appearance } from "./appearance.ts";
import { assembleHouse } from "./assemble.ts";
import type { House } from "./house.ts";
import { MAX_HISTORY_CHARACTERS, MAX_HISTORY_STEPS } from "./limits.ts";

/**
 * Desfazer e refazer por cópias do estado (SPEC-004, ADR-0009, R-04). Valor, origem, confirmação e tudo o que acompanha
 * voltam juntos, sem operação inversa. A análise não é guardada: é refeita.
 */

/** Tamanho do texto JSON de cada parte. Mede o histórico do mesmo jeito em qualquer máquina. */
interface Cost {
  readonly project: number;
  readonly appearance: number;
  /** A soma dos objetos. Um objeto que continua o mesmo em estados vizinhos conta uma vez (R-12). */
  readonly objects: number;
  readonly budget: number;
}

interface Snapshot {
  readonly project: Project;
  readonly appearance: Appearance;
  readonly objects: readonly FurnitureObject[];
  readonly budget: Budget;
  readonly cost: Cost;
}

export interface HistoryStep extends Snapshot {
  /** A alteração entre este estado e o vizinho, em palavras (FR-117). */
  readonly label: string;
}

export interface History {
  readonly present: House;
  readonly presentCost: Cost;
  /** Do mais antigo ao mais recente: cada um traz o estado **antes** da alteração. */
  readonly past: readonly HistoryStep[];
  /** Do próximo ao mais distante: cada um traz o estado **depois** da alteração. */
  readonly future: readonly HistoryStep[];
}

const sizeOf = (value: object): number => JSON.stringify(value).length;

/** O tamanho de cada objeto é medido uma vez: as listas dividem os mesmos objetos entre estados. */
const objectSizes = new WeakMap<object, number>();
const sizeOfObject = (object: FurnitureObject): number => {
  const known = objectSizes.get(object);
  if (known !== undefined) return known;
  const size = sizeOf(object);
  objectSizes.set(object, size);
  return size;
};
const sizeOfObjects = (objects: readonly FurnitureObject[]): number =>
  objects.reduce((total, object) => total + sizeOfObject(object), 0);

export const startHistory = (house: House): History => ({
  present: house,
  presentCost: {
    project: sizeOf(house.project),
    appearance: sizeOf(house.appearance),
    objects: sizeOfObjects(house.objects),
    budget: sizeOf(house.budget),
  },
  past: [],
  future: [],
});

const presentOf = ({
  present: { project, appearance, objects, budget },
  presentCost,
}: History): Snapshot => ({
  project,
  appearance,
  objects,
  budget,
  cost: presentCost,
});

/** Registra uma alteração já confirmada. Descarta o que havia para refazer (FR-112) e os passos que não cabem. */
export function record(
  history: History,
  house: House,
  label: string,
  limits = { steps: MAX_HISTORY_STEPS, characters: MAX_HISTORY_CHARACTERS },
): History {
  const { present, presentCost } = history;
  return trimmed(
    {
      present: house,
      // A parte que continua a mesma não precisa ser medida de novo.
      presentCost: {
        project:
          house.project === present.project
            ? presentCost.project
            : sizeOf(house.project),
        appearance:
          house.appearance === present.appearance
            ? presentCost.appearance
            : sizeOf(house.appearance),
        objects:
          house.objects === present.objects
            ? presentCost.objects
            : sizeOfObjects(house.objects),
        budget:
          house.budget === present.budget
            ? presentCost.budget
            : sizeOf(house.budget),
      },
      past: [...history.past, { ...presentOf(history), label }],
      future: [],
    },
    limits,
  );
}

/** Só saem os mais antigos, e o mais recente sempre fica (FR-115, EC-42). */
function trimmed(
  history: History,
  { steps, characters }: { steps: number; characters: number },
): History {
  let past = history.past.slice(-steps);
  let total = charactersIn({ ...history, past });
  for (
    let [oldest, next] = past;
    oldest && next && total > characters;
    [oldest, next] = past
  ) {
    total -= ownCostOf(oldest, next);
    past = past.slice(1);
  }
  return { ...history, past };
}

/** O que um estado não divide com o seguinte. */
const ownCostOf = (
  { project, appearance, objects, budget, cost }: Snapshot,
  next: Snapshot | undefined,
): number =>
  (project === next?.project ? 0 : cost.project) +
  (appearance === next?.appearance ? 0 : cost.appearance) +
  ownObjectsCost(objects, next?.objects) +
  (budget === next?.budget ? 0 : cost.budget);

/** Só os objetos que o estado seguinte não tem como a mesma referência. */
function ownObjectsCost(
  objects: readonly FurnitureObject[],
  next: readonly FurnitureObject[] | undefined,
): number {
  if (objects === next) return 0;
  const shared = new Set(next);
  return objects.reduce(
    (total, object) => total + (shared.has(object) ? 0 : sizeOfObject(object)),
    0,
  );
}

/**
 * Tudo o que o histórico guarda, com o estado atual. Conteúdo que é o mesmo objeto em estados vizinhos conta uma vez.
 * Desfazer e refazer não mudam o total.
 */
export function charactersIn(history: History): number {
  const states: Snapshot[] = [
    ...history.past,
    presentOf(history),
    ...history.future,
  ];
  return states.reduce(
    (total, state, index) => total + ownCostOf(state, states[index + 1]),
    0,
  );
}

/** `null` quando não há o que desfazer. */
export function undo(history: History): History | null {
  const step = history.past.at(-1);
  if (!step) return null;
  return {
    ...movedTo(history, step),
    past: history.past.slice(0, -1),
    future: [{ ...presentOf(history), label: step.label }, ...history.future],
  };
}

/** `null` quando não há o que refazer. */
export function redo(history: History): History | null {
  const [step, ...future] = history.future;
  if (!step) return null;
  return {
    ...movedTo(history, step),
    past: [...history.past, { ...presentOf(history), label: step.label }],
    future,
  };
}

/** Os estados guardados vieram de casas já conferidas: só a análise é refeita, e só se a geometria for outra. */
const movedTo = (
  { present }: History,
  { project, appearance, objects, budget, cost }: Snapshot,
): Pick<History, "present" | "presentCost"> => ({
  present: assembleHouse(
    project,
    project === present.project ? present.analysis : analyzeProject(project),
    appearance,
    objects,
    budget,
  ),
  presentCost: cost,
});
