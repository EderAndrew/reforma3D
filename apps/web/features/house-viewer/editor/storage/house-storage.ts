import type {
  ExpectedRevision,
  HouseStorage,
  StorageWrite,
} from "./save-queue";

/**
 * A casa no navegador (SPEC-004, contracts/house-file.md § No navegador, ADR-0011), pela API nativa do IndexedDB: banco
 * `reforma3d`, versão 1, depósito `houses`, chave `current`, registro `{ revision, text }`. A chave `revision-counter`
 * guarda a maior revisão já usada e não é apagada com a casa, para que uma revisão nunca se repita (P01). Cada operação
 * abre e fecha a sua conexão. Uma gravação só é de sucesso quando a transação termina (`complete`), nunca antes (FR-138). Tudo o que
 * se lê é não confiável: quem chama passa o texto por `readHouse`.
 */

const DATABASE = "reforma3d";
const STORE = "houses";
const KEY = "current";
const COUNTER_KEY = "revision-counter";

export type StoredRead =
  /** Nunca houve gravação (ou foi apagada). */
  | { readonly kind: "none" }
  | { readonly kind: "found"; readonly revision: number; readonly text: string }
  /**
   * Há um registro, mas a revisão ou o texto não se leem (H08). `text` é o que dá para baixar: o texto guardado ou, se
   * nem ele se lê, o registro inteiro como JSON. Nunca é apresentado como a casa da pessoa (FR-132, FR-133).
   */
  | { readonly kind: "damaged"; readonly text: string }
  /** O armazenamento não existe ou não respondeu. Nada será guardado. */
  | { readonly kind: "unavailable" };

const isAvailable = () => typeof indexedDB !== "undefined";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DATABASE, 1);
    } catch (error) {
      reject(error instanceof Error ? error : new Error("indexeddb"));
      return;
    }
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE))
        request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error("indexeddb"));
    };
    request.onblocked = () => {
      reject(new Error("indexeddb-blocked"));
    };
  });
}

/** Roda `work` em uma transação e só resolve quando ela termina. Fecha a conexão sempre. */
async function inTransaction<Result>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore, finish: (result: Result) => void) => void,
): Promise<Result> {
  const database = await openDatabase();
  try {
    return await new Promise<Result>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      let outcome: { readonly value: Result } | null = null;
      transaction.oncomplete = () => {
        if (outcome) resolve(outcome.value);
        else reject(new Error("indexeddb-no-result"));
      };
      transaction.onerror = () => {
        reject(transaction.error ?? new Error("indexeddb"));
      };
      transaction.onabort = () => {
        reject(transaction.error ?? new Error("indexeddb-aborted"));
      };
      work(transaction.objectStore(STORE), (value) => {
        outcome = { value };
      });
    });
  } finally {
    database.close();
  }
}

const requestOf = <Value>(request: IDBRequest<Value>): Promise<Value> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error("indexeddb"));
    };
  });

/** O que o registro guarda, sem confiar no formato: o que não se lê vira `null`. */
function recordOf(value: unknown): {
  revision: number | null;
  text: string | null;
} {
  if (typeof value !== "object" || value === null)
    return { revision: null, text: null };
  const { revision, text } = value as Record<string, unknown>;
  return {
    revision:
      typeof revision === "number" && Number.isSafeInteger(revision)
        ? revision
        : null,
    text: typeof text === "string" ? text : null,
  };
}

/** Um registro que existe, mas não se lê por inteiro: nem conflito com outra aba, nem casa a abrir (H08, M03). */
const isDamaged = (record: {
  revision: number | null;
  text: string | null;
}): boolean => record.revision === null || record.text === null;

/** O que baixar de um registro danificado, para a pessoa não perder o dado (M04). Nunca lança. */
function keptTextOf(value: unknown, text: string | null): string {
  if (text !== null) return text;
  try {
    return JSON.stringify(value);
  } catch {
    return "";
  }
}

/** O contador, sem confiar no formato: um valor estranho é ignorado, e vale a revisão do registro. */
const counterOf = (value: unknown): number | null =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0
    ? value
    : null;

/** A casa gravada, sem interpretá-la. Não lança: qualquer falha é `unavailable`. */
export async function readStoredHouse(): Promise<StoredRead> {
  if (!isAvailable()) return { kind: "unavailable" };
  try {
    return await inTransaction<StoredRead>("readonly", (store, finish) => {
      requestOf(store.get(KEY)).then(
        (value) => {
          if (value === undefined) finish({ kind: "none" });
          else {
            const record = recordOf(value);
            if (record.revision === null || record.text === null)
              finish({ kind: "damaged", text: keptTextOf(value, record.text) });
            else
              finish({
                kind: "found",
                revision: record.revision,
                text: record.text,
              });
          }
        },
        () => {
          // O erro da requisição aborta a transação, que rejeita.
        },
      );
    });
  } catch {
    return { kind: "unavailable" };
  }
}

/** Apaga a casa gravada. `true` só quando a transação terminou. */
export async function removeStoredHouse(): Promise<boolean> {
  if (!isAvailable()) return false;
  try {
    return await inTransaction<boolean>("readwrite", (store, finish) => {
      store.delete(KEY);
      finish(true);
    });
  } catch {
    return false;
  }
}

/**
 * Grava conferindo, na mesma transação, que a revisão ainda é a conhecida: se outra aba gravou, nada é sobrescrito
 * (R-11, ADR-0011). Um registro danificado responde `damaged`, e não `conflict`. `"any"` é a escolha explícita de
 * gravar por cima, inclusive de um registro danificado.
 */
export const houseStorage: HouseStorage = {
  async write(text: string, expected: ExpectedRevision): Promise<StorageWrite> {
    if (!isAvailable()) return { ok: false, reason: "failed" };
    try {
      return await inTransaction<StorageWrite>("readwrite", (store, finish) => {
        Promise.all([
          requestOf(store.get(KEY)),
          requestOf(store.get(COUNTER_KEY)),
        ]).then(
          ([value, counter]) => {
            const current = value === undefined ? null : recordOf(value);
            const knownRevision = current === null ? null : current.revision;
            // Um registro danificado não é de outra aba: só é substituído por escolha explícita (FR-133, H08).
            if (expected !== "any" && current !== null && isDamaged(current)) {
              finish({ ok: false, reason: "damaged" });
              return;
            }
            const matches =
              expected === "any" ||
              (current === null
                ? expected === null
                : expected !== null && knownRevision === expected);
            if (!matches) {
              finish({ ok: false, reason: "conflict" });
              return;
            }
            // A maior revisão já usada, mesmo de uma casa apagada: uma aba antiga nunca reencontra a sua (P01).
            const revision =
              Math.max(knownRevision ?? 0, counterOf(counter) ?? 0) + 1;
            try {
              store.put({ revision, text }, KEY);
              store.put(revision, COUNTER_KEY);
              finish({ ok: true, revision });
            } catch {
              // `put` pode lançar na hora (cota, dado que não se copia): a transação aborta e a gravação falha.
              store.transaction.abort();
            }
          },
          () => {
            // O erro da requisição aborta a transação, que rejeita.
          },
        );
      });
    } catch {
      return { ok: false, reason: "failed" };
    }
  },
};
