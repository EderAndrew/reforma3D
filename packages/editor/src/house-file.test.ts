import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, it } from "vitest";
import type { Appearance } from "./appearance.ts";
import { openHouse } from "./house.ts";
import {
  FILE_FORMAT,
  FILE_FORMAT_VERSION,
  isFileTooLarge,
  readHouse,
  writeHouse,
} from "./house-file.ts";
import {
  MAX_COLORS,
  MAX_HOUSE_CHARACTERS,
  MAX_HOUSE_FILE_BYTES,
} from "./limits.ts";

const { project } = referenceHouse;

const house = (appearance?: Appearance) => {
  const opened = openHouse(project, appearance);
  if (!opened.ok) throw new Error(opened.reason);
  return opened.house;
};

const written = (appearance?: Appearance): string => {
  const result = writeHouse(house(appearance));
  if (!result.ok) throw new Error(result.reason);
  return result.text;
};

const envelope = (parts: Record<string, unknown>) =>
  JSON.stringify({
    format: FILE_FORMAT,
    formatVersion: FILE_FORMAT_VERSION,
    project,
    appearance: { walls: [], floors: [] },
    ...parts,
  });

const painted: Appearance = {
  walls: [],
  floors: [{ roomId: project.rooms[0]?.id ?? "", color: "#dcbf9c" }],
};

describe("writeHouse e readHouse: ida e volta (FR-131, FR-139)", () => {
  it("devolve a mesma casa, sem cor e com cor", () => {
    for (const appearance of [undefined, painted]) {
      const original = house(appearance);
      const read = readHouse(written(appearance));
      if (!read.ok) throw new Error(read.reason);
      expect(read.house.project).toEqual(original.project);
      expect(read.house.appearance).toEqual(original.appearance);
      expect(read.house.analysis).toEqual(original.analysis);
    }
  });

  it("dá o mesmo texto para a mesma casa, e ler e gravar de novo não muda nada", () => {
    const text = written(painted);
    expect(written(painted)).toBe(text);
    const read = readHouse(text);
    if (!read.ok) throw new Error(read.reason);
    const again = writeHouse(read.house);
    expect(again).toEqual({ ok: true, text });
  });

  it("não depende da ordem em que o objeto foi montado", () => {
    const reversed = Object.fromEntries(Object.entries(project).reverse());
    const opened = openHouse(reversed, painted);
    if (!opened.ok) throw new Error(opened.reason);
    expect(writeHouse(opened.house)).toEqual({
      ok: true,
      text: written(painted),
    });
  });

  it("grava só o envelope, o projeto e as cores: nada calculado nem de quem editou (FR-004)", () => {
    const parsed: unknown = JSON.parse(written(painted));
    expect(parsed).toMatchObject({
      format: "reforma3d-house",
      formatVersion: 1,
      appearance: painted,
    });
    expect(Object.keys(parsed as object)).toEqual([
      "format",
      "formatVersion",
      "project",
      "appearance",
    ]);
    expect(written()).not.toContain("analysis");
  });

  it("guarda o nome com marcação como texto, sem mudar nada (SEC-002)", () => {
    const name = `<img src=x onerror="alert(1)"> & "casa"`;
    const opened = openHouse({ ...project, name });
    if (!opened.ok) throw new Error(opened.reason);
    const result = writeHouse(opened.house);
    if (!result.ok) throw new Error(result.reason);
    const read = readHouse(result.text);
    if (!read.ok) throw new Error(read.reason);
    expect(read.house.project.name).toBe(name);
  });
});

describe("readHouse: cada passo da leitura (house-file.md)", () => {
  it("1. recusa texto acima do limite de caracteres, e aceita no limite (SEC-013)", () => {
    const atLimit = " ".repeat(MAX_HOUSE_CHARACTERS);
    expect(readHouse(atLimit)).toEqual({ ok: false, reason: "not-a-house" });
    expect(readHouse(atLimit + " ")).toEqual({
      ok: false,
      reason: "too-large",
    });
  });

  it("0. o limite em bytes vale só para o arquivo, e é conferido pelo tamanho", () => {
    expect(isFileTooLarge(MAX_HOUSE_FILE_BYTES)).toBe(false);
    expect(isFileTooLarge(MAX_HOUSE_FILE_BYTES + 1)).toBe(true);
    expect(isFileTooLarge(0)).toBe(false);
  });

  it.each(["", "   ", "{", "casa", "[1,", "undefined"])(
    "2. recusa JSON malformado: %j",
    (text) => {
      expect(readHouse(text)).toEqual({ ok: false, reason: "not-a-house" });
    },
  );

  it.each([
    ["null", "null"],
    ["lista", "[]"],
    ["número", "1"],
    ["texto", '"reforma3d-house"'],
    ["sem formato", "{}"],
    ["formato de outro programa", envelope({ format: "outra-coisa" })],
    ["formato com tipo errado", envelope({ format: 1 })],
  ])("3. recusa o que não é uma casa: %s", (_name, text) => {
    expect(readHouse(text)).toEqual({ ok: false, reason: "not-a-house" });
  });

  it.each([2, 0, -1, "1", null, 1.5])(
    "4. recusa a versão %j e não a interpreta",
    (formatVersion) => {
      expect(readHouse(envelope({ formatVersion }))).toEqual({
        ok: false,
        reason: "unsupported-version",
      });
    },
  );

  it("4. a versão desconhecida vale mesmo que o resto esteja errado", () => {
    expect(
      readHouse(
        JSON.stringify({ format: FILE_FORMAT, formatVersion: 2, novo: true }),
      ),
    ).toEqual({ ok: false, reason: "unsupported-version" });
  });

  it.each([
    ["sem projeto", () => envelope({ project: undefined })],
    ["sem aparência", () => envelope({ appearance: undefined })],
    ["aparência que não é objeto", () => envelope({ appearance: [] })],
    ["aparência nula", () => envelope({ appearance: null })],
    ["campo a mais", () => envelope({ extra: 1 })],
    ["data de gravação", () => envelope({ savedAt: "2026-12-14" })],
  ])("5. recusa envelope com problema: %s", (_name, build) => {
    expect(readHouse(build())).toEqual({ ok: false, reason: "damaged" });
  });

  it("6. recusa o projeto que a validação recusa, com os problemas", () => {
    const result = readHouse(envelope({ project: { ...project, walls: [] } }));
    expect(result).toMatchObject({ ok: false, reason: "invalid-project" });
    if (!result.ok && result.reason === "invalid-project")
      expect(result.issues.length).toBeGreaterThan(0);
  });

  it("6. um projeto de versão desconhecida não é aproveitado", () => {
    expect(
      readHouse(envelope({ project: { ...project, schemaVersion: 99 } })),
    ).toMatchObject({ ok: false, reason: "invalid-project" });
  });

  it("7. recusa mais cores que o máximo antes de olhar cada uma, e aceita até o máximo", () => {
    const item = { roomId: "x", color: "#ffffff" };
    const tooMany = readHouse(
      envelope({
        appearance: { walls: [], floors: Array(MAX_COLORS + 1).fill(item) },
      }),
    );
    expect(tooMany).toEqual({
      ok: false,
      reason: "invalid-appearance",
      problem: "too-many",
    });
    const atMax = readHouse(
      envelope({
        appearance: { walls: [], floors: Array(MAX_COLORS).fill(item) },
      }),
    );
    expect(atMax).toMatchObject({ ok: false, reason: "invalid-appearance" });
    expect(atMax).not.toMatchObject({ problem: "too-many" });
  });

  it.each([
    [
      "cor em maiúsculas",
      { walls: [], floors: [{ roomId: "bedroom", color: "#DCBF9C" }] },
    ],
    [
      "cor sem #",
      { walls: [], floors: [{ roomId: "bedroom", color: "dcbf9c" }] },
    ],
    [
      "campo a mais",
      { walls: [], floors: [{ roomId: "bedroom", color: "#dcbf9c", x: 1 }] },
    ],
    ["sem lista de pisos", { walls: [] }],
  ])("7. recusa a aparência malformada: %s", (_name, appearance) => {
    expect(readHouse(envelope({ appearance }))).toEqual({
      ok: false,
      reason: "invalid-appearance",
      problem: "malformed",
    });
  });

  it("8. recusa referência a ambiente que não existe, sem aproveitar o resto", () => {
    const appearance = {
      walls: [],
      floors: [painted.floors[0], { roomId: "sótão", color: "#ffffff" }],
    };
    expect(readHouse(envelope({ appearance }))).toEqual({
      ok: false,
      reason: "invalid-appearance",
      problem: "unknown-reference",
    });
  });

  it("8. recusa itens repetidos", () => {
    const appearance = {
      walls: [],
      floors: [...painted.floors, ...painted.floors],
    };
    expect(readHouse(envelope({ appearance }))).toEqual({
      ok: false,
      reason: "invalid-appearance",
      problem: "repeated",
    });
  });

  it("aceita as cores fora de ordem e as devolve em ordem", () => {
    const rooms = project.rooms.slice(0, 2).map(({ id }) => id);
    const floors = rooms.map((roomId) => ({ roomId, color: "#ffffff" }));
    const read = readHouse(
      envelope({ appearance: { walls: [], floors: floors.toReversed() } }),
    );
    if (!read.ok) throw new Error(read.reason);
    expect(read.house.appearance.floors.map(({ roomId }) => roomId)).toEqual(
      rooms.toSorted(),
    );
  });
});
