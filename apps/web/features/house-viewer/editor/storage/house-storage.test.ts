import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";

import {
  houseStorage,
  readStoredHouse,
  removeStoredHouse,
} from "./house-storage";

/** Grava direto no banco, como uma versão antiga do código ou um registro danificado deixaria. */
function putRaw(key: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("reforma3d", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("houses");
    };
    request.onerror = () => {
      reject(request.error ?? new Error("open"));
    };
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction("houses", "readwrite");
      transaction.objectStore("houses").put(value, key);
      transaction.oncomplete = () => {
        database.close();
        resolve();
      };
      transaction.onerror = () => {
        reject(transaction.error ?? new Error("put"));
      };
    };
  });
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

describe("houseStorage (ADR-0011, FR-138)", () => {
  it("grava, lê e recusa uma revisão que não é a conhecida", async () => {
    expect(await readStoredHouse()).toEqual({ kind: "none" });
    const first = await houseStorage.write("a", null);
    expect(first).toEqual({ ok: true, revision: 1 });
    expect(await readStoredHouse()).toEqual({
      kind: "found",
      revision: 1,
      text: "a",
    });
    expect(await houseStorage.write("b", null)).toEqual({
      ok: false,
      reason: "conflict",
    });
    expect(await houseStorage.write("b", 7)).toEqual({
      ok: false,
      reason: "conflict",
    });
    expect(await houseStorage.write("b", 1)).toEqual({ ok: true, revision: 2 });
    expect(await houseStorage.write("c", "any")).toEqual({
      ok: true,
      revision: 3,
    });
  });

  it("uma aba antiga não sobrescreve a casa criada em outra aba depois de apagar (P01)", async () => {
    // Aba A grava e fica parada sabendo a revisão 1.
    const tabA = await houseStorage.write("casa da aba A", null);
    expect(tabA.ok).toBe(true);
    const knownByA = tabA.ok ? tabA.revision : null;

    // Aba B apaga e cria outra casa.
    expect(await removeStoredHouse()).toBe(true);
    const tabB = await houseStorage.write("casa nova da aba B", null);
    expect(tabB.ok).toBe(true);

    // A aba A tenta gravar com a revisão que conhecia.
    expect(await houseStorage.write("casa velha da aba A", knownByA)).toEqual({
      ok: false,
      reason: "conflict",
    });
    expect(await readStoredHouse()).toMatchObject({
      kind: "found",
      text: "casa nova da aba B",
    });
  });

  it("a revisão nunca se repete depois de apagar, nem após várias gravações", async () => {
    const seen = new Set<number>();
    for (let round = 0; round < 3; round += 1) {
      let expected: number | null = null;
      for (let step = 0; step < 3; step += 1) {
        const result = await houseStorage.write(`r${String(round)}`, expected);
        if (!result.ok) throw new Error("gravação recusada");
        expect(seen.has(result.revision)).toBe(false);
        seen.add(result.revision);
        expected = result.revision;
      }
      expect(await removeStoredHouse()).toBe(true);
    }
  });

  it("continua a partir de um registro gravado antes do contador", async () => {
    await putRaw("current", { revision: 5, text: "antiga" });
    expect(await houseStorage.write("nova", 5)).toEqual({
      ok: true,
      revision: 6,
    });
    expect(await removeStoredHouse()).toBe(true);
    expect(await houseStorage.write("outra", null)).toEqual({
      ok: true,
      revision: 7,
    });
  });

  describe("registro danificado (H08, M03, M04)", () => {
    it.each([
      ["revisão ilegível", { revision: "3", text: "casa" }, "casa"],
      ["sem revisão", { text: "casa" }, "casa"],
      ["texto ilegível", { revision: 2, text: 42 }, '{"revision":2,"text":42}'],
      ["registro que não é objeto", "lixo", '"lixo"'],
    ])(
      "%s: a leitura diz danificado e entrega o que dá para baixar",
      async (_, value, kept) => {
        await putRaw("current", value);
        expect(await readStoredHouse()).toEqual({
          kind: "damaged",
          text: kept,
        });
      },
    );

    it("a gravação responde danificado, e não conflito, e não toca no registro", async () => {
      await putRaw("current", { revision: "3", text: "casa" });
      for (const expected of [null, 0, 3])
        expect(await houseStorage.write("nova", expected)).toEqual({
          ok: false,
          reason: "damaged",
        });
      expect(await readStoredHouse()).toEqual({
        kind: "damaged",
        text: "casa",
      });
    });

    it("só a escolha explícita grava por cima", async () => {
      await putRaw("current", { revision: "3", text: "casa" });
      expect(await houseStorage.write("nova", "any")).toEqual({
        ok: true,
        revision: 1,
      });
      expect(await readStoredHouse()).toEqual({
        kind: "found",
        revision: 1,
        text: "nova",
      });
    });

    it("uma revisão de outra aba continua sendo conflito", async () => {
      await putRaw("current", { revision: 4, text: "casa" });
      expect(await houseStorage.write("nova", 3)).toEqual({
        ok: false,
        reason: "conflict",
      });
    });
  });

  it("ignora um contador danificado sem recusar a gravação", async () => {
    await putRaw("current", { revision: 2, text: "casa" });
    await putRaw("revision-counter", "x");
    expect(await houseStorage.write("nova", 2)).toEqual({
      ok: true,
      revision: 3,
    });
  });
});
