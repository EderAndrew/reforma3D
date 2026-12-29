import type { House } from "@repo/editor/house";
import { describe, expect, it } from "vitest";

import {
  createSaveQueue,
  type HouseStorage,
  type SaveStatus,
  type StorageWrite,
} from "./save-queue";

/** Cada transição de `SaveStatus` (data-model.md), com armazenamento falso (EC-73, FR-130 a FR-135, FR-138, EC-46, EC-47). */

/** O fila só passa a casa adiante: o texto de teste é o próprio nome. */
const houseOf = (name: string) => ({ name }) as unknown as House;
const textOf = (house: House) => (house as unknown as { name: string }).name;

interface Call {
  readonly text: string;
  readonly expected: number | null | "any";
  readonly answer: (result: StorageWrite | Error) => void;
}

/** As gravações ficam à espera: o teste decide quando e como cada uma termina. */
function fakeStorage() {
  const calls: Call[] = [];
  const storage: HouseStorage = {
    write: (text, expected) =>
      new Promise<StorageWrite>((resolve, reject) => {
        calls.push({
          text,
          expected,
          answer: (result) => {
            if (result instanceof Error) reject(result);
            else resolve(result);
          },
        });
      }),
  };
  return { storage, calls };
}

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function setup(
  options: {
    status?: "unchanged" | "saved" | "disabled";
    revision?: number | null;
    textOf?: (house: House) => string | null;
  } = {},
) {
  const { storage, calls } = fakeStorage();
  const seen: SaveStatus[] = [];
  const queue = createSaveQueue({
    storage,
    textOf: options.textOf ?? textOf,
    status: options.status ?? "unchanged",
    revision: options.revision ?? null,
  });
  queue.subscribe(() => seen.push(queue.status()));
  const ok = (index: number, revision: number) =>
    calls[index]?.answer({ ok: true, revision });
  return { queue, calls, seen, ok };
}

describe("createSaveQueue", () => {
  it("começa sem mudanças e não grava nada sozinha", async () => {
    const { queue, calls } = setup();
    await settle();
    expect(queue.status()).toBe("unchanged");
    expect(calls).toHaveLength(0);
  });

  it("uma alteração passa por não salva, salvando e salva", async () => {
    const { queue, calls, seen, ok } = setup();
    queue.change(houseOf("a"));
    expect(queue.status()).toBe("unsaved");
    await settle();
    expect(queue.status()).toBe("saving");
    expect(calls.map(({ text, expected }) => [text, expected])).toEqual([
      ["a", null],
    ]);
    ok(0, 1);
    await settle();
    expect(queue.status()).toBe("saved");
    expect(seen).toEqual(["unsaved", "saving", "saved"]);
  });

  it("alterações no mesmo instante viram uma só gravação, com a mais nova", async () => {
    const { calls, queue } = setup();
    queue.change(houseOf("a"));
    queue.change(houseOf("b"));
    queue.change(houseOf("c"));
    await settle();
    expect(calls.map(({ text }) => text)).toEqual(["c"]);
  });

  it("grava uma de cada vez, e só o estado mais novo espera (FR-133)", async () => {
    const { calls, queue, ok } = setup();
    queue.change(houseOf("a"));
    await settle();
    queue.change(houseOf("b"));
    queue.change(houseOf("c"));
    await settle();
    expect(calls).toHaveLength(1);
    expect(queue.status()).toBe("saving");

    ok(0, 1);
    await settle();
    expect(calls.map(({ text, expected }) => [text, expected])).toEqual([
      ["a", null],
      ["c", 1],
    ]);
    expect(queue.status()).toBe("saving");

    ok(1, 2);
    await settle();
    expect(queue.status()).toBe("saved");
    expect(calls).toHaveLength(2);
  });

  it("depois de salva, outra alteração grava de novo com a revisão conhecida", async () => {
    const { calls, queue, ok } = setup({ status: "saved", revision: 7 });
    queue.change(houseOf("a"));
    await settle();
    expect(calls[0]?.expected).toBe(7);
    ok(0, 8);
    await settle();
    queue.change(houseOf("b"));
    await settle();
    expect(calls[1]?.expected).toBe(8);
  });

  describe("falha", () => {
    it("fica falhou, guarda o estado e tenta de novo a pedido (FR-135)", async () => {
      const { calls, queue, ok } = setup();
      queue.change(houseOf("a"));
      await settle();
      calls[0]?.answer({ ok: false, reason: "failed" });
      await settle();
      expect(queue.status()).toBe("failed");

      queue.retry();
      await settle();
      expect(queue.status()).toBe("saving");
      expect(calls.map(({ text, expected }) => [text, expected])).toEqual([
        ["a", null],
        ["a", null],
      ]);
      ok(1, 1);
      await settle();
      expect(queue.status()).toBe("saved");
    });

    it("a próxima alteração também tenta, com o estado mais novo", async () => {
      const { calls, queue } = setup();
      queue.change(houseOf("a"));
      await settle();
      calls[0]?.answer({ ok: false, reason: "failed" });
      await settle();
      queue.change(houseOf("b"));
      await settle();
      expect(queue.status()).toBe("saving");
      expect(calls[1]?.text).toBe("b");
    });

    it("com alteração mais nova esperando, falha e guarda só a mais nova", async () => {
      const { calls, queue } = setup();
      queue.change(houseOf("a"));
      await settle();
      queue.change(houseOf("b"));
      queue.change(houseOf("c"));
      calls[0]?.answer({ ok: false, reason: "failed" });
      await settle();
      expect(queue.status()).toBe("failed");
      expect(calls).toHaveLength(1);
      queue.retry();
      await settle();
      expect(calls[1]?.text).toBe("c");
    });

    it("uma exceção do armazenamento é falha, e não erro solto", async () => {
      const { calls, queue } = setup();
      queue.change(houseOf("a"));
      await settle();
      calls[0]?.answer(new Error("QuotaExceededError"));
      await settle();
      expect(queue.status()).toBe("failed");
    });

    it("um texto que não pode ser gerado é falha, sem tocar no armazenamento", async () => {
      const { calls, queue } = setup({ textOf: () => null });
      queue.change(houseOf("a"));
      await settle();
      expect(queue.status()).toBe("failed");
      expect(calls).toHaveLength(0);
    });

    it("tentar de novo fora da falha não faz nada", async () => {
      const { calls, queue } = setup({ status: "saved", revision: 1 });
      queue.retry();
      await settle();
      expect(queue.status()).toBe("saved");
      expect(calls).toHaveLength(0);
    });
  });

  describe("dado guardado danificado (FR-133, EC-73, H08)", () => {
    it("desliga a gravação em vez de acusar outra aba, e nenhuma alteração a religa", async () => {
      const { queue, calls } = setup({ status: "saved", revision: 3 });
      queue.change(houseOf("a"));
      await settle();
      queue.change(houseOf("b"));
      calls[0]?.answer({ ok: false, reason: "damaged" });
      await settle();
      expect(queue.status()).toBe("disabled");
      queue.change(houseOf("c"));
      queue.retry();
      queue.keepThis();
      await settle();
      expect(queue.status()).toBe("disabled");
      expect(calls).toHaveLength(1);
    });
  });

  describe("outra aba (EC-46, EC-47)", () => {
    async function conflicted() {
      const context = setup({ status: "saved", revision: 3 });
      context.queue.change(houseOf("a"));
      await settle();
      context.calls[0]?.answer({ ok: false, reason: "conflict" });
      await settle();
      return context;
    }

    it("um conflito para tudo: nenhuma gravação nova até a pessoa escolher", async () => {
      const { queue, calls } = await conflicted();
      expect(queue.status()).toBe("other-tab");
      queue.change(houseOf("b"));
      queue.retry();
      await settle();
      expect(queue.status()).toBe("other-tab");
      expect(calls).toHaveLength(1);
    });

    it("em andamento, uma gravação mais nova esperando não é enviada depois do conflito", async () => {
      const { calls, queue } = setup({ status: "saved", revision: 3 });
      queue.change(houseOf("a"));
      await settle();
      queue.change(houseOf("b"));
      calls[0]?.answer({ ok: false, reason: "conflict" });
      await settle();
      expect(calls).toHaveLength(1);
      expect(queue.status()).toBe("other-tab");
    });

    it('"Manter esta" grava por cima, o estado mais novo, por escolha explícita', async () => {
      const { queue, calls, ok } = await conflicted();
      queue.change(houseOf("b"));
      queue.keepThis();
      await settle();
      expect(queue.status()).toBe("saving");
      expect(calls[1]).toMatchObject({ text: "b", expected: "any" });
      ok(1, 9);
      await settle();
      expect(queue.status()).toBe("saved");
      queue.change(houseOf("c"));
      await settle();
      expect(calls[2]).toMatchObject({ text: "c", expected: 9 });
    });

    it('"Manter esta" sem alteração nova grava a que foi recusada', async () => {
      const { queue, calls } = await conflicted();
      queue.keepThis();
      await settle();
      expect(calls[1]).toMatchObject({ text: "a", expected: "any" });
    });

    it('"Manter esta" só vale no conflito', async () => {
      const { queue, calls } = setup({ status: "saved", revision: 1 });
      queue.keepThis();
      await settle();
      expect(calls).toHaveLength(0);
    });
  });

  describe("gravação desligada (EC-73)", () => {
    it("nenhuma alteração, nova tentativa ou 'manter esta' a religa", async () => {
      const { queue, calls, seen } = setup({ status: "disabled" });
      for (let index = 0; index < 5; index += 1)
        queue.change(houseOf(String(index)));
      queue.retry();
      queue.keepThis();
      await settle();
      expect(queue.status()).toBe("disabled");
      expect(calls).toHaveLength(0);
      expect(seen).toEqual([]);
    });

    it("só 'recomeçar' a tira desse estado", async () => {
      const { queue, calls } = setup({ status: "disabled" });
      queue.restart({ status: "unchanged", revision: null });
      expect(queue.status()).toBe("unchanged");
      queue.change(houseOf("a"));
      await settle();
      expect(calls).toHaveLength(1);
    });

    it("desligar durante uma gravação ignora o resultado dela", async () => {
      const { queue, ok } = setup();
      queue.change(houseOf("a"));
      await settle();
      queue.disable();
      expect(queue.status()).toBe("disabled");
      ok(0, 1);
      await settle();
      expect(queue.status()).toBe("disabled");
    });
  });

  describe("recomeçar (abrir outra casa, apagar)", () => {
    it("descarta o que esperava, e o resultado de uma gravação antiga não vale", async () => {
      const { queue, calls, ok } = setup();
      queue.change(houseOf("a"));
      await settle();
      queue.change(houseOf("b"));
      queue.restart({ status: "unchanged", revision: null });
      expect(queue.status()).toBe("unchanged");
      ok(0, 1);
      await settle();
      expect(queue.status()).toBe("unchanged");
      expect(calls).toHaveLength(1);
      queue.change(houseOf("c"));
      await settle();
      expect(calls[1]).toMatchObject({ text: "c", expected: null });
    });

    it("aceita recomeçar já salva, com a revisão do que foi aberto", async () => {
      const { queue, calls } = setup();
      queue.restart({ status: "saved", revision: 12 });
      expect(queue.status()).toBe("saved");
      queue.change(houseOf("a"));
      await settle();
      expect(calls[0]?.expected).toBe(12);
    });
  });

  describe("recomeçar com uma casa ainda não gravada (trocar de casa, FR-142, FR-145)", () => {
    it("falhou: guarda a casa nova, mantém a revisão e 'Tentar de novo' a grava por cima da anterior (EC-71)", async () => {
      const { queue, calls, ok } = setup({ status: "saved", revision: 7 });
      queue.restart({ status: "failed", house: houseOf("nova") });
      expect(queue.status()).toBe("failed");
      expect(queue.revision()).toBe(7);
      expect(calls).toHaveLength(0);
      queue.retry();
      await settle();
      expect(calls[0]).toMatchObject({ text: "nova", expected: 7 });
      ok(0, 8);
      await settle();
      expect(queue.status()).toBe("saved");
    });

    it("outra aba: guarda a casa atual, e 'Manter esta' a grava por cima (EC-46)", async () => {
      const { queue, calls, ok } = setup({ status: "saved", revision: 7 });
      queue.restart({ status: "other-tab", house: houseOf("atual") });
      expect(queue.status()).toBe("other-tab");
      queue.keepThis();
      await settle();
      expect(calls[0]).toMatchObject({ text: "atual", expected: "any" });
      ok(0, 9);
      await settle();
      expect(queue.status()).toBe("saved");
    });

    it("descarta o que esperava e uma gravação antiga em andamento deixa de valer", async () => {
      const { queue, calls, ok } = setup({ status: "saved", revision: 1 });
      queue.change(houseOf("velha"));
      await settle();
      queue.restart({ status: "failed", house: houseOf("nova") });
      ok(0, 2);
      await settle();
      expect(queue.status()).toBe("failed");
      expect(queue.revision()).toBe(1);
      expect(calls).toHaveLength(1);
    });
  });

  describe("esperar a fila parar (whenIdle)", () => {
    it("já parada: resolve de imediato", async () => {
      const { queue } = setup({ status: "saved", revision: 3 });
      await expect(queue.whenIdle()).resolves.toBeUndefined();
    });

    it("com uma gravação em andamento, só resolve depois dela, com a revisão nova", async () => {
      const { queue, ok } = setup({ status: "saved", revision: 3 });
      queue.change(houseOf("a"));
      let idle = false;
      const waited = queue.whenIdle().then(() => {
        idle = true;
      });
      await settle();
      expect(idle).toBe(false);
      expect(queue.status()).toBe("saving");
      ok(0, 4);
      await waited;
      expect(idle).toBe(true);
      expect(queue.revision()).toBe(4);
    });

    it("espera também as gravações que se acumularam durante a primeira", async () => {
      const { queue, calls, ok } = setup({ status: "saved", revision: 1 });
      queue.change(houseOf("a"));
      await settle();
      queue.change(houseOf("b"));
      const waited = queue.whenIdle();
      ok(0, 2);
      await settle();
      expect(queue.status()).toBe("saving");
      ok(1, 3);
      await waited;
      expect(calls).toHaveLength(2);
      expect(queue.revision()).toBe(3);
    });

    it("termina também quando a gravação falha ou dá conflito", async () => {
      const failing = setup({ status: "saved", revision: 1 });
      failing.queue.change(houseOf("a"));
      const failed = failing.queue.whenIdle();
      await settle();
      failing.calls[0]?.answer({ ok: false, reason: "failed" });
      await failed;
      expect(failing.queue.status()).toBe("failed");

      const conflicting = setup({ status: "saved", revision: 1 });
      conflicting.queue.change(houseOf("a"));
      const conflicted = conflicting.queue.whenIdle();
      await settle();
      conflicting.calls[0]?.answer({ ok: false, reason: "conflict" });
      await conflicted;
      expect(conflicting.queue.status()).toBe("other-tab");
    });
  });

  it("diz a última revisão gravada", async () => {
    const { queue, ok } = setup({ status: "saved", revision: 4 });
    expect(queue.revision()).toBe(4);
    queue.change(houseOf("a"));
    await settle();
    ok(0, 5);
    await settle();
    expect(queue.revision()).toBe(5);
  });

  it("quem se inscreve para de ser avisado ao sair", async () => {
    const { queue } = setup();
    const heard: SaveStatus[] = [];
    const stop = queue.subscribe(() => heard.push(queue.status()));
    queue.change(houseOf("a"));
    stop();
    await settle();
    expect(heard).toEqual(["unsaved"]);
  });
});

describe("casa grande demais para gravar (SPEC-007, A-10)", () => {
  it("diz a causa, não escreve, e volta a gravar quando a casa passa a caber", async () => {
    const { calls, queue } = setup({
      textOf: (house) => (textOf(house) === "grande" ? null : textOf(house)),
    });
    queue.change(houseOf("grande"));
    await settle();
    expect(queue.status()).toBe("failed");
    expect(queue.tooLarge()).toBe(true);
    expect(calls).toHaveLength(0);
    queue.change(houseOf("menor"));
    await settle();
    expect(queue.tooLarge()).toBe(false);
    expect(calls.map(({ text }) => text)).toEqual(["menor"]);
  });
});
