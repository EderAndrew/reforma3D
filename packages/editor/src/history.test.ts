import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, it } from "vitest";
import { addPaint, apply, applyE1, openWith } from "../tests/budget-house.ts";
import { proposeEdit } from "./edits.ts";
import {
  charactersIn,
  type History,
  record,
  redo,
  startHistory,
  undo,
} from "./history.ts";
import { type House, openHouse } from "./house.ts";
import { MAX_HISTORY_STEPS } from "./limits.ts";

/** Casos de specs/004-interactive-residential-editor/contracts/fixtures.md, E11. */

const opened = openHouse(referenceHouse.project);
if (!opened.ok) throw new Error(opened.reason);
const { house: initial } = opened;

const withHeight = (house: House, valueMm: number): House => {
  const result = proposeEdit(house, {
    type: "wall-size",
    wallId: "middle",
    field: "height",
    valueMm,
  });
  if (!result.ok || result.unchanged) throw new Error("Sem alteração.");
  return result.house;
};
const heightOf = ({ present }: History) =>
  present.project.walls.find(({ id }) => id === "middle")?.height.value;

/** `count` alterações: a de número `n` deixa a parede com 3.000 + n mm. */
function edited(count: number, limits?: Parameters<typeof record>[3]): History {
  let history = startHistory(initial);
  for (let step = 1; step <= count; step += 1)
    history = record(
      history,
      withHeight(history.present, 3000 + step),
      `altura ${String(step)}`,
      limits,
    );
  return history;
}
function repeated(
  history: History,
  move: (history: History) => History | null,
): { history: History; count: number } {
  let current = history;
  let count = 0;
  for (let next = move(current); next; next = move(current)) {
    current = next;
    count += 1;
  }
  return { history: current, count };
}

describe("desfazer e refazer", () => {
  it("sem passos, não há o que desfazer nem refazer", () => {
    const history = startHistory(initial);
    expect(undo(history)).toBeNull();
    expect(redo(history)).toBeNull();
  });

  it("na ordem inversa, e de volta na original", () => {
    const history = edited(3);
    expect(history.past.map(({ label }) => label)).toEqual([
      "altura 1",
      "altura 2",
      "altura 3",
    ]);
    const back = undo(history);
    if (!back) throw new Error("Há passos.");
    expect(heightOf(back)).toBe(3002);
    expect(back.future.map(({ label }) => label)).toEqual(["altura 3"]);
    const start = repeated(back, undo).history;
    expect(start.present.project).toEqual(initial.project);
    expect(start.future.map(({ label }) => label)).toEqual([
      "altura 1",
      "altura 2",
      "altura 3",
    ]);
    const end = repeated(start, redo).history;
    expect(end.present).toEqual(history.present);
    expect(end.past).toEqual(history.past);
  });

  it("devolve valor, origem, confirmação e a análise do projeto (FR-111)", () => {
    const back = undo(edited(1));
    expect(back?.present).toEqual(initial);
  });

  it("uma nova alteração depois de desfazer descarta o que havia para refazer (FR-112)", () => {
    const back = undo(edited(3));
    if (!back) throw new Error("Há passos.");
    const history = record(back, withHeight(back.present, 2800), "outra");
    expect(history.future).toEqual([]);
    expect(history.past.map(({ label }) => label)).toEqual([
      "altura 1",
      "altura 2",
      "outra",
    ]);
  });

  it("não altera o histórico recebido", () => {
    const history = edited(2);
    const snapshot = JSON.stringify(history);
    undo(history);
    record(history, withHeight(history.present, 2800), "outra");
    expect(JSON.stringify(history)).toBe(snapshot);
  });
});

describe("capacidade (FR-115)", () => {
  it("100 alterações: desfazer tudo devolve o início, e refazer, o fim", () => {
    const history = edited(MAX_HISTORY_STEPS);
    const back = repeated(history, undo);
    expect(back.count).toBe(100);
    expect(back.history.present.project).toEqual(initial.project);
    const forward = repeated(back.history, redo);
    expect(forward.count).toBe(100);
    expect(forward.history.present.project).toEqual(history.present.project);
  });

  it("101: desfazer tudo para no estado depois da primeira", () => {
    const back = repeated(edited(MAX_HISTORY_STEPS + 1), undo);
    expect(back.count).toBe(100);
    expect(heightOf(back.history)).toBe(3001);
  });

  it("teto de caracteres: saem só os mais antigos, e o total fica dentro dele (EC-42)", () => {
    const size = JSON.stringify(initial.project).length;
    const characters = Math.round(size * 4.5);
    const history = edited(10, { steps: 100, characters });
    expect(charactersIn(history)).toBeLessThanOrEqual(characters);
    expect(history.past.length).toBeGreaterThan(1);
    expect(history.past.at(-1)?.label).toBe("altura 10");
    const labels = history.past.map(({ label }) => label);
    expect(labels).toEqual(
      ["altura 7", "altura 8", "altura 9", "altura 10"].slice(-labels.length),
    );
    expect(heightOf(history)).toBe(3010);
    // Desfazer e refazer não mudam o total: nada cresce nem precisa sair.
    const back = repeated(history, undo).history;
    expect(charactersIn(back)).toBe(charactersIn(history));
  });

  it("o passo mais recente sempre fica, mesmo acima do teto", () => {
    const history = edited(3, { steps: 100, characters: 1 });
    expect(history.past.map(({ label }) => label)).toEqual(["altura 3"]);
  });

  it("conteúdo comum a passos vizinhos conta uma vez", () => {
    const history = startHistory(initial);
    const painted = openHouse(initial.project, {
      walls: [],
      floors: [{ roomId: "living", color: "#ffffff" }],
    });
    if (!painted.ok) throw new Error(painted.reason);
    const sameProject = { ...painted.house, project: initial.project };
    const after = record(history, sameProject, "piso");
    expect(charactersIn(after) - charactersIn(history)).toBe(
      JSON.stringify(sameProject.appearance).length,
    );
  });
});

describe("passos de orçamento (SPEC-007, FR-150)", () => {
  const painted = () => apply(openWith(), addPaint, applyE1);

  it("um passo só de orçamento custa só a parte nova", () => {
    const start = startHistory(openWith());
    const after = record(start, apply(start.present, addPaint), "cadastrar");
    expect(charactersIn(after) - charactersIn(start)).toBe(
      JSON.stringify(after.present.budget).length,
    );
    expect(undo(after)?.present).toEqual(start.present);
  });

  it("G2: desfazer a altura volta a E1 e refazer volta a G1, com o mesmo orçamento", () => {
    const e1 = painted();
    const g1 = apply(e1, { type: "all-walls-height", heightMm: 2900 });
    expect(g1.budget).toBe(e1.budget);
    const history = record(startHistory(e1), g1, "altura");
    const back = undo(history);
    if (!back) throw new Error("Há um passo.");
    expect(back.present).toEqual(e1);
    expect(redo(back)?.present).toEqual(g1);
  });

  it("uma recusa mantém o que havia para refazer", () => {
    const e1 = painted();
    const removed = apply(e1, {
      type: "budget-material-remove",
      materialId: "material-1",
    });
    const back = undo(record(startHistory(e1), removed, "remover"));
    if (!back) throw new Error("Há um passo.");
    const refused = proposeEdit(back.present, {
      type: "budget-material-remove",
      materialId: "material-9",
    });
    expect(refused.ok).toBe(false);
    expect(back.future.map(({ label }) => label)).toEqual(["remover"]);
    expect(redo(back)?.present.budget).toEqual(removed.budget);
  });
});
