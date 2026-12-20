import { proposeEdit } from "@repo/editor/edits";
import { redo, undo } from "@repo/editor/history";
import { openHouse, type House } from "@repo/editor/house";
import { furnishedHouse } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import { describe, expect, it } from "vitest";

import { createEditorStore } from "./editor-store";
import { existsIn, sameSelection } from "./selection";

/** A store só guarda e troca estado (SPEC-004, FR-120, FR-121). As regras são de `@repo/editor`. */

const houseOf = (project: unknown): House => {
  const opened = openHouse(JSON.parse(JSON.stringify(project)));
  if (!opened.ok) throw new Error(opened.reason);
  return opened.house;
};

const F = houseOf(referenceHouse.project);
const A = houseOf(rectangularRoom.project);

describe("createEditorStore", () => {
  it("abre a casa: descrição, origem, histórico, sem seleção e com a visualização inicial", () => {
    const state = createEditorStore(F).getState();
    expect(state.house).toBe(F);
    expect(state.description.project).toBe(F.project);
    expect(state.openedCount).toBe(1);
    expect(state.scene).toBeNull();
    expect(state.selection).toBeNull();
    expect(state.history.present).toBe(F);
    expect(state.history.past).toEqual([]);
    expect(state.view.mode).toBe("overview");
  });

  it("confirma de uma vez: casa, descrição e histórico, e reaproveita a cena sem outra", () => {
    const store = createEditorStore(F);
    store.getState().select({ kind: "wall", wallId: "x" });
    store.getState().commit({ house: A, label: "Altura", scene: null });
    const state = store.getState();
    expect(state.house).toBe(A);
    expect(state.description.project).toBe(A.project);
    expect(state.history.present).toBe(A);
    expect(state.history.past).toHaveLength(1);
    expect(state.history.past[0]?.label).toBe("Altura");
    expect(state.sceneVersion).toBe(0);
    expect(state.openedCount).toBe(1);
    // A seleção sobrevive a toda alteração.
    expect(state.selection).toEqual({ kind: "wall", wallId: "x" });
  });

  it("uma alteração só de cor mantém a mesma descrição, a mesma cena e as mesmas câmeras (SC-022)", () => {
    const store = createEditorStore(F);
    const before = store.getState();
    const painted = proposeEdit(F, {
      type: "floor-color",
      roomId: "living",
      color: "#dcbf9c",
    });
    if (!painted.ok || painted.unchanged) throw new Error("sem alteração");
    store
      .getState()
      .commit({ house: painted.house, label: "Pintar o piso", scene: null });
    const after = store.getState();
    expect(after.house.appearance.floors).toHaveLength(1);
    // O mesmo objeto: quem desenha a cena não vê nada novo para refazer.
    expect(after.description).toBe(before.description);
    expect(after.viewpoints).toBe(before.viewpoints);
    expect(after.sceneVersion).toBe(0);
    expect(after.history.past).toHaveLength(1);
  });

  it("a prévia de cor é um estado à parte: não entra no histórico, e uma alteração a encerra (EC-41)", () => {
    const store = createEditorStore(F);
    const preview = {
      kind: "floor",
      roomId: "living",
      color: "#ffffff",
    } as const;
    store.getState().setPaintPreview(preview);
    expect(store.getState().paintPreview).toBe(preview);
    expect(store.getState().history.past).toEqual([]);
    store.getState().setPaintPreview(preview);
    expect(store.getState().paintPreview).toBe(preview);
    store.getState().commit({ house: A, label: "Altura", scene: null });
    expect(store.getState().paintPreview).toBeNull();
    store.getState().setPaintPreview(preview);
    store.getState().openHouse(F);
    expect(store.getState().paintPreview).toBeNull();
    store.getState().setPaintPreview(null);
    expect(store.getState().paintPreview).toBeNull();
  });

  it("abrir outra casa recomeça histórico, seleção e visualização, e muda a casa aberta", () => {
    const store = createEditorStore(F);
    store.getState().select({ kind: "room", roomId: "r" });
    store.getState().dispatchView({ type: "mode", mode: "top" });
    store.getState().openHouse(A);
    const state = store.getState();
    expect(state.openedCount).toBe(2);
    expect(state.selection).toBeNull();
    expect(state.view.mode).toBe("overview");
    expect(state.history.past).toEqual([]);
    expect(state.house).toBe(A);
  });

  it("o valor pendente é um por campo, não é projeto, e uma alteração aceita não o leva junto", () => {
    const store = createEditorStore(F);
    const value = {
      key: "wall:middle:height",
      rank: 2,
      text: "2,8",
      target: { type: "wall-size", wallId: "middle", field: "height" },
      label: "Altura",
      where: "Parede",
      historyLabel: "altura da parede",
    } as const;
    store.getState().setPending(value);
    store.getState().setPending({ ...value, text: "2,85" });
    expect(Object.values(store.getState().pending).map((v) => v.text)).toEqual([
      "2,85",
    ]);
    // A casa e o histórico ficam como estavam: digitar não é alterar.
    expect(store.getState().house).toBe(F);
    expect(store.getState().history.past).toEqual([]);
    store.getState().commit({ house: A, label: "Altura", scene: null });
    expect(Object.keys(store.getState().pending)).toEqual([
      "wall:middle:height",
    ]);
    store.getState().dropPending(["wall:middle:height"]);
    expect(store.getState().pending).toEqual({});
  });

  it("abrir outra casa descarta os valores pendentes", () => {
    const store = createEditorStore(F);
    store.getState().setPending({
      key: "k",
      rank: 0,
      text: "1",
      target: { type: "dimension-value", dimensionId: "d" },
      label: "Cota",
      where: "Quarto",
      historyLabel: "cota",
    });
    store.getState().openHouse(A);
    expect(store.getState().pending).toEqual({});
  });

  it("uma escolha de visualização que não pode ser atendida mantém o mesmo estado", () => {
    const store = createEditorStore(F);
    const before = store.getState().view;
    store.getState().dispatchView({ type: "room", roomId: "nao-existe" });
    expect(store.getState().view).toBe(before);
  });
});

describe("selecionar (FR-026)", () => {
  it("não altera a casa, a descrição nem o histórico, e voltar a nenhuma seleção também não", () => {
    const store = createEditorStore(F);
    const before = store.getState();
    store.getState().select({ kind: "wall", wallId: "south" });
    const selected = store.getState();
    expect(selected.selection).toEqual({ kind: "wall", wallId: "south" });
    expect(selected.house).toBe(before.house);
    expect(selected.description).toBe(before.description);
    expect(selected.history).toBe(before.history);
    store.getState().select(null);
    expect(store.getState().selection).toBeNull();
    expect(store.getState().history).toBe(before.history);
  });
});

/** Objetos são dado da casa: a seleção, o histórico e a cena os tratam sem refazer a geometria (SPEC-005, SC-013). */
describe("objetos", () => {
  const objects = furnishedHouse.objects.map(({ object }) => object);
  const opened = openHouse(referenceHouse.project, undefined, objects);
  if (!opened.ok) throw new Error(opened.reason);
  const FURNISHED = opened.house;
  const first = objects[0];
  if (!first) throw new Error("a Casa F mobiliada não tem objetos");
  const target = { kind: "object", objectId: first.id } as const;

  it("a seleção de objeto compara pela identidade e nunca com outro tipo de elemento", () => {
    expect(sameSelection(target, { kind: "object", objectId: first.id })).toBe(
      true,
    );
    expect(sameSelection(target, { kind: "object", objectId: "outro" })).toBe(
      false,
    );
    // A mesma identidade em outra entidade não é o mesmo elemento (A-03, R-03).
    expect(sameSelection(target, { kind: "wall", wallId: first.id })).toBe(
      false,
    );
    expect(sameSelection(target, null)).toBe(false);
  });

  it("existsIn confere o objeto na casa, e nunca por uma parede, ambiente ou abertura de mesma identidade", () => {
    expect(existsIn(target, FURNISHED)).toBe(true);
    expect(existsIn({ kind: "object", objectId: "ausente" }, FURNISHED)).toBe(
      false,
    );
    // Sem objetos, nenhum objeto existe.
    expect(existsIn(target, F)).toBe(false);
    expect(existsIn({ kind: "room", roomId: "living" }, FURNISHED)).toBe(true);
  });

  it("confirmar uma alteração de objeto não troca a cena nem a versão dela, nem a descrição ou as câmeras (SC-013)", () => {
    const store = createEditorStore(FURNISHED);
    const before = store.getState();
    const renamed = proposeEdit(FURNISHED, {
      type: "object-name",
      objectId: first.id,
      name: "Novo nome",
    });
    if (!renamed.ok || renamed.unchanged) throw new Error("sem alteração");
    store
      .getState()
      .commit({ house: renamed.house, label: "Renomear", scene: null });
    const state = store.getState();
    expect(state.house.objects).not.toBe(before.house.objects);
    expect(state.scene).toBe(before.scene);
    expect(state.sceneVersion).toBe(before.sceneVersion);
    expect(state.description).toBe(before.description);
    expect(state.viewpoints).toBe(before.viewpoints);
    expect(state.history.past).toHaveLength(1);
  });

  it("a seleção do objeto sobrevive a uma alteração dele", () => {
    const store = createEditorStore(FURNISHED);
    store.getState().select(target);
    const moved = proposeEdit(FURNISHED, {
      type: "object-name",
      objectId: first.id,
      name: "Outro",
    });
    if (!moved.ok || moved.unchanged) throw new Error("sem alteração");
    store
      .getState()
      .commit({ house: moved.house, label: "Renomear", scene: null });
    expect(store.getState().selection).toEqual(target);
  });

  it("desfazer a inserção limpa a seleção do objeto, e refazer não a devolve (FR-061)", () => {
    const store = createEditorStore(F);
    const inserted = proposeEdit(F, {
      type: "object-insert",
      objectType: "refrigerator",
      roomId: "kitchen",
    });
    if (!inserted.ok || inserted.unchanged) throw new Error("sem alteração");
    store
      .getState()
      .commit({ house: inserted.house, label: "Inserir", scene: null });
    const [created] = store.getState().house.objects;
    if (!created) throw new Error("sem objeto");
    store.getState().select({ kind: "object", objectId: created.id });

    const back = undo(store.getState().history);
    if (!back) throw new Error("sem passo para desfazer");
    store.getState().travel({ history: back, scene: null });
    expect(store.getState().selection).toBeNull();
    expect(store.getState().house.objects).toEqual([]);

    const forward = redo(store.getState().history);
    if (!forward) throw new Error("sem passo para refazer");
    store.getState().travel({ history: forward, scene: null });
    expect(store.getState().selection).toBeNull();
    expect(store.getState().house.objects).toHaveLength(1);
  });

  it("desfazer mantém a seleção quando o objeto continua existindo", () => {
    const store = createEditorStore(FURNISHED);
    const renamed = proposeEdit(FURNISHED, {
      type: "object-name",
      objectId: first.id,
      name: "Outro",
    });
    if (!renamed.ok || renamed.unchanged) throw new Error("sem alteração");
    store
      .getState()
      .commit({ house: renamed.house, label: "Renomear", scene: null });
    store.getState().select(target);
    const back = undo(store.getState().history);
    if (!back) throw new Error("sem passo para desfazer");
    store.getState().travel({ history: back, scene: null });
    expect(store.getState().selection).toEqual(target);
  });

  it("abrir outra casa limpa a seleção do objeto", () => {
    const store = createEditorStore(FURNISHED);
    store.getState().select(target);
    store.getState().openHouse(F);
    expect(store.getState().selection).toBeNull();
  });
});
