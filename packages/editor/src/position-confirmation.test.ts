import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { pendingPositionsOf } from "@repo/geometry/pending-positions";
import type { MeasurementRef } from "@repo/geometry/project";
import {
  deserializeProject,
  serializeProject,
} from "@repo/geometry/serialization";
import { describe, expect, it } from "vitest";
import {
  type ConfirmItem,
  type Edit,
  measureOf,
  proposeEdit,
} from "./edits.ts";
import { type History, record, redo, startHistory, undo } from "./history.ts";
import { type House, openHouse } from "./house.ts";

/** Valores feitos à mão em specs/004-interactive-residential-editor/contracts/fixtures.md, E9 (SC-024). */

const opened = openHouse(referenceHouse.project);
if (!opened.ok) throw new Error(opened.reason);
const { house } = opened;

function applied(from: House, edit: Edit): House {
  const result = proposeEdit(from, edit);
  if (!result.ok) throw new Error(`Recusada: ${result.rejection.reason}`);
  if (result.unchanged) throw new Error("Sem efeito.");
  return result.house;
}

const move = (wallId: string, side: "left" | "right", distanceMm: number) =>
  ({ type: "move-wall", wallId, side, distanceMm }) satisfies Edit;

/** A lista de "Revisar posição": cada posição pendente com o valor que a pessoa viu (FR-078, D-13). */
const listOf = (from: House, wallId: string): readonly ConfirmItem[] =>
  pendingPositionsOf(from.project, wallId).map(({ ref, value }) => ({
    ref,
    shown: value,
  }));
const confirm = (items: readonly ConfirmItem[]): Edit => ({
  type: "confirm",
  items,
});
const keyOf = ({ entity, id, field }: MeasurementRef) =>
  `${entity}:${id}.${field}`;
const refsOf = (items: readonly ConfirmItem[]) =>
  items.map(({ ref }) => keyOf(ref as MeasurementRef));

/** Tudo o que ainda está pendente em qualquer parede da casa. */
const pendingIn = ({ project }: House): readonly string[] =>
  [
    ...new Set(
      project.walls.flatMap(({ id }) =>
        pendingPositionsOf(project, id).map(({ ref }) => keyOf(ref)),
      ),
    ),
  ].sort();
const confirmedRooms = ({ analysis }: House) =>
  analysis.rooms.filter((room) => room.available && room.isConfirmed).length;

/** Gravar e ler: o texto do projeto volta a ser aberto como se viesse do disco (FR-087). */
function reloaded(from: House): House {
  const text = serializeProject(from.project);
  if (!text.ok) throw new Error("gravação");
  const read = deserializeProject(text.value);
  if (!read.ok) throw new Error("leitura");
  const again = openHouse(read.value, from.appearance);
  if (!again.ok) throw new Error(again.reason);
  return again.house;
}

const MIDDLE_ITEMS = [
  "wall:middle.start",
  "wall:middle.end",
  "wall:bedroom-north.start",
  "virtualBoundary:living-kitchen.end",
  "opening:bath-door.offset",
];
const UNSHARED = [
  "virtualBoundary:living-kitchen.end",
  "opening:bath-door.offset",
];

describe("uma parede, depois do E1", () => {
  const moved = applied(house, move("middle", "right", 100));

  it("a lista de middle tem os cinco itens, com o que cada ponta compartilha", () => {
    const list = pendingPositionsOf(moved.project, "middle");
    expect(list.map(({ ref }) => keyOf(ref))).toEqual(MIDDLE_ITEMS);
    expect(list.map(({ sharedWith }) => sharedWith)).toEqual([
      ["south"],
      ["north"],
      ["middle"],
      [],
      [],
    ]);
    expect(list.some(({ othersPending }) => othersPending)).toBe(false);
  });

  it("confirmar só os não compartilhados deixa três pendências e cinco ambientes sem confirmação", () => {
    const list = listOf(moved, "middle");
    const marked = list.filter(({ ref }) =>
      UNSHARED.includes(keyOf(ref as MeasurementRef)),
    );
    const after = applied(moved, confirm(marked));
    expect(pendingIn(after)).toEqual(
      MIDDLE_ITEMS.filter((item) => !UNSHARED.includes(item)).sort(),
    );
    expect(confirmedRooms(after)).toBe(0);
  });

  it("confirmar só a ponta já deixa a lista com quatro itens, e a abertura continua nela", () => {
    const start = listOf(moved, "middle").filter(
      ({ ref }) => keyOf(ref as MeasurementRef) === "wall:bedroom-north.start",
    );
    const after = applied(moved, confirm(start));
    expect(refsOf(listOf(after, "middle"))).toEqual([
      "wall:middle.start",
      "wall:middle.end",
      "virtualBoundary:living-kitchen.end",
      "opening:bath-door.offset",
    ]);
  });

  it("confirmar tudo devolve a confirmação aos cinco ambientes, e a cota continua divergente", () => {
    const after = applied(moved, confirm(listOf(moved, "middle")));
    expect(pendingIn(after)).toEqual([]);
    expect(confirmedRooms(after)).toBe(5);
    expect(after.analysis.dimensions[0]).toMatchObject({
      classification: "divergent",
    });
  });

  it("nada fora da lista muda", () => {
    const after = applied(moved, confirm(listOf(moved, "middle")));
    const stripped = (item: House) =>
      JSON.stringify(item.project, (key, value: unknown) =>
        key === "status" ? undefined : value,
      );
    expect(stripped(after)).toBe(stripped(moved));
  });
});

describe("duas paredes, com gravação no meio", () => {
  const first = applied(house, move("middle", "right", 100));
  const second = applied(first, move("bedroom-north", "left", 100));
  const before = listOf(second, "middle");

  it("a lista de middle é a mesma depois de gravar e ler, com os cinco itens", () => {
    expect(refsOf(before)).toEqual(MIDDLE_ITEMS);
    expect(listOf(reloaded(second), "middle")).toEqual(before);
    expect(pendingPositionsOf(reloaded(second).project, "middle")).toEqual(
      pendingPositionsOf(second.project, "middle"),
    );
  });

  it("o início de bedroom-north traz o aviso, porque o fim dela também está pendente", () => {
    const item = pendingPositionsOf(second.project, "middle").find(
      ({ ref }) => keyOf(ref) === "wall:bedroom-north.start",
    );
    expect(item?.othersPending).toBe(true);
  });

  it("confirmar todos os de middle deixa pendentes o fim de bedroom-north e o início de bath-west", () => {
    const after = applied(second, confirm(before));
    expect(pendingIn(after)).toEqual(
      expect.arrayContaining([
        "wall:bedroom-north.end",
        "wall:bath-west.start",
      ]),
    );
    expect(
      pendingIn(after).filter((item) => MIDDLE_ITEMS.includes(item)),
    ).toEqual([]);
  });

  it("lista desatualizada: desfazer o segundo deslocamento e confirmar a lista antiga recusa tudo", () => {
    const history = record(
      record(startHistory(house), first, "Mover middle"),
      second,
      "Mover bedroom-north",
    );
    const back = undo(history);
    if (!back) throw new Error("sem passo");
    const result = proposeEdit(back.present, confirm(before));
    expect(result).toMatchObject({
      ok: false,
      rejection: { reason: "stale-list" },
    });
    expect(pendingIn(back.present)).toEqual(pendingIn(first));
  });

  it("a lista de uma casa recarregada é aceita, e a de uma casa outra, não", () => {
    expect(proposeEdit(reloaded(second), confirm(before))).toMatchObject({
      ok: true,
      unchanged: false,
    });
    const other = applied(second, move("bedroom-north", "left", 50));
    expect(proposeEdit(other, confirm(before))).toMatchObject({ ok: false });
  });

  it("um valor que já estava confirmado recusa tudo (D-13)", () => {
    const one = applied(second, confirm(before.slice(0, 1)));
    expect(proposeEdit(one, confirm(before))).toMatchObject({
      ok: false,
      rejection: { reason: "stale-list" },
    });
  });
});

describe("histórico: confirmações acompanham os passos (FR-076, EC-58, EC-59)", () => {
  const moved = applied(house, move("middle", "right", 100));
  const confirmed = applied(moved, confirm(listOf(moved, "middle")));
  let history: History = startHistory(house);
  history = record(history, moved, "Mover parede");
  history = record(history, confirmed, "Revisar posição");

  it("desfazer a confirmação restaura só o estado de confirmação, sem mudar valores", () => {
    const back = undo(history);
    if (!back) throw new Error("sem passo");
    expect(back.present.project).toEqual(moved.project);
    expect(confirmedRooms(back.present)).toBe(0);
    expect(
      measureOf(back.present.project, {
        entity: "wall",
        id: "middle",
        field: "start",
      }),
    ).toMatchObject({ status: "unconfirmed" });
  });

  it("desfazer o deslocamento devolve as confirmações que ele retirou", () => {
    const back = undo(undo(history) ?? history);
    if (!back) throw new Error("sem passo");
    expect(back.present.project).toEqual(house.project);
    expect(confirmedRooms(back.present)).toBe(5);
    expect(pendingIn(back.present)).toEqual([]);
  });

  it("refazer volta ao estado confirmado", () => {
    const back = undo(undo(history) ?? history);
    const forward = back && redo(back);
    const again = forward && redo(forward);
    expect(again?.present.project).toEqual(confirmed.project);
  });
});
