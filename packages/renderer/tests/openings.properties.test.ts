import { analyzeProject } from "@repo/geometry/analysis";
import type { Opening, Project, Wall } from "@repo/geometry/project";
import { validateProject } from "@repo/geometry/validation";
import fc from "fast-check";
import { expect, it } from "vitest";
import { sceneOriginOf } from "../src/coordinates.ts";
import { MAX_SCENE_TRIANGLES } from "../src/limits.ts";
import { buildThresholdMesh } from "../src/mesh/opening.ts";
import { buildWallMeshes } from "../src/mesh/wall-solid.ts";
import {
  areaOf,
  coplanarOverlaps,
  enclosedVolume,
  openingResidual,
  trianglesOf,
} from "./mesh-checks.ts";

/** Vãos em plantas geradas, com semente fixa (FR-062, FR-172, R-13). Muitos tocam pontas, junções ou outros vãos. */

const OPTIONS = { seed: 35, numRuns: 400 };
const OVERLAP = { planeToleranceM: 1e-5, minAreaM2: 1e-5 };

const confirmed = <Value>(value: Value) =>
  ({ value, source: "user", status: "confirmed" }) as const;

const coordinate = fc.oneof(
  fc.integer({ min: 0, max: 3 }).map((step) => step * 1500),
  fc.integer({ min: 0, max: 5000 }),
);
const wall = fc.record({
  start: fc.record({ x: coordinate, y: coordinate }),
  end: fc.record({ x: coordinate, y: coordinate }),
  thickness: fc.constantFrom(80, 100, 150, 200),
  height: fc.constantFrom(800, 1000, 2100, 2700),
  baseElevation: fc.constantFrom(0, 0, 0, 500),
});
const opening = fc.record({
  wall: fc.nat({ max: 4 }),
  type: fc.constantFrom("door", "window", "passage"),
  // Meias espessuras e os passos da malha, para encostar na face de uma parede vizinha
  offset: fc.oneof(
    fc.constantFrom(0, 39.5, 40, 50, 74.5, 75, 100),
    fc.integer({ min: 0, max: 8 }).map((step) => step * 400),
    fc.integer({ min: 0, max: 4000 }),
  ),
  width: fc.constantFrom(400, 800, 1200),
  height: fc.constantFrom(400, 800, 1000, 2100, 2700),
  elevation: fc.constantFrom(0, 200, 400, 800, 1000),
  /** Encosta no fim da parede, ou ao lado ou em cima do último vão aceito nela. */
  touching: fc.constantFrom("nothing", "nothing", "end", "beside", "above"),
});

/** Só entram os vãos que o Geometry Core aceita na planta, um a um. */
const plan = fc
  .tuple(
    fc.array(wall, { minLength: 1, maxLength: 5 }),
    fc.array(opening, { minLength: 3, maxLength: 12 }),
  )
  .map(([walls, openings]) => {
    const project: Project = {
      schemaVersion: 1,
      kind: "project",
      id: "plan",
      name: "Planta",
      unit: "mm",
      walls: walls.map((item, index): Wall => ({
        id: `w${String(index)}`,
        start: confirmed(item.start),
        end: confirmed(item.end),
        thickness: confirmed(item.thickness),
        height: confirmed(item.height),
        baseElevation: confirmed(item.baseElevation),
      })),
      rooms: [],
      openings: [],
      virtualBoundaries: [],
      dimensions: [],
    };
    return openings.reduce((accepted, item, index) => {
      const host = project.walls[item.wall % project.walls.length];
      if (!host) return accepted;
      const last = accepted.openings.findLast(
        ({ wallId }) => wallId === host.id,
      );
      const lengthMm = Math.hypot(
        host.end.value.x - host.start.value.x,
        host.end.value.y - host.start.value.y,
      );
      const { touching } = item;
      const isAbove = touching === "above" && last !== undefined;
      const type = isAbove ? "window" : item.type;
      const offset =
        touching === "end"
          ? Math.max(0, lengthMm - item.width)
          : touching === "beside" && last
            ? last.offset.value + last.width.value
            : isAbove
              ? last.offset.value + 200
              : item.offset;
      // Uma sobra de parede de poucos micrômetros é real, mas as provas não a separam de uma lâmina
      const restMm = Math.abs(lengthMm - offset - item.width);
      if (restMm > 1e-6 && restMm < 0.05) return accepted;
      const next: Opening = {
        id: `o${String(index).padStart(2, "0")}`,
        type,
        wallId: host.id,
        offset: confirmed(offset),
        width: confirmed(item.width),
        height: confirmed(item.height),
        elevation: confirmed(
          isAbove
            ? last.elevation.value + last.height.value
            : type === "window"
              ? item.elevation
              : 0,
        ),
      };
      const candidate = {
        ...accepted,
        openings: [...accepted.openings, next],
      };
      return validateProject(candidate).ok ? candidate : accepted;
    }, project);
  })
  .filter(({ openings }) => openings.length > 0);

const build = (project: Project) => {
  const analysis = analyzeProject(project);
  const origin = sceneOriginOf(analysis.bounds);
  const result = buildWallMeshes(
    project,
    analysis,
    origin,
    MAX_SCENE_TRIANGLES,
  );
  const thresholds = buildThresholdMesh(
    project,
    analysis,
    origin,
    MAX_SCENE_TRIANGLES,
  );
  if (!result.ok) throw new Error(result.reason);
  if (!thresholds.ok) throw new Error(thresholds.reason);
  return { walls: result.walls, thresholds: thresholds.mesh, analysis };
};

it("líquida da análise, volume da conta e nenhuma lâmina", () => {
  fc.assert(
    fc.property(plan, (project) => {
      const { walls, thresholds, analysis } = build(project);
      const solids = walls.flatMap(({ solid }) => trianglesOf(solid));

      for (const surface of analysis.surfaces) {
        if (surface.kind !== "face" || !surface.available) continue;
        const drawn = walls.flatMap(({ solid }) =>
          trianglesOf(
            solid,
            (part) =>
              part.role === "face" &&
              part.origin.wallId === surface.wallId &&
              part.origin.side === surface.side &&
              part.origin.start === surface.start &&
              part.origin.end === surface.end,
          ),
        );
        // A análise desconta o vão inteiro, com até 1 mm a mais fora da face
        expect(Math.abs(areaOf(drawn) - surface.netAreaMm2 / 1e6)).toBeLessThan(
          1e-4,
        );
      }

      const wallsById = new Map(project.walls.map((item) => [item.id, item]));
      const bodiesM3 = analysis.wallBodies.reduce(
        (sum, { wallId, outline }) =>
          sum +
          (outline.reduce(
            (area, { start, end }) =>
              area + (start.x * end.y - end.x * start.y) / 2,
            0,
          ) *
            (wallsById.get(wallId)?.height.value ?? NaN)) /
            1e9,
        0,
      );
      const openingsM3 = analysis.openings.reduce((sum, item) => {
        if (!item.available) return NaN;
        const { deductions, wallId } = item;
        // Média do que cada face perde, que só difere quando a junção corta uma delas
        const lost = deductions.reduce((all, d) => all + d.areaMm2, 0) / 2;
        return (
          sum + (lost * (wallsById.get(wallId)?.thickness.value ?? NaN)) / 1e9
        );
      }, 0);
      expect(enclosedVolume(solids)).toBeCloseTo(bodiesM3 - openingsM3, 4);
      expect(coplanarOverlaps(solids, OVERLAP)).toEqual([]);

      // Por parede: duas que se invadem em até 1 mm são aceitas pelo Geometry Core como toque
      for (const { wallId, footprint } of walls)
        expect(
          coplanarOverlaps(
            [
              ...trianglesOf(footprint),
              ...trianglesOf(
                thresholds,
                (part) =>
                  part.role === "threshold" && part.origin.wallId === wallId,
              ),
            ],
            OVERLAP,
          ),
        ).toEqual([]);
    }),
    OPTIONS,
  );
}, 60_000);

it("cada parede, com os seus contatos, é fechada sozinha", () => {
  fc.assert(
    fc.property(plan, (project) => {
      const { walls } = build(project);
      for (const { wallId, solid, contacts, footprint } of walls) {
        const item = project.walls.find(({ id }) => id === wallId);
        const hasWindowOnFloor = project.openings.some(
          (o) =>
            o.wallId === wallId &&
            o.type === "window" &&
            o.elevation.value === 0,
        );
        // A marca no chão continua inteira sob uma janela que começa no piso: ela não tem soleira
        if (hasWindowOnFloor) continue;
        expect(
          openingResidual(
            [solid, ...contacts].flatMap((mesh) => trianglesOf(mesh)),
          ),
        ).toBeCloseTo(
          item?.baseElevation.value === 0 ? areaOf(trianglesOf(footprint)) : 0,
          4,
        );
      }
    }),
    OPTIONS,
  );
}, 60_000);

it("cada moldura é um sólido fechado", () => {
  fc.assert(
    fc.property(plan, (project) => {
      const frames = build(project).walls.flatMap((item) =>
        item.frames ? [item.frames] : [],
      );
      for (const mesh of frames)
        for (const part of mesh.parts)
          expect(
            openingResidual(trianglesOf(mesh, (other) => other === part)),
          ).toBeCloseTo(0, 5);
    }),
    OPTIONS,
  );
}, 60_000);

it("a ordem de paredes e vãos não muda a cena, e a entrada não é alterada", () => {
  fc.assert(
    fc.property(plan, (project) => {
      const before = JSON.stringify(project);
      const scene = build(project);
      const reversed = build({
        ...project,
        walls: project.walls.toReversed(),
        openings: project.openings.toReversed(),
      });

      expect(reversed.walls).toEqual(scene.walls);
      expect(reversed.thresholds).toEqual(scene.thresholds);
      expect(JSON.stringify(project)).toBe(before);
    }),
    OPTIONS,
  );
}, 60_000);

it("vão encostado na junção, em qualquer ângulo: o contato some e a face da vizinha aparece", () => {
  const measures = fc.record({
    angle: fc.double({ min: 0, max: 2 * Math.PI, noNaN: true }),
    hostThickness: fc.constantFrom(80, 150, 200),
    branchThickness: fc.constantFrom(80, 100, 150),
    hostHeight: fc.constantFrom(700, 1500, 2700),
    branchHeight: fc.constantFrom(1500, 2700),
    elevation: fc.constantFrom(0, 300),
    /** Dentro da junção, até a tolerância de 1 mm. */
    inside: fc.constantFrom(0, 0, 0.4),
  });
  fc.assert(
    fc.property(measures, (m) => {
      const at = (along: number, side: number) =>
        confirmed({
          x: along * Math.cos(m.angle) - side * Math.sin(m.angle),
          y: along * Math.sin(m.angle) + side * Math.cos(m.angle),
        });
      const base = confirmed(0);
      const project: Project = {
        schemaVersion: 1,
        kind: "project",
        id: "tee",
        name: "T",
        unit: "mm",
        walls: [
          {
            id: "host",
            start: at(-2000, 0),
            end: at(2000, 0),
            thickness: confirmed(m.hostThickness),
            height: confirmed(m.hostHeight),
            baseElevation: base,
          },
          {
            id: "branch",
            start: at(0, 0),
            end: at(0, 3000),
            thickness: confirmed(m.branchThickness),
            height: confirmed(m.branchHeight),
            baseElevation: base,
          },
        ],
        rooms: [],
        openings: [
          {
            id: "window",
            type: "window",
            wallId: "branch",
            offset: confirmed(m.hostThickness / 2 - m.inside),
            width: confirmed(800),
            height: confirmed(1000),
            elevation: confirmed(m.elevation),
          },
        ],
        virtualBoundaries: [],
        dimensions: [],
      };
      expect(validateProject(project).ok).toBe(true);
      const { walls } = build(project);
      const solids = walls.flatMap(({ solid }) => trianglesOf(solid));

      // Contato = altura em que as duas paredes existem, fora do vão
      const common = Math.min(m.hostHeight, m.branchHeight);
      const lost =
        Math.min(common, m.elevation + 1000) - Math.min(common, m.elevation);
      for (const { contacts } of walls)
        expect(
          areaOf(contacts.flatMap((mesh) => trianglesOf(mesh))),
        ).toBeCloseTo(((common - lost) * m.branchThickness) / 1e6, 5);
      const hostM2 = (4000 * m.hostThickness) / 1e6;
      const branchM2 = ((3000 - m.hostThickness / 2) * m.branchThickness) / 1e6;
      const windowM2 = ((800 - m.inside) * m.branchThickness) / 1e6;
      expect(enclosedVolume(solids)).toBeCloseTo(
        (hostM2 * m.hostHeight + branchM2 * m.branchHeight) / 1000 - windowM2,
        4,
      );
      expect(openingResidual(solids)).toBeCloseTo(
        hostM2 + branchM2 - (m.elevation === 0 ? windowM2 : 0),
        4,
      );
      expect(coplanarOverlaps(solids, OVERLAP)).toEqual([]);
    }),
    OPTIONS,
  );
}, 60_000);
