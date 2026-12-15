import { openHouse, type House } from "@repo/editor/house";
import { readHouse, writeHouse } from "@repo/editor/house-file";
import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import { afterEach, describe, expect, it, vi } from "vitest";

import { downloadHouse } from "./house-download";
import { downloadText } from "./download-text";

/** Exportar para arquivo (SPEC-004, FR-140, SEC-008, SEC-014, EC-64, EC-65, EC-83). O relógio entra por parâmetro. */

const opened = openHouse(JSON.parse(JSON.stringify(rectangularRoom.project)));
if (!opened.ok) throw new Error("a casa de teste precisa abrir");
const house: House = opened.house;

const MOMENT = new Date(2026, 11, 15, 9, 5, 42);

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("downloadHouse", () => {
  it("entrega o mesmo texto que a gravação no navegador, com o nome do relógio recebido", () => {
    const deliver = vi.fn();
    const result = downloadHouse(house, MOMENT, deliver);
    const written = writeHouse(house);
    if (!written.ok) throw new Error("a casa de teste precisa ser gravável");
    expect(result).toEqual({
      ok: true,
      fileName: "casa-reforma3d-2026-12-15-0905.json",
    });
    expect(deliver).toHaveBeenCalledTimes(1);
    expect(deliver).toHaveBeenCalledWith(
      "casa-reforma3d-2026-12-15-0905.json",
      written.text,
    );
  });

  it("o arquivo lido de volta é a mesma casa (FR-143)", () => {
    const deliver = vi.fn();
    downloadHouse(house, MOMENT, deliver);
    const text = (deliver.mock.calls[0] as [string, string])[1];
    const read = readHouse(text);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(read.house.project).toEqual(house.project);
    expect(read.house.appearance).toEqual(house.appearance);
  });

  it("não usa o relógio da máquina: o mesmo instante dá sempre o mesmo nome", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(1999, 0, 1, 1, 1));
    const deliver = vi.fn();
    downloadHouse(house, MOMENT, deliver);
    expect((deliver.mock.calls[0] as [string, string])[0]).toBe(
      "casa-reforma3d-2026-12-15-0905.json",
    );
  });

  it("o nome do arquivo não leva o nome do projeto nem outro dado dele (SEC-008)", () => {
    const deliver = vi.fn();
    const named = {
      ...house,
      project: { ...house.project, name: "Casa da Maria <b>Rua X</b>" },
    } as House;
    downloadHouse(named, MOMENT, deliver);
    const fileName = (deliver.mock.calls[0] as [string, string])[0];
    expect(fileName).toMatch(/^casa-reforma3d-\d{4}-\d{2}-\d{2}-\d{4}\.json$/);
    expect(fileName).not.toMatch(/maria|rua|<|>/i);
  });

  it("dois arquivos no mesmo minuto podem ter o mesmo nome (EC-83)", () => {
    const deliver = vi.fn();
    downloadHouse(house, new Date(2026, 11, 15, 9, 5, 1), deliver);
    downloadHouse(house, new Date(2026, 11, 15, 9, 5, 59), deliver);
    const names = deliver.mock.calls.map((call) => (call as [string])[0]);
    expect(names[0]).toBe(names[1]);
  });

  it("uma casa que a leitura recusaria por tamanho não vira arquivo, e nada é entregue", () => {
    const deliver = vi.fn();
    const huge = {
      ...house,
      project: { ...house.project, name: "x".repeat(2_200_000) },
    } as House;
    expect(downloadHouse(huge, MOMENT, deliver)).toEqual({
      ok: false,
      reason: "too-large",
    });
    expect(deliver).not.toHaveBeenCalled();
  });
});

describe("downloadText", () => {
  function fakeBrowser() {
    const link = {
      href: "",
      download: "",
      click: vi.fn(),
      remove: vi.fn(),
    };
    const append = vi.fn();
    vi.stubGlobal("document", {
      createElement: vi.fn(() => link),
      body: { append },
    });
    const created: Blob[] = [];
    vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
      created.push(blob as Blob);
      return "blob:reforma3d-teste";
    });
    const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {
      // Só observamos a chamada.
    });
    return { link, append, created, revoke };
  }

  it("monta o arquivo no navegador, em UTF-8, e o baixa com o nome dado", async () => {
    vi.useFakeTimers();
    const { link, append, created } = fakeBrowser();
    downloadText("casa-reforma3d-2026-12-15-0905.json", '{"a":"ç"}');
    expect(link.href).toBe("blob:reforma3d-teste");
    expect(link.download).toBe("casa-reforma3d-2026-12-15-0905.json");
    expect(append).toHaveBeenCalledWith(link);
    expect(link.click).toHaveBeenCalledTimes(1);
    expect(link.remove).toHaveBeenCalledTimes(1);
    expect(created[0]?.type).toBe("application/json;charset=utf-8");
    expect(await created[0]?.text()).toBe('{"a":"ç"}');
  });

  it("libera o endereço temporário depois do download, e só depois (SEC-014)", () => {
    vi.useFakeTimers();
    const { revoke } = fakeBrowser();
    downloadText("a.json", "{}");
    expect(revoke).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(revoke).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith("blob:reforma3d-teste");
  });
});
