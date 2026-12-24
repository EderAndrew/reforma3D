import { CATALOG } from "@repo/furniture/catalog";
import type { FurnitureObject } from "@repo/furniture/object";
import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { MAX_COORDINATE_MM } from "@repo/geometry/limits";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { analyzeSpace, type SpatialReport } from "../src/analyze.ts";
import { relationOf } from "../src/checks/pairs.ts";
import { objectAt } from "../src/fixtures.ts";
import { SPATIAL_TOLERANCE_MM } from "../src/limits.ts";
import { horizontalOverlap, verticalOverlap } from "../src/planar/overlap.ts";
import { type Piece, pieceOf } from "../src/planar/piece.ts";
import { objectSolid, type ObjectSolid } from "../src/solids/object-solid.ts";

const { project } = referenceHouse;
const analysis = analyzeProject(project);
const analyze = (objects: readonly FurnitureObject[]) =>
  analyzeSpace({ project, analysis, objects });

/** Sem paredes: para o que vale só entre os objetos, quando só eles são movidos. */
const bare = { ...project, walls: [], rooms: [], openings: [] };
const bareHouse = {
  project: { ...bare, virtualBoundaries: [], dimensions: [] },
  analysis: analyzeProject({
    ...bare,
    virtualBoundaries: [],
    dimensions: [],
  }),
};
const analyzeBare = (objects: readonly FurnitureObject[]) =>
  analyzeSpace({ ...bareHouse, objects });

/** Um objeto válido do catálogo, na sala, para os cruzamentos serem comuns. */
const objectArbitrary = fc
  .record({
    type: fc.constantFrom(...CATALOG),
    x: fc.integer({ min: 2000, max: 4000 }),
    y: fc.integer({ min: 1000, max: 3000 }),
    rotation: fc.integer({ min: 0, max: 359 }),
    elevation: fc.constantFrom(0, 0, 0, 1, 5, 10, 400, 850),
    size: fc.tuple(fc.nat(100), fc.nat(100), fc.nat(100)),
  })
  .map(({ type, x, y, rotation, elevation, size }) => {
    const pick = (range: { minMm: number; maxMm: number }, percent: number) =>
      Math.round(range.minMm + ((range.maxMm - range.minMm) * percent) / 100);
    return objectAt({
      id: "",
      type: type.id,
      at: [x, y],
      rotation,
      elevation,
      size: [
        pick(type.width, size[0]),
        pick(type.depth, size[1]),
        pick(type.height, size[2]),
      ],
    });
  });

const objectsArbitrary = fc
  .array(objectArbitrary, { minLength: 2, maxLength: 6 })
  .map((objects) =>
    objects.map((object, i) => ({ ...object, id: `o${String(i)}` })),
  );

const solidOf = (object: FurnitureObject): ObjectSolid => {
  const solid = objectSolid(object);
  if (!solid) throw new Error("Um objeto válido tem volume.");
  return solid;
};

const shifted = ({ polygon, baseMm, topMm }: Piece, dx: number, dy: number) =>
  pieceOf(
    polygon.map(({ x, y }) => ({ x: x + dx, y: y + dy })),
    { baseMm, topMm },
  );

const everyPair = <T>(items: readonly T[]) =>
  items.flatMap((a, i) => items.slice(i + 1).map((b) => [a, b] as const));

const summary = ({ findings, status }: SpatialReport) => ({
  status,
  keys: findings.map(({ key }) => key),
});

describe("o relatório", () => {
  it("não depende da ordem dos objetos nem repete resultado (FR-112, FR-113)", () => {
    fc.assert(
      fc.property(
        objectsArbitrary.chain((objects) =>
          fc.tuple(
            fc.constant(objects),
            fc.shuffledSubarray(objects, { minLength: objects.length }),
          ),
        ),
        ([objects, shuffled]) => {
          const report = analyze(objects);
          expect(analyze(shuffled)).toEqual(report);
          const keys = report.findings.map(({ key }) => key);
          expect(new Set(keys).size).toBe(keys.length);
        },
      ),
    );
  });

  it("não muda a entrada e não depende do que ficou guardado (FR-001)", () => {
    fc.assert(
      fc.property(objectsArbitrary, (objects) => {
        const before = JSON.stringify(objects);
        const frozen = objects.map((object) =>
          Object.freeze({
            ...object,
            position: Object.freeze({ ...object.position }),
          }),
        );
        const report = analyze(Object.freeze(frozen));
        expect(JSON.stringify(frozen)).toBe(before);
        expect(analyze(frozen)).toEqual(report);
        expect(analyze(structuredClone(objects))).toEqual(report);
      }),
    );
  });

  it("possível nunca é conflito, e toda medida é finita (FR-102, SEC-005)", () => {
    fc.assert(
      fc.property(objectsArbitrary, (objects) => {
        const [first, ...rest] = objects;
        if (!first) return;
        const unknown = { ...first, type: "piano" as FurnitureObject["type"] };
        for (const finding of analyze([unknown, ...rest]).findings) {
          if (finding.certainty === "possible")
            expect(finding.severity).not.toBe("conflict");
          for (const { valueMm } of finding.measures)
            expect(Number.isFinite(valueMm)).toBe(true);
          expect(Number.isFinite(finding.place.point.x)).toBe(true);
          expect(Number.isFinite(finding.place.point.y)).toBe(true);
        }
      }),
    );
  });
});

describe("a relação entre dois objetos", () => {
  it("é a mesma nas duas ordens (FR-030)", () => {
    fc.assert(
      fc.property(objectsArbitrary, (objects) => {
        for (const [a, b] of everyPair(objects.map(solidOf)))
          expect(relationOf(b, a)).toEqual(relationOf(a, b));
      }),
    );
  });

  it("as partes nunca acusam o que os volumes descartam (R-04)", () => {
    fc.assert(
      fc.property(objectsArbitrary, (objects) => {
        for (const [a, b] of everyPair(objects.map(solidOf))) {
          const apart =
            horizontalOverlap(a.volume, b.volume) <= SPATIAL_TOLERANCE_MM ||
            verticalOverlap(a.volume, b.volume) <= SPATIAL_TOLERANCE_MM;
          const crossing = everyPartPair(a, b).some(
            ([one, two]) =>
              horizontalOverlap(one, two) > SPATIAL_TOLERANCE_MM + 1e-6 &&
              verticalOverlap(one, two) > SPATIAL_TOLERANCE_MM + 1e-6,
          );
          expect(apart && crossing).toBe(false);
        }
      }),
    );
  });

  it("afastar pela medida, em alguma direção, desfaz o conflito, e menos que ela não (FR-031)", () => {
    fc.assert(
      fc.property(objectArbitrary, objectArbitrary, (one, two) => {
        const [a, b] = [solidOf(one), solidOf({ ...two, id: "b" })];
        const relation = relationOf(a, b);
        fc.pre(relation.kind === "collision");
        const { separationMm } = relation;
        const after = (distance: number) =>
          Math.min(
            ...Array.from({ length: 720 }, (_, i) => (i * Math.PI) / 360).map(
              (angle) =>
                horizontalOverlap(
                  a.volume,
                  shifted(
                    b.volume,
                    distance * Math.cos(angle),
                    distance * Math.sin(angle),
                  ),
                ),
            ),
          );
        // A direção certa fica a até 0,25° de uma das 720 testadas.
        expect(after(separationMm)).toBeLessThan(separationMm * 1e-4 + 1e-6);
        expect(after(separationMm - 0.1)).toBeGreaterThan(0.09);
      }),
      { numRuns: 60 },
    );
  });

  it("não muda quando todos os objetos são movidos e girados juntos, fora da faixa de 0,01 mm (NFR-003)", () => {
    fc.assert(
      fc.property(
        objectsArbitrary,
        fc.integer({ min: 0, max: 359 }),
        fc.integer({ min: -80_000, max: 80_000 }),
        fc.integer({ min: -80_000, max: 80_000 }),
        (objects, turn, dx, dy) => {
          fc.pre(everyPair(objects.map(solidOf)).every(isFarFromTolerance));
          const angle = (turn * Math.PI) / 180;
          const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
          const moved = objects.map((object) => {
            const { xMm, yMm } = object.position;
            return {
              ...object,
              rotationDeg: (object.rotationDeg + turn) % 360,
              position: {
                xMm: xMm * cos - yMm * sin + dx,
                yMm: xMm * sin + yMm * cos + dy,
              },
            };
          });
          expect(summary(analyzeBare(moved))).toEqual(
            summary(analyzeBare(objects)),
          );
        },
      ),
    );
  });
});

function everyPartPair(a: ObjectSolid, b: ObjectSolid) {
  return (a.parts ?? []).flatMap((one) =>
    (b.parts ?? []).map((two) => [one, two] as const),
  );
}

/** Nenhuma medida a menos de 0,01 mm de um dos valores em que a leitura muda. */
function isFarFromTolerance([a, b]: readonly [ObjectSolid, ObjectSolid]) {
  const clear = (one: Piece, two: Piece) =>
    Math.abs(Math.abs(horizontalOverlap(one, two)) - SPATIAL_TOLERANCE_MM) >=
    0.01;
  return (
    clear(a.volume, b.volume) &&
    everyPartPair(a, b).every(([one, two]) => clear(one, two))
  );
}

describe("casos extremos", () => {
  it("200 objetos no mesmo ponto: 19.900 pares, todos contados (SEC-003)", () => {
    const report = analyze(
      Array.from({ length: 200 }, (_, i) =>
        objectAt({ id: `o${String(i)}`, type: "sofa", at: [3000, 1900] }),
      ),
    );
    expect(report.counts).toEqual({ conflict: 19_900, attention: 0, info: 0 });
    expect(report.findings).toHaveLength(19_900);
    expect(report.status).toBe("complete");
  });

  it.each([-1, 1])(
    "no limite do envelope, em %d × 100 m, 1 mm continua sendo contato (EC-37)",
    (sign) => {
      const far = sign * (MAX_COORDINATE_MM - 5000);
      const at = (offset: number, id: string) =>
        objectAt({ id, type: "cabinet", at: [far + offset, far] });
      // Longe assim, os dois estão fora da casa: o que se confere aqui é o contato entre eles.
      const pairsAt = (offset: number) =>
        analyze([at(0, "a"), at(offset, "b")]).findings.filter(
          ({ category }) => category !== "K-09",
        );
      expect(pairsAt(799)).toEqual([]);
      const [finding] = pairsAt(798);
      expect(finding?.measures[0]).toEqual({ name: "separation", valueMm: 2 });
    },
  );

  it("uma posição que não é número tira só aquele objeto (FR-181)", () => {
    const sofa = (id: string) =>
      objectAt({ id, type: "sofa", at: [3000, 1900] });
    const broken = { ...sofa("c"), position: { xMm: Number.NaN, yMm: 0 } };
    const report = analyze([sofa("a"), sofa("b"), broken]);
    expect(report).toMatchObject({
      status: "incomplete",
      unanalyzed: [{ entity: "object", id: "c" }],
      counts: { conflict: 1 },
    });
  });

  it("um objeto com a identidade de uma parede não se confunde com ela (EC-62)", () => {
    const report = analyze([
      objectAt({ id: "west", type: "sofa", at: [3000, 1900] }),
      objectAt({ id: "living", type: "sofa", at: [3000, 1900] }),
    ]);
    expect(report.findings[0]?.elements).toEqual([
      { entity: "object", id: "living" },
      { entity: "object", id: "west" },
    ]);
  });

  it("casa sem objetos: nada a relatar", () => {
    expect(analyze([])).toEqual({
      limits: "checked",
      status: "complete",
      findings: [],
      counts: { conflict: 0, attention: 0, info: 0 },
      unanalyzed: [],
    });
  });
});
