import { openHouse } from "@repo/editor/house";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { buildHouseScene } from "@repo/renderer/house-scene";
import { describe, expect, it, vi } from "vitest";

import { forbiddenWordsIn } from "../review-texts";

import { applyField, confirmMeasure } from "./apply-field";
import { createEditorStore } from "./editor-store";
import { keyOf, type FieldTarget, type PendingValue } from "./pending-value";

const opened = openHouse(JSON.parse(JSON.stringify(referenceHouse.project)));
if (!opened.ok) throw new Error(opened.reason);
const { house } = opened;

const builder = () => Promise.resolve(buildHouseScene);

const fieldOf = (
  target: FieldTarget,
  text: string,
  historyLabel = "altura da parede",
): PendingValue => ({
  key: keyOf(target),
  target,
  rank: 1,
  text,
  label: "Altura",
  where: "Parede",
  historyLabel,
});

const height = (text: string) =>
  fieldOf({ type: "wall-size", wallId: "middle", field: "height" }, text);

function setup(value: PendingValue) {
  const store = createEditorStore(house);
  store.getState().setPending(value);
  const announce = vi.fn();
  return { store, announce };
}

describe("applyField: o valor digitado vira uma alteração (FR-045, FR-080)", () => {
  it("aplica 3,00: casa, cena e histórico mudam juntos, o campo deixa de estar pendente e a mudança é anunciada", async () => {
    const value = height("3,00");
    const { store, announce } = setup(value);
    expect(await applyField(store, value, announce, builder)).toBe(true);
    const state = store.getState();
    expect(
      state.house.project.walls.find(({ id }) => id === "middle")?.height,
    ).toEqual({ value: 3000, source: "user", status: "unconfirmed" });
    expect(state.history.past.map(({ label }) => label)).toEqual([
      "altura da parede",
    ]);
    expect(state.pending).toEqual({});
    expect(announce).toHaveBeenCalledOnce();
    expect(announce).toHaveBeenCalledWith(
      "Mudança aplicada. Esta medida ainda não foi revisada.",
    );
  });

  it("aceita vírgula e ponto, e espaços nas pontas", async () => {
    for (const text of ["3,00", "3.00", " 3 "]) {
      const value = height(text);
      const { store, announce } = setup(value);
      expect(await applyField(store, value, announce, builder)).toBe(true);
    }
  });

  it("o mesmo valor não é alteração: nada entra no histórico, e o campo deixa de estar pendente", async () => {
    const value = height("2,70");
    const { store, announce } = setup(value);
    expect(await applyField(store, value, announce, builder)).toBe(true);
    expect(store.getState().history.past).toEqual([]);
    expect(store.getState().pending).toEqual({});
    expect(announce).toHaveBeenCalledWith("Nada mudou: a medida já é esta.");
  });

  it("texto que não é um valor em metros não chega à validação nem à cena, e o texto fica", async () => {
    for (const text of ["", "abc", "-1", "2e3", "2,7501", "1.234,5"]) {
      const value = height(text);
      const { store, announce } = setup(value);
      const load = vi.fn(builder);
      expect(await applyField(store, value, announce, load)).toBe(false);
      expect(load).not.toHaveBeenCalled();
      expect(store.getState().house).toBe(house);
      expect(store.getState().pending[value.key]).toMatchObject({
        text,
        message:
          "Digite só números, como 2,75, com até 3 casas. Nada foi alterado.",
      });
      expect(announce).not.toHaveBeenCalled();
    }
  });

  it("fora da faixa: diz os limites em metros, e o valor digitado fica (FR-046)", async () => {
    const value = height("0,05");
    const { store, announce } = setup(value);
    expect(await applyField(store, value, announce, builder)).toBe(false);
    expect(store.getState().pending[value.key]).toMatchObject({
      text: "0,05",
      message:
        "Use um valor entre 0,10\u00a0m e 10,00\u00a0m. Nada foi alterado.",
    });
    expect(store.getState().history.past).toEqual([]);
  });

  it("recusada pela casa: nada muda, e o valor e o motivo ficam ligados ao campo", async () => {
    // A porta da frente tem 2,10 m: a parede `south` não pode ter 2,00 m.
    const value = fieldOf(
      { type: "wall-size", wallId: "south", field: "height" },
      "2,00",
    );
    const { store, announce } = setup(value);
    expect(await applyField(store, value, announce, builder)).toBe(false);
    expect(store.getState().house).toBe(house);
    expect(store.getState().history.past).toEqual([]);
    expect(store.getState().pending[value.key]?.text).toBe("2,00");
    expect(store.getState().pending[value.key]?.message).toBeTruthy();
    expect(announce).not.toHaveBeenCalled();
  });

  it("não inventa campo que já saiu da casa: a recusa também fica no campo", async () => {
    const value = fieldOf(
      { type: "wall-size", wallId: "nowhere", field: "height" },
      "3",
    );
    const { store, announce } = setup(value);
    expect(await applyField(store, value, announce, builder)).toBe(false);
    expect(store.getState().pending[value.key]?.message).toBeTruthy();
  });

  it("os textos de recusa não usam palavras proibidas", async () => {
    const messages: string[] = [];
    for (const [target, text] of [
      [{ type: "wall-size", wallId: "middle", field: "height" }, "x"],
      [{ type: "wall-size", wallId: "middle", field: "height" }, "0,05"],
      [{ type: "wall-size", wallId: "south", field: "height" }, "2"],
    ] as const) {
      const value = fieldOf(target, text);
      const { store, announce } = setup(value);
      await applyField(store, value, announce, builder);
      messages.push(store.getState().pending[value.key]?.message ?? "");
    }
    expect(messages.every(Boolean)).toBe(true);
    expect(forbiddenWordsIn(messages.join(" "))).toEqual([]);
  });

  it("o que a pessoa digita enquanto a cena é gerada continua no campo", async () => {
    const value = height("3,00");
    const { store, announce } = setup(value);
    const slow = () => {
      store.getState().setPending({ ...value, text: "3,10" });
      return builder();
    };
    expect(await applyField(store, value, announce, slow)).toBe(true);
    expect(store.getState().pending[value.key]?.text).toBe("3,10");
  });

  it("uma cota: muda só o valor informado, sem gerar cena, e diz que passou a divergir", async () => {
    const value = fieldOf(
      { type: "dimension-value", dimensionId: "bedroom-width" },
      "4,05",
      "cota do Quarto",
    );
    const { store, announce } = setup(value);
    const load = vi.fn(builder);
    expect(await applyField(store, value, announce, load)).toBe(true);
    expect(load).not.toHaveBeenCalled();
    expect(store.getState().scene).toBeNull();
    expect(announce).toHaveBeenCalledWith(
      "Mudança aplicada. Esta medida ainda não foi revisada. Quarto agora difere do desenho em 0,05 m.",
    );
  });
});

describe("confirmMeasure: marcar como revisada (FR-071, FR-076)", () => {
  const item = {
    ref: { entity: "wall", id: "middle", field: "height" },
    shown: 3000,
  } as const;

  async function unreviewedStore() {
    const value = height("3,00");
    const { store, announce } = setup(value);
    await applyField(store, value, announce, builder);
    return store;
  }

  it("só a situação muda: o valor, a origem e a cena ficam, e é um passo próprio do histórico", async () => {
    const store = await unreviewedStore();
    const before = store.getState();
    const announce = vi.fn();
    expect(
      await confirmMeasure(store, item, "altura da parede", announce),
    ).toBeNull();
    const state = store.getState();
    expect(
      state.house.project.walls.find(({ id }) => id === "middle")?.height,
    ).toEqual({ value: 3000, source: "user", status: "confirmed" });
    expect(state.sceneVersion).toBe(before.sceneVersion);
    expect(state.history.past).toHaveLength(before.history.past.length + 1);
    expect(announce).toHaveBeenCalledWith("Medida marcada como revisada.");
  });

  it("um valor que mudou desde que foi mostrado recusa, sem mudar nada", async () => {
    const store = await unreviewedStore();
    const before = store.getState().house;
    const announce = vi.fn();
    expect(
      await confirmMeasure(store, { ...item, shown: 2900 }, "altura", announce),
    ).toBe("O valor mudou desde que foi mostrado. Confira e marque de novo.");
    expect(store.getState().house).toBe(before);
    expect(announce).not.toHaveBeenCalled();
  });

  it("uma medida já revisada recusa do mesmo jeito", async () => {
    const store = createEditorStore(house);
    const result = await confirmMeasure(
      store,
      { ...item, shown: 2700 },
      "altura",
      vi.fn(),
    );
    expect(result).toBe(
      "O valor mudou desde que foi mostrado. Confira e marque de novo.",
    );
    expect(store.getState().history.past).toEqual([]);
  });
});

describe("applyField: nomes e posição (FR-064, FR-100, FR-109)", () => {
  const roomName = (text: string) =>
    fieldOf({ type: "room-name", roomId: "living" }, text, "nome do ambiente");
  const projectName = (text: string) =>
    fieldOf({ type: "project-name" }, text, "nome do projeto");

  it("renomeia o ambiente sem gerar a cena, e anuncia", async () => {
    const value = roomName("Sala");
    const { store, announce } = setup(value);
    const load = vi.fn(builder);
    expect(await applyField(store, value, announce, load)).toBe(true);
    const state = store.getState();
    expect(
      state.house.project.rooms.find(({ id }) => id === "living")?.name,
    ).toBe("Sala");
    expect(load).not.toHaveBeenCalled();
    expect(state.sceneVersion).toBe(0);
    expect(state.history.past.map(({ label }) => label)).toEqual([
      "nome do ambiente",
    ]);
    expect(state.history.present.project.rooms[0]?.name).toBe("Sala");
    expect(state.pending).toEqual({});
    expect(announce).toHaveBeenCalledWith("Nome alterado.");
  });

  it("nome vazio: recusado com o motivo, e o texto fica no campo", async () => {
    const value = projectName("   ");
    const { store, announce } = setup(value);
    expect(await applyField(store, value, announce)).toBe(false);
    expect(store.getState().pending[value.key]).toMatchObject({
      text: "   ",
      message: "Digite um nome de 1 a 100 caracteres. Nada foi alterado.",
    });
    expect(store.getState().history.past).toEqual([]);
  });

  it("o mesmo nome não é alteração, e o nome do projeto muda só ele", async () => {
    const same = projectName(house.project.name);
    const first = setup(same);
    expect(await applyField(first.store, same, first.announce)).toBe(true);
    expect(first.store.getState().history.past).toEqual([]);
    expect(first.announce).toHaveBeenCalledWith(
      "Nada mudou: o nome já é este.",
    );

    const next = projectName("Reforma da casa");
    const second = setup(next);
    expect(await applyField(second.store, next, second.announce)).toBe(true);
    expect(second.store.getState().house.project).toEqual({
      ...house.project,
      name: "Reforma da casa",
    });
    expect(second.store.getState().history.past).toHaveLength(1);
  });

  it("a distância até o canto move a abertura, com cena nova, e uma ligação trocada é recusada", async () => {
    const gap = (text: string) =>
      fieldOf(
        { type: "opening-gap", openingId: "bedroom-door" },
        text,
        "posição",
      );
    const moved = gap("0,60");
    const ok = setup(moved);
    expect(await applyField(ok.store, moved, ok.announce, builder)).toBe(true);
    expect(ok.store.getState().sceneVersion).toBe(1);
    expect(
      ok.store
        .getState()
        .house.project.openings.find(({ id }) => id === "bedroom-door")?.offset
        .value,
    ).toBe(675);

    const relinked = gap("5,00");
    const refused = setup(relinked);
    expect(
      await applyField(refused.store, relinked, refused.announce, builder),
    ).toBe(false);
    expect(refused.store.getState().pending[relinked.key]?.message).toBe(
      "Porta entre Sala de estar e Quarto passaria a ligar outros ambientes. Nada foi alterado.",
    );
    expect(refused.store.getState().house).toBe(house);
  });
});
