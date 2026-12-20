import { atLimit } from "@repo/furniture/fixtures";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, test } from "vitest";
import { type Edit, proposeEdit } from "../src/edits.ts";
import { type House, openHouse } from "../src/house.ts";
import { readHouse, writeHouse } from "../src/house-file.ts";

/**
 * Medição das operações de objeto e da gravação com 200 objetos, sem navegador (SPEC-005, R-16, SC-016, A-08). As metas:
 * `writeHouse` da Casa F com 200 objetos com p95 até 16 ms, e `readHouse` até 20 ms a mais que a F sem objetos, pela
 * mediana. A tabela do Vitest não traz p95: o p99 é relatado, e ele não é menor que o p95. Os números valem só para a
 * máquina registrada em specs/005-parametric-furniture-decoration/validation/stage-1.md.
 */

const OPTIONS = { time: 1500, warmupTime: 300 };
const TIMEOUT_MS = 300_000;

const report = (
  name: string,
  {
    p50,
    p99,
    samplesCount,
  }: { p50: number; p99: number; samplesCount: number },
) => {
  console.log(
    `${name}: mediana ${p50.toFixed(3)} ms, p99 ${p99.toFixed(3)} ms, ${String(samplesCount)} amostras`,
  );
};

const opened = (objects: readonly object[]): House => {
  const result = openHouse(referenceHouse.project, undefined, objects);
  if (!result.ok) throw new Error(result.reason);
  return result.house;
};

const full = opened(atLimit.objects.map(({ object }) => object));
const bare = opened([]);
const [first] = full.objects;
if (!first) throw new Error("A fixture deveria ter objetos.");
const id = first.id;

/** Com 200 objetos, inserir e duplicar são recusados por quantidade: o custo é medido com 199. */
const almostFull = opened(atLimit.objects.slice(1).map(({ object }) => object));
const [other] = almostFull.objects;
if (!other) throw new Error("A fixture deveria ter objetos.");

let flip = false;
const toggle = (a: number, b: number) => {
  flip = !flip;
  return flip ? a : b;
};

const OPERATIONS: readonly [string, House, () => Edit][] = [
  [
    "object-insert (199 objetos)",
    almostFull,
    () => ({ type: "object-insert", objectType: "sofa", roomId: "living" }),
  ],
  ["object-remove", full, () => ({ type: "object-remove", objectId: id })],
  [
    "object-move (ponto)",
    full,
    () => ({
      type: "object-move",
      objectId: id,
      to: { xMm: toggle(1, 2), yMm: 0 },
    }),
  ],
  [
    "object-move (passo)",
    full,
    () => ({
      type: "object-move",
      objectId: id,
      step: { direction: "front", distanceMm: 100 },
    }),
  ],
  [
    "object-to-room",
    full,
    () => ({ type: "object-to-room", objectId: id, roomId: "kitchen" }),
  ],
  [
    "object-rotate",
    full,
    () => ({ type: "object-rotate", objectId: id, turn: "left" }),
  ],
  [
    "object-size",
    full,
    () => ({
      type: "object-size",
      objectId: id,
      dimension: "depth",
      valueMm: toggle(800, 900),
    }),
  ],
  [
    "object-restore-size",
    full,
    () => ({ type: "object-restore-size", objectId: id }),
  ],
  [
    "object-elevation",
    full,
    () => ({ type: "object-elevation", objectId: id, valueMm: toggle(10, 20) }),
  ],
  [
    "object-color",
    full,
    () => ({
      type: "object-color",
      objectId: id,
      color: toggle(1, 2) === 1 ? "#112233" : "#445566",
    }),
  ],
  [
    "object-name",
    full,
    () => ({
      type: "object-name",
      objectId: id,
      name: toggle(1, 2) === 1 ? "A" : "B",
    }),
  ],
  [
    "object-duplicate (199 objetos)",
    almostFull,
    () => ({ type: "object-duplicate", objectId: other.id }),
  ],
];

describe("operações de objeto na Casa F com 200 objetos (atLimit)", () => {
  test("cada operação", { timeout: TIMEOUT_MS }, async ({ bench }) => {
    for (const [name, house, edit] of OPERATIONS) {
      const result = proposeEdit(house, edit());
      if (!result.ok) throw new Error(`${name}: ${result.rejection.reason}`);
      const { latency } = await bench(name, () => {
        proposeEdit(house, edit());
      }).run(OPTIONS);
      report(name, latency);
    }
  });
});

describe("gravar e ler com 200 objetos (R-16)", () => {
  test(
    "writeHouse e readHouse, com e sem objetos",
    { timeout: TIMEOUT_MS },
    async ({ bench }) => {
      for (const [name, house] of [
        ["Casa F com 200 objetos", full],
        ["Casa F sem objetos", bare],
      ] as const) {
        const written = writeHouse(house);
        if (!written.ok) throw new Error(written.reason);
        console.log(
          `${name}: ${String(written.text.length)} caracteres gravados`,
        );
        const write = await bench(`writeHouse, ${name}`, () => {
          writeHouse(house);
        }).run(OPTIONS);
        report(`writeHouse, ${name}`, write.latency);
        const read = await bench(`readHouse, ${name}`, () => {
          readHouse(written.text);
        }).run(OPTIONS);
        report(`readHouse, ${name}`, read.latency);
      }
    },
  );
});
