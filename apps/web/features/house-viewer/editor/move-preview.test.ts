import { type Edit, proposeEdit } from "@repo/editor/edits";
import { type House, openHouse } from "@repo/editor/house";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createMovePreview,
  type MoveInput,
  PREVIEW_DELAY_MS,
  SLOW_PREVIEW_MS,
} from "./move-preview";

/** Valores feitos à mão em specs/004-interactive-residential-editor/contracts/fixtures.md, E13. */

const opened = openHouse(referenceHouse.project);
if (!opened.ok) throw new Error(opened.reason);
const house: House = opened.house;

const middle: MoveInput = { wallId: "middle", side: "right", text: "0,10" };
const lengths = (
  clearances: readonly {
    roomId: string;
    opposite: { distanceMm: number } | null;
  }[],
) =>
  Object.fromEntries(
    clearances.map(({ roomId, opposite }) => [
      roomId,
      opposite && Math.round(opposite.distanceMm),
    ]),
  );

let current = house;
const counted = vi.fn(proposeEdit);
let clock = 0;

function make(slowBy = 0) {
  return createMovePreview({
    getHouse: () => current,
    now: () => (clock += slowBy),
    propose: counted,
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  current = house;
  counted.mockClear();
  clock = 0;
});
afterEach(() => {
  vi.useRealTimers();
});

describe("E13: o que a prévia mostra", () => {
  it("E1: quarto 4,00 → 3,90, lavanderia 1,90 → 1,80, sala e cozinha 5,90 → 6,00", () => {
    const preview = make();
    preview.input(middle);
    vi.advanceTimersByTime(PREVIEW_DELAY_MS);
    const state = preview.state();
    if (state.kind !== "ready") throw new Error(state.kind);
    expect(lengths(state.before)).toEqual({
      bedroom: 4000,
      laundry: 1900,
      living: 5900,
      kitchen: 5900,
    });
    expect(lengths(state.after)).toEqual({
      bedroom: 3900,
      laundry: 1800,
      living: 6000,
      kitchen: 6000,
    });
  });

  it("E2: south 0,20 para fora: quarto 3,50 → 3,70, sala até north 6,10 → 6,30", () => {
    const preview = make();
    preview.input({ wallId: "south", side: "right", text: "0,2" });
    preview.leave();
    const state = preview.state();
    if (state.kind !== "ready") throw new Error(state.kind);
    expect(lengths(state.before)).toMatchObject({
      bedroom: 3500,
      living: 6100,
    });
    expect(lengths(state.after)).toMatchObject({ bedroom: 3700, living: 6300 });
  });

  it("E3: bath-west 0,10 para o banheiro: banheiro 2,00 → 1,90, lavanderia 1,90 → 2,00", () => {
    const preview = make();
    preview.input({ wallId: "bath-west", side: "right", text: "0,10" });
    preview.leave();
    const state = preview.state();
    if (state.kind !== "ready") throw new Error(state.kind);
    expect(lengths(state.before)).toEqual({ bathroom: 2000, laundry: 1900 });
    expect(lengths(state.after)).toEqual({ bathroom: 1900, laundry: 2000 });
  });

  it.each([
    ["bath-west", "right", "1,50", "bath-door"],
    ["bath-west", "left", "1,60", "service-door"],
    ["middle", "right", "1,60", "service-door"],
    ["bedroom-north", "right", "3,20", "bedroom-window"],
  ] as const)(
    "E4 %s %s %s: a mesma recusa de aplicar, sem nenhuma distância",
    (wallId, side, text, opening) => {
      const preview = make();
      preview.input({ wallId, side, text });
      preview.leave();
      const state = preview.state();
      if (state.kind !== "refused") throw new Error(state.kind);
      expect(state).not.toHaveProperty("before");
      expect(state.rejection).toMatchObject({
        reason: "move-refused",
        by: { entity: "opening", id: opening },
      });
      const edit: Edit = {
        type: "move-wall",
        wallId,
        side,
        distanceMm: Number.parseFloat(text.replace(",", ".")) * 1000,
      };
      const applied = proposeEdit(house, edit);
      expect(applied.ok ? null : applied.rejection).toEqual(state.rejection);
    },
  );
});

describe("quando calcula (FR-107)", () => {
  it("nada antes de 500 ms, e depois, um cálculo", () => {
    const preview = make();
    preview.input(middle);
    expect(preview.state()).toEqual({ kind: "waiting" });
    vi.advanceTimersByTime(PREVIEW_DELAY_MS - 1);
    expect(counted).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(counted).toHaveBeenCalledTimes(1);
    expect(preview.state().kind).toBe("ready");
  });

  it("digitar de novo cancela o temporizador e recomeça a pausa", () => {
    const preview = make();
    preview.input({ ...middle, text: "0,1" });
    vi.advanceTimersByTime(400);
    preview.input({ ...middle, text: "0,12" });
    vi.advanceTimersByTime(400);
    expect(counted).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(counted).toHaveBeenCalledTimes(1);
    expect(counted.mock.calls[0]?.[1]).toMatchObject({ distanceMm: 120 });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("sair do campo calcula na hora, e a pausa não calcula de novo", () => {
    const preview = make();
    preview.input(middle);
    preview.leave();
    expect(counted).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(5000);
    expect(counted).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("textos diferentes com o mesmo valor são uma combinação, e há uma conta", () => {
    const preview = make();
    preview.input({ ...middle, text: "0,1" });
    vi.advanceTimersByTime(PREVIEW_DELAY_MS);
    for (const text of ["0.10", "0,100", " 0,1 "]) {
      preview.input({ ...middle, text });
      vi.advanceTimersByTime(PREVIEW_DELAY_MS);
      preview.leave();
    }
    expect(counted).toHaveBeenCalledTimes(1);
    expect(preview.state().kind).toBe("ready");
  });

  it.each(["", "abc", "0", "-1", "1e3", "1.234.5"])(
    "valor inválido %j: nenhuma prévia, nenhum cálculo",
    (text) => {
      const preview = make();
      preview.input({ ...middle, text });
      vi.advanceTimersByTime(PREVIEW_DELAY_MS * 2);
      preview.leave();
      expect(preview.state()).toEqual({ kind: "none" });
      expect(counted).not.toHaveBeenCalled();
    },
  );

  it("apagar o valor cancela a espera e apaga a prévia", () => {
    const preview = make();
    preview.input(middle);
    preview.input({ ...middle, text: "" });
    vi.advanceTimersByTime(PREVIEW_DELAY_MS * 2);
    expect(counted).not.toHaveBeenCalled();
    expect(preview.state()).toEqual({ kind: "none" });
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("EC-78: o que muda apaga a prévia", () => {
  it("outro lado, outra parede ou outro valor nunca mostram o resultado antigo", () => {
    const preview = make();
    preview.input(middle);
    preview.leave();
    expect(preview.state().kind).toBe("ready");
    preview.input({ ...middle, side: "left" });
    expect(preview.state()).toEqual({ kind: "waiting" });
    preview.input({ ...middle, wallId: "south" });
    expect(preview.state()).toEqual({ kind: "waiting" });
    preview.input({ ...middle, text: "0,20" });
    expect(preview.state()).toEqual({ kind: "waiting" });
  });

  it("repetir a combinação que está à vista não recalcula", () => {
    const preview = make();
    preview.input(middle);
    preview.leave();
    preview.input({ ...middle, text: "0.10" });
    preview.input(middle);
    expect(preview.state().kind).toBe("ready");
    expect(counted).toHaveBeenCalledTimes(1);
  });

  it("o projeto muda com a espera: o temporizador não calcula a casa antiga", () => {
    const preview = make();
    preview.input(middle);
    const edited = proposeEdit(house, {
      type: "wall-size",
      wallId: "south",
      field: "height",
      valueMm: 3000,
    });
    if (!edited.ok || edited.unchanged) throw new Error("edição");
    current = edited.house;
    preview.sync();
    vi.advanceTimersByTime(PREVIEW_DELAY_MS * 2);
    expect(counted).not.toHaveBeenCalled();
    expect(preview.state()).toEqual({ kind: "none" });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("o projeto muda com a prévia à vista: ela some na hora", () => {
    const preview = make();
    preview.input(middle);
    preview.leave();
    current = { ...house };
    preview.sync();
    expect(preview.state()).toEqual({ kind: "none" });
    expect(preview.take(middle)?.from).toBe(current);
  });
});

describe("modo lento (EC-79)", () => {
  it("liga quando o cálculo passa de 100 ms, e a pausa deixa de calcular", () => {
    const preview = make(SLOW_PREVIEW_MS + 1);
    preview.input(middle);
    preview.leave();
    expect(preview.isSlow()).toBe(true);
    preview.input({ ...middle, text: "0,2" });
    vi.advanceTimersByTime(PREVIEW_DELAY_MS * 4);
    expect(counted).toHaveBeenCalledTimes(1);
    expect(preview.state()).toEqual({ kind: "waiting" });
    expect(vi.getTimerCount()).toBe(0);
    preview.leave();
    expect(counted).toHaveBeenCalledTimes(2);
    expect(preview.state().kind).toBe("ready");
  });

  it("desliga quando um cálculo volta a ser rápido, e recomeça desligado ao abrir outro projeto", () => {
    let step = SLOW_PREVIEW_MS + 1;
    const preview = createMovePreview({
      getHouse: () => current,
      now: () => (clock += step),
      propose: counted,
    });
    preview.input(middle);
    preview.leave();
    expect(preview.isSlow()).toBe(true);
    step = 1;
    preview.input({ ...middle, text: "0,2" });
    preview.leave();
    expect(preview.isSlow()).toBe(false);
    step = SLOW_PREVIEW_MS + 1;
    preview.input({ ...middle, text: "0,3" });
    preview.leave();
    expect(preview.isSlow()).toBe(true);
    preview.reset();
    expect(preview.isSlow()).toBe(false);
    expect(preview.state()).toEqual({ kind: "none" });
  });

  it("100 ms exatos ainda não é lento", () => {
    const preview = make(SLOW_PREVIEW_MS);
    preview.input(middle);
    preview.leave();
    expect(preview.isSlow()).toBe(false);
  });
});

describe("aplicar aproveita a prévia (EC-80)", () => {
  it("com a combinação pronta, o resultado é o mesmo e não há outra conta", () => {
    const preview = make();
    preview.input(middle);
    vi.advanceTimersByTime(PREVIEW_DELAY_MS);
    const proposal = preview.take({ ...middle, text: "0.1" });
    expect(counted).toHaveBeenCalledTimes(1);
    expect(proposal?.from).toBe(house);
    expect(proposal?.result).toMatchObject({ ok: true, unchanged: false });
  });

  it("à espera, cancela a pausa e calcula uma vez", () => {
    const preview = make();
    preview.input(middle);
    const proposal = preview.take(middle);
    vi.advanceTimersByTime(PREVIEW_DELAY_MS * 2);
    expect(counted).toHaveBeenCalledTimes(1);
    expect(proposal?.result.ok).toBe(true);
  });

  it("de outra combinação, nunca devolve o resultado da prévia", () => {
    const preview = make();
    preview.input(middle);
    preview.leave();
    const other = preview.take({ ...middle, text: "0,2" });
    expect(counted).toHaveBeenCalledTimes(2);
    expect(counted.mock.calls[1]?.[1]).toMatchObject({ distanceMm: 200 });
    expect(other?.result.ok).toBe(true);
  });

  it("uma recusa também é aproveitada, e valor inválido não devolve nada", () => {
    const preview = make();
    const blocked = { wallId: "middle", side: "right", text: "1,6" } as const;
    preview.input(blocked);
    preview.leave();
    expect(preview.take(blocked)?.result).toMatchObject({ ok: false });
    expect(counted).toHaveBeenCalledTimes(1);
    expect(preview.take({ ...blocked, text: "x" })).toBeNull();
  });
});

describe("sair do campo não aplica nem toca em nada (FR-107, SC-029)", () => {
  it("a casa continua a mesma, sem aplicar", () => {
    const frozen = structuredClone(house.project);
    const preview = make();
    preview.input(middle);
    preview.leave();
    preview.leave();
    expect(current).toBe(house);
    expect(house.project).toEqual(frozen);
    expect(counted.mock.calls.every(([from]) => from === house)).toBe(true);
  });

  it("avisa quem acompanha a cada mudança de situação, e para de avisar ao sair", () => {
    const preview = make();
    const listener = vi.fn();
    const stop = preview.subscribe(listener);
    preview.input(middle);
    preview.leave();
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
    preview.input({ ...middle, text: "0,3" });
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
