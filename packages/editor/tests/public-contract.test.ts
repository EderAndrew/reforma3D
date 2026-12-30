import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import type {
  Appearance,
  Color,
  FloorColor,
  WallColor,
  WallStretch,
} from "@repo/editor/appearance";
import {
  type BudgetEdit,
  type BudgetEffects,
  type Edit,
  type MaterialDraft,
  type EditResult,
  type ObjectChange,
  type ObjectEdit,
  proposeEdit,
  type Rejection,
} from "@repo/editor/edits";
import {
  type History,
  type HistoryStep,
  record,
  redo,
  startHistory,
  undo,
} from "@repo/editor/history";
import {
  type House,
  type OpenHouseResult,
  openHouse,
} from "@repo/editor/house";
import { readHouse, writeHouse } from "@repo/editor/house-file";
import type { ObjectGroup, ObjectRef } from "@repo/editor/objects";
import { describe, expect, it } from "vitest";

/**
 * O que os outros módulos podem usar (US-011, NFR-002). Este arquivo só importa o pacote pelo nome, como um
 * consumidor. Contrato: specs/004-interactive-residential-editor/contracts/editor-api.md.
 */

/** Todos os símbolos que existem em execução, por subcaminho. */
const SUBPATHS: Readonly<Record<string, readonly string[]>> = {
  house: ["openHouse", "EMPTY_OBJECTS"],
  objects: [
    "referenceRoomOf",
    "insertionPointOf",
    "objectsByRoom",
    "nextObjectId",
    "nextObjectName",
  ],
  appearance: [
    "EMPTY_APPEARANCE",
    "parseColor",
    "isColor",
    "checkAppearance",
    "paintWalls",
    "paintFloor",
    "reverseWallIn",
  ],
  edits: ["proposeEdit", "measureOf"],
  history: ["startHistory", "record", "undo", "redo", "charactersIn"],
  "house-file": [
    "readHouse",
    "writeHouse",
    "isFileTooLarge",
    "FILE_FORMAT",
    "FILE_FORMAT_VERSION",
  ],
  "length-input": ["parseMeters"],
  limits: [
    "MAX_HISTORY_STEPS",
    "MAX_HISTORY_CHARACTERS",
    "MAX_HOUSE_CHARACTERS",
    "MAX_HOUSE_FILE_BYTES",
    "MAX_COLORS",
  ],
};

/** O nome fica em uma variável para só ser resolvido na execução. */
const load = (specifier: string): Promise<Record<string, unknown>> =>
  import(specifier) as Promise<Record<string, unknown>>;

describe("subcaminhos", () => {
  it("o pacote publica os do contrato, e nenhum outro", async () => {
    const manifest = await import("../package.json", {
      with: { type: "json" },
    });
    expect(Object.keys(manifest.default.exports).sort()).toEqual(
      Object.keys(SUBPATHS)
        .map((subpath) => `./${subpath}`)
        .sort(),
    );
  });

  it.each(Object.entries(SUBPATHS))(
    "/%s traz os símbolos do contrato, e nenhum outro",
    async (subpath, symbols) => {
      const loaded = await load(`@repo/editor/${subpath}`);
      expect(Object.keys(loaded).sort()).toEqual([...symbols].sort());
    },
  );

  it.each([
    "@repo/editor",
    "@repo/editor/assemble",
    "@repo/editor/budget-edits",
    "@repo/editor/budget-refs",
    "@repo/editor/house-text",
    "@repo/editor/stretches",
    "@repo/editor/intent",
    "@repo/editor/object-edits",
    "@repo/editor/open",
    "@repo/editor/order",
    "@repo/editor/src/edits.ts",
    "@repo/editor/package.json",
  ])("%s não pode ser importado", async (specifier) => {
    await expect(load(specifier)).rejects.toThrow(/export/i);
  });

  it("os tipos do contrato existem", () => {
    // Falha em `check-types` se um deles sair da interface pública.
    type Contract = [
      ...[House, OpenHouseResult],
      ...[Appearance, WallColor, FloorColor, Color, WallStretch],
      ...[Edit, EditResult],
      ...[History, HistoryStep],
      ...[ObjectEdit, ObjectChange, ObjectRef, ObjectGroup, Rejection],
      ...[BudgetEdit, BudgetEffects, MaterialDraft],
    ];
    expect<Contract["length"]>(19).toBe(19);
  });
});

const EDITS: readonly Edit[] = [
  { type: "wall-size", wallId: "south", field: "height", valueMm: 2900 },
  { type: "room-name", roomId: "room", name: "Sala de estar" },
  {
    type: "wall-color",
    targets: [{ wallId: "east", side: "left", roomId: "room" }],
    color: "#a0c4ff",
  },
  {
    type: "budget-material-add",
    material: {
      type: "paint",
      name: "Tinta",
      yieldMm2: 10_000_000,
      yieldPer: "liter",
      yieldBasis: "coat",
      coats: 2,
      contentMl: 3600,
      marginPerMille: 100,
      priceCents: 9500,
    },
  },
  {
    type: "budget-apply-walls",
    materialId: "material-1",
    stretches: [{ wallId: "east", side: "left", roomId: "room" }],
  },
];

const openedHouse = (): House => {
  const opened = openHouse(rectangularRoom.project);
  if (!opened.ok) throw new Error(opened.reason);
  return opened.house;
};

/** Aplica a sequência só pela interface pública, registrando cada passo. */
function applyAll(edits: readonly Edit[]): History {
  let history = startHistory(openedHouse());
  for (const edit of edits) {
    const result = proposeEdit(history.present, edit);
    if (!result.ok || result.unchanged) throw new Error(edit.type);
    history = record(history, result.house, edit.type);
  }
  return history;
}

describe("a mesma sequência", () => {
  it("dá o mesmo resultado, e a casa recebida continua igual", () => {
    const before = structuredClone(openedHouse());
    const first = applyAll(EDITS);
    const second = applyAll(EDITS);

    expect(second.present.project).toEqual(first.present.project);
    expect(second.present.appearance).toEqual(first.present.appearance);
    expect(second.present.budget).toEqual(first.present.budget);
    expect(first.past.map(({ label }) => label)).toEqual([
      "wall-size",
      "room-name",
      "wall-color",
      "budget-material-add",
      "budget-apply-walls",
    ]);
    expect(openedHouse().project).toEqual(before.project);
  });

  it("volta ao começo ao desfazer tudo, e ao fim ao refazer tudo", () => {
    const full = applyAll(EDITS);
    const back = EDITS.reduce<History | null>(
      (history) => history && undo(history),
      full,
    );
    if (!back) throw new Error("faltou um passo");
    expect(back.present.project).toEqual(openedHouse().project);
    expect(back.present.appearance).toEqual(openedHouse().appearance);
    expect(back.present.budget).toEqual(openedHouse().budget);
    expect(undo(back)).toBeNull();

    const forward = EDITS.reduce<History | null>(
      (history) => history && redo(history),
      back,
    );
    if (!forward) throw new Error("faltou um passo");
    expect(forward.present.project).toEqual(full.present.project);
    expect(redo(forward)).toBeNull();
  });
});

describe("a casa editada, gravada e lida de novo", () => {
  it("é equivalente, e o texto não muda ao gravar outra vez", () => {
    const { present } = applyAll(EDITS);
    const written = writeHouse(present);
    if (!written.ok) throw new Error(written.reason);
    const reread = readHouse(written.text);
    if (!reread.ok) throw new Error(reread.reason);

    expect(reread.house.project).toEqual(present.project);
    expect(reread.house.appearance).toEqual(present.appearance);
    expect(reread.house.budget).toEqual(present.budget);
    expect(reread.house.analysis).toEqual(present.analysis);
    expect(writeHouse(reread.house)).toEqual(written);
  });

  it("uma recusa deixa a casa e o histórico como estavam", () => {
    const history = applyAll(EDITS);
    const refused = proposeEdit(history.present, {
      type: "wall-size",
      wallId: "south",
      field: "height",
      valueMm: 99_999,
    });
    expect(refused.ok).toBe(false);
    expect(history.present.project).toEqual(applyAll(EDITS).present.project);
    expect(history.past).toHaveLength(EDITS.length);
  });
});
