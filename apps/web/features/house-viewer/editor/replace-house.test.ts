import { startHistory } from "@repo/editor/history";
import { openHouse, type House } from "@repo/editor/house";
import { writeHouse } from "@repo/editor/house-file";
import { furnishedHouse } from "@repo/furniture/fixtures";
import { lShapedRoom, rectangularRoom } from "@repo/geometry/fixtures/rooms";
import { buildHouseScene } from "@repo/renderer/house-scene";
import { describe, expect, it, vi } from "vitest";

import { createEditorStore } from "./editor-store";
import {
  continueWithoutSaving,
  prepareFromFile,
  prepareReplacement,
  replaceHouse,
} from "./replace-house";
import {
  createSaveQueue,
  type HouseStorage,
  type StorageWrite,
} from "./storage/save-queue";

/**
 * A troca de casa (SPEC-004, FR-141, FR-142, FR-144, FR-145, EC-46, EC-61, EC-71, EC-73, SC-027): validar, gerar a cena,
 * gravar e só então trocar. Cancelar, recusar e falhar em cada passo deixam casa, histórico e gravação como estavam.
 */

const clone = <Value>(value: Value): Value =>
  JSON.parse(JSON.stringify(value)) as Value;

function houseFrom(project: unknown, appearance?: unknown): House {
  const opened = openHouse(clone(project), appearance);
  if (!opened.ok) throw new Error("a casa de teste precisa abrir");
  return opened.house;
}

const current = houseFrom(rectangularRoom.project);
const roomId = lShapedRoom.project.rooms[0]?.id ?? "";
const incoming = houseFrom(lShapedRoom.project, {
  walls: [],
  floors: [{ roomId, color: "#dcbf9c" }],
});
const textOf = (house: House): string => {
  const written = writeHouse(house);
  if (!written.ok) throw new Error("a casa de teste precisa ser gravável");
  return written.text;
};
const fileText = textOf(incoming);

const realBuilder = () => Promise.resolve(buildHouseScene);

describe("prepareReplacement: validar e gerar a cena, sem mudar nada", () => {
  it("um arquivo válido volta idêntico, com as cores (FR-143)", async () => {
    const result = await prepareReplacement(
      { kind: "file", fileName: "casa.json", text: fileText },
      realBuilder,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(textOf(result.house)).toBe(fileText);
    expect(result.house.appearance.floors).toEqual([
      { roomId, color: "#dcbf9c" },
    ]);
  });

  it.each([
    ["texto que não é JSON", "isto não é um projeto", "not-a-house"],
    ["JSON de outra coisa", '{"hello":"world"}', "not-a-house"],
    [
      "versão que não abrimos",
      fileText.replace('"formatVersion":2', '"formatVersion":3'),
      "unsupported-version",
    ],
    ["passa do limite de caracteres", "x".repeat(2_097_153), "too-large"],
    [
      "campo a mais no envelope",
      fileText.replace(/^\{/, '{"extra":1,'),
      "problems",
    ],
    [
      "cor inválida na aparência",
      fileText.replace("#dcbf9c", "vermelho"),
      "problems",
    ],
    [
      "referência a ambiente que não existe",
      fileText.replace(`"roomId":"${roomId}"`, '"roomId":"nao-existe"'),
      "problems",
    ],
  ])("recusa %s", async (_name, text, kind) => {
    const result = await prepareReplacement(
      { kind: "file", fileName: "casa.json", text },
      realBuilder,
    );
    expect(result).toMatchObject({ ok: false, refusal: { kind } });
  });

  describe("objetos do arquivo recusados (EC-42, SEC-006)", () => {
    const withObjects = (objects: unknown[]): string => {
      const file = JSON.parse(fileText) as Record<string, unknown>;
      file.objects = objects;
      return JSON.stringify(file);
    };
    const good = furnishedHouse.objects.map(({ object }) => object);
    const refusalOf = async (text: string) => {
      const result = await prepareReplacement(
        { kind: "file", fileName: "casa.json", text },
        realBuilder,
      );
      expect(result.ok).toBe(false);
      if (result.ok) throw new Error("devia recusar");
      return result.refusal;
    };

    it("cita o número do objeto e o tipo desconhecido cortado em 40 caracteres, sem o nome", async () => {
      const [first, second] = good;
      if (!first || !second) throw new Error("a fixture precisa de objetos");
      const longType = `${"a".repeat(60)}\u202E<b>x</b>`;
      const hostile = {
        ...second,
        type: longType,
        name: "Segredo da Maria",
      };
      const refusal = await refusalOf(withObjects([first, hostile]));
      expect(refusal.kind).toBe("problems");
      expect(refusal.detail).toBe(
        `O objeto 2 do arquivo tem um tipo que esta versão não conhece: “${"a".repeat(40)}”.`,
      );
      expect(refusal.detail).not.toContain("Maria");
      expect(refusal.detail).not.toContain("\u202E");
    });

    it("tira controles e direção invisível do tipo citado", async () => {
      const [first] = good;
      if (!first) throw new Error("a fixture precisa de objetos");
      const refusal = await refusalOf(
        withObjects([{ ...first, type: "mesa\u0007\u202Eabc\n" }]),
      );
      expect(refusal.detail).toBe(
        "O objeto 1 do arquivo tem um tipo que esta versão não conhece: “mesaabc”.",
      );
    });

    it.each([
      [
        "objeto sem o formato esperado",
        () => [{ id: 1 }],
        "O objeto 1 do arquivo não tem o formato esperado.",
      ],
      [
        "identidade repetida",
        () => {
          const [first] = good;
          return [first, first];
        },
        "O objeto 2 do arquivo aparece repetido.",
      ],
      [
        "objetos demais",
        () => Array.from({ length: 201 }, () => ({})),
        "O arquivo tem objetos demais.",
      ],
      [
        "medida fora do aceito",
        () => {
          const [first] = good;
          return [{ ...first, widthMm: 99_999_999 }];
        },
        "O objeto 1 do arquivo tem uma medida fora do que o Reforma3D aceita.",
      ],
    ])("%s", async (_name, make, expected) => {
      const refusal = await refusalOf(withObjects(make()));
      expect(refusal.detail).toBe(expected);
    });

    it("nome do objeto nunca aparece, mesmo com nome inválido", async () => {
      const [first] = good;
      if (!first) throw new Error("a fixture precisa de objetos");
      const refusal = await refusalOf(
        withObjects([{ ...first, name: "x".repeat(500) }]),
      );
      expect(refusal.detail).toBe(
        "O objeto 1 do arquivo tem um nome que não pode ser usado.",
      );
    });

    it("um arquivo sem problema de objetos não traz frase", async () => {
      const refusal = await refusalOf(
        fileText.replace('"formatVersion":2', '"formatVersion":3'),
      );
      expect(refusal.detail).toBeUndefined();
    });
  });

  it("projeto inválido traz os problemas do Geometry Core, para a tela mostrar até 10", async () => {
    const broken = clone(incoming.project) as unknown as {
      walls: { id: string }[];
    };
    broken.walls = broken.walls.map((wall) => ({ ...wall, id: "repetido" }));
    const text = fileText.replace(
      /"project":\{.*?\},"appearance"/s,
      `"project":${JSON.stringify(broken)},"appearance"`,
    );
    const result = await prepareReplacement(
      { kind: "file", fileName: "casa.json", text },
      realBuilder,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.refusal.kind).toBe("problems");
    expect(result.refusal.issues.length).toBeGreaterThan(0);
  });

  it("uma casa que a cena recusa (complexa demais) é recusada antes de qualquer troca", async () => {
    const build = vi.fn(() => ({ ok: false, reason: "too-complex" }) as const);
    const result = await prepareReplacement(
      { kind: "file", fileName: "casa.json", text: fileText },
      () => Promise.resolve(build as unknown as typeof buildHouseScene),
    );
    expect(build).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ ok: false, refusal: { kind: "problems" } });
  });

  it("falha ao gerar a cena, ou ao carregar o gerador, também é recusa", async () => {
    const throwing = await prepareReplacement(
      { kind: "file", fileName: "casa.json", text: fileText },
      () =>
        Promise.resolve(() => {
          throw new Error("falhou");
        }),
    );
    expect(throwing).toMatchObject({
      ok: false,
      refusal: { kind: "problems" },
    });
    const notLoaded = await prepareReplacement(
      { kind: "file", fileName: "casa.json", text: fileText },
      () => Promise.reject(new Error("sem rede")),
    );
    expect(notLoaded).toMatchObject({
      ok: false,
      refusal: { kind: "problems" },
    });
  });

  it("o exemplo original também passa pela validação e pela cena", async () => {
    const result = await prepareReplacement(
      { kind: "example", example: clone(lShapedRoom.project) },
      realBuilder,
    );
    expect(result.ok).toBe(true);
    const broken = await prepareReplacement(
      { kind: "example", example: { nada: true } },
      realBuilder,
    );
    expect(broken).toMatchObject({ ok: false, refusal: { kind: "problems" } });
  });
});

describe("prepareFromFile: o tamanho é conferido antes de ler (SEC-013)", () => {
  it("um arquivo maior que o limite é recusado sem ser lido", async () => {
    const text = vi.fn(() => Promise.resolve(fileText));
    const result = await prepareFromFile(
      { name: "grande.json", size: 4_194_305, text },
      realBuilder,
    );
    expect(result).toMatchObject({ ok: false, refusal: { kind: "too-large" } });
    expect(text).not.toHaveBeenCalled();
  });

  it("no limite exato, lê", async () => {
    const result = await prepareFromFile(
      {
        name: "casa.json",
        size: 4_194_304,
        text: () => Promise.resolve(fileText),
      },
      realBuilder,
    );
    expect(result.ok).toBe(true);
  });

  it("o nome do arquivo não entra na validação: é só texto para a tela", async () => {
    const result = await prepareFromFile(
      {
        name: '<img src=x onerror="alert(1)">.json',
        size: fileText.length,
        text: () => Promise.resolve(fileText),
      },
      realBuilder,
    );
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(result.fileName).toBe('<img src=x onerror="alert(1)">.json');
  });

  it("um arquivo que o navegador não consegue ler é recusado, sem exceção", async () => {
    const result = await prepareFromFile(
      {
        name: "casa.json",
        size: 10,
        text: () => Promise.reject(new Error("sem permissão")),
      },
      realBuilder,
    );
    expect(result).toMatchObject({ ok: false, refusal: { kind: "problems" } });
  });
});

interface Call {
  readonly text: string;
  readonly expected: number | null | "any";
  readonly answer: (result: StorageWrite | Error) => void;
}

/** O armazenamento falso fica à espera: o teste decide quando e como cada gravação termina. */
function setup(
  options: {
    status?: "unchanged" | "saved" | "disabled";
    revision?: number | null;
  } = {},
) {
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
  const queue = createSaveQueue({
    storage,
    textOf,
    status: options.status ?? "saved",
    revision: options.revision === undefined ? 5 : options.revision,
  });
  const store = createEditorStore(current);
  return { storage, calls, queue, store };
}

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe("replaceHouse: gravar e só então trocar (FR-142)", () => {
  it("a casa só troca depois que a gravação termina, e o histórico recomeça", async () => {
    const { storage, calls, queue, store } = setup();
    const before = store.getState();
    const done = replaceHouse(incoming, { store, queue, storage });
    await tick();
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ text: fileText, expected: 5 });
    // Ainda gravando: nada mudou.
    expect(store.getState().house).toBe(current);
    expect(store.getState().openedCount).toBe(before.openedCount);

    calls[0]?.answer({ ok: true, revision: 6 });
    expect(await done).toEqual({ ok: true });
    const after = store.getState();
    expect(after.house).toBe(incoming);
    expect(after.openedCount).toBe(before.openedCount + 1);
    expect(after.history).toEqual(startHistory(incoming));
    expect(after.selection).toBeNull();
    expect(queue.status()).toBe("saved");
    expect(queue.revision()).toBe(6);
  });

  it("espera uma gravação em andamento terminar e usa a revisão que ela deixou", async () => {
    const { storage, calls, queue, store } = setup();
    queue.change(current);
    await tick();
    expect(queue.status()).toBe("saving");
    const done = replaceHouse(incoming, { store, queue, storage });
    await tick();
    expect(calls).toHaveLength(1);
    calls[0]?.answer({ ok: true, revision: 6 });
    await tick();
    expect(calls).toHaveLength(2);
    expect(calls[1]).toMatchObject({ text: fileText, expected: 6 });
    calls[1]?.answer({ ok: true, revision: 7 });
    expect(await done).toEqual({ ok: true });
    expect(queue.revision()).toBe(7);
  });

  it("com a gravação desligada, substitui o dado com problema e religa a gravação (EC-73)", async () => {
    const { storage, calls, queue, store } = setup({
      status: "disabled",
      revision: null,
    });
    const done = replaceHouse(incoming, { store, queue, storage });
    await tick();
    expect(calls[0]?.expected).toBe("any");
    calls[0]?.answer({ ok: true, revision: 1 });
    expect(await done).toEqual({ ok: true });
    expect(queue.status()).toBe("saved");
    queue.change(incoming);
    await tick();
    expect(calls[1]).toMatchObject({ expected: 1 });
  });

  it("a gravação que falha deixa tudo como estava, e nada é gravado de novo (EC-61, SC-027)", async () => {
    const { storage, calls, queue, store } = setup();
    const before = store.getState();
    const done = replaceHouse(incoming, { store, queue, storage });
    await tick();
    calls[0]?.answer({ ok: false, reason: "failed" });
    expect(await done).toEqual({ ok: false, reason: "write-failed" });
    expect(store.getState()).toBe(before);
    expect(queue.status()).toBe("saved");
    expect(queue.revision()).toBe(5);
    await tick();
    expect(calls).toHaveLength(1);
  });

  it("um armazenamento que rejeita também é falha de gravação, sem exceção", async () => {
    const { storage, calls, queue, store } = setup();
    const before = store.getState();
    const done = replaceHouse(incoming, { store, queue, storage });
    await tick();
    calls[0]?.answer(new Error("cota"));
    expect(await done).toEqual({ ok: false, reason: "write-failed" });
    expect(store.getState()).toBe(before);
    expect(queue.status()).toBe("saved");
  });

  it("outra aba gravou antes: nada é trocado, a fila mostra o aviso dela, e 'Manter esta' grava a casa atual (FR-142, EC-46)", async () => {
    const { storage, calls, queue, store } = setup();
    const before = store.getState();
    const done = replaceHouse(incoming, { store, queue, storage });
    await tick();
    calls[0]?.answer({ ok: false, reason: "conflict" });
    expect(await done).toEqual({ ok: false, reason: "other-tab" });
    expect(store.getState()).toBe(before);
    expect(queue.status()).toBe("other-tab");
    queue.keepThis();
    await tick();
    expect(calls[1]).toMatchObject({ text: textOf(current), expected: "any" });
  });

  it("o dado guardado está danificado: nada é trocado, e a gravação se desliga sem acusar outra aba (FR-133, H08)", async () => {
    const { storage, calls, queue, store } = setup();
    const before = store.getState();
    const done = replaceHouse(incoming, { store, queue, storage });
    await tick();
    calls[0]?.answer({ ok: false, reason: "damaged" });
    expect(await done).toEqual({ ok: false, reason: "damaged" });
    expect(store.getState()).toBe(before);
    expect(queue.status()).toBe("disabled");
    // Repetir a troca, agora com o aviso de que o dado com problema será substituído, grava por cima (EC-73).
    const again = replaceHouse(incoming, { store, queue, storage });
    await tick();
    expect(calls[1]).toMatchObject({ expected: "any" });
    calls[1]?.answer({ ok: true, revision: 9 });
    expect(await again).toEqual({ ok: true });
  });

  it("já em conflito com outra aba, a troca também para, sem oferecer seguir sem salvar", async () => {
    const { storage, calls, queue, store } = setup();
    queue.restart({ status: "other-tab", house: current });
    const done = replaceHouse(incoming, { store, queue, storage });
    await tick();
    calls[0]?.answer({ ok: false, reason: "conflict" });
    expect(await done).toEqual({ ok: false, reason: "other-tab" });
    expect(store.getState().house).toBe(current);
  });

  it("uma casa grande demais para gravar não é trocada", async () => {
    const { storage, calls, queue, store } = setup();
    const huge = {
      ...incoming,
      project: { ...incoming.project, name: "x".repeat(2_200_000) },
    } as House;
    expect(await replaceHouse(huge, { store, queue, storage })).toEqual({
      ok: false,
      reason: "write-failed",
    });
    expect(calls).toHaveLength(0);
    expect(store.getState().house).toBe(current);
  });
});

describe("continueWithoutSaving: a segunda confirmação (FR-145, EC-71)", () => {
  it("abre a casa nova, limpa o histórico, e deixa o aviso de falha com a casa nova esperando para salvar", async () => {
    const { storage, calls, queue, store } = setup();
    const done = replaceHouse(incoming, { store, queue, storage });
    await tick();
    calls[0]?.answer({ ok: false, reason: "failed" });
    await done;

    continueWithoutSaving(incoming, { store, queue });
    expect(store.getState().house).toBe(incoming);
    expect(store.getState().history).toEqual(startHistory(incoming));
    expect(queue.status()).toBe("failed");
    // O registro anterior não foi tocado: a revisão conhecida é a de antes.
    expect(queue.revision()).toBe(5);
    expect(calls).toHaveLength(1);

    queue.retry();
    await tick();
    expect(calls[1]).toMatchObject({ text: fileText, expected: 5 });
    calls[1]?.answer({ ok: true, revision: 6 });
    await tick();
    expect(queue.status()).toBe("saved");
  });

  it("com a gravação desligada, ela continua desligada e o dado com problema fica intacto (EC-73)", async () => {
    const { calls, queue, store } = setup({
      status: "disabled",
      revision: null,
    });
    continueWithoutSaving(incoming, { store, queue });
    expect(store.getState().house).toBe(incoming);
    expect(queue.status()).toBe("disabled");
    queue.change(incoming);
    await tick();
    expect(calls).toHaveLength(0);
  });
});
