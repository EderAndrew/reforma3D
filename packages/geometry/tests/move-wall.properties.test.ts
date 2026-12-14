import fc from "fast-check";
import { expect, it, vi } from "vitest";
import { analyzeProject } from "@repo/geometry/analysis";
import { areEquivalent } from "@repo/geometry/equivalence";
import {
  moveWall,
  wallMoveOf,
  type WallMoveRequest,
} from "@repo/geometry/move-wall";
import { changedOpeningLinks } from "@repo/geometry/opening-links";
import { pendingPositionsOf } from "@repo/geometry/pending-positions";
import type { Project } from "@repo/geometry/project";
import { reverseWall } from "@repo/geometry/reverse-wall";
import { validateProject } from "@repo/geometry/validation";
import {
  buildOpening,
  buildProject,
  buildRoom,
  buildVirtualBoundary,
  buildWall,
} from "../src/fixtures/build.ts";

/**
 * Deslocamento em casas geradas, com semente fixa (SPEC-004, R-17, SC-004, SC-019). As casas têm colunas, cada uma
 * inteira, dividida por parede ou por limite virtual, e aberturas em lugares quaisquer.
 */

const OPTIONS = { seed: 4, numRuns: 600 };

// A CI é várias vezes mais lenta que um computador comum.
vi.setConfig({ testTimeout: 60_000 });

const column = fc.record({
  widthMm: fc.integer({ min: 12, max: 45 }).map((step) => step * 100),
  split: fc.constantFrom("none", "wall", "virtual"),
  at: fc.integer({ min: 12, max: 38 }).map((step) => step * 100),
  thicknessMm: fc.constantFrom(80, 100, 150),
});
const opening = fc.record({
  wall: fc.nat(),
  type: fc.constantFrom("door", "window", "passage"),
  offsetMm: fc.integer({ min: 1, max: 60 }).map((step) => step * 100),
  widthMm: fc.integer({ min: 4, max: 16 }).map((step) => step * 100),
});

const HEIGHT_MM = 5000;

const house = fc
  .record({
    columns: fc.array(column, { minLength: 1, maxLength: 3 }),
    openings: fc.array(opening, { maxLength: 8 }),
    reversed: fc.array(fc.nat(), { maxLength: 4 }),
  })
  .map(({ columns, openings, reversed }): Project => {
    const edges = columns.reduce<number[]>(
      (list, { widthMm }) => [...list, (list.at(-1) ?? 0) + widthMm],
      [0],
    );
    const right = edges.at(-1) ?? 0;
    const name = (kind: string, index: number) => `${kind}${String(index)}`;
    const dividers = edges
      .slice(1, -1)
      .map((x, index) =>
        buildWall(name("v", index + 1), [x, 0], [x, HEIGHT_MM], 100),
      );
    const splits = columns.flatMap(({ split, at, thicknessMm }, index) =>
      split === "wall"
        ? [
            buildWall(
              name("h", index),
              [edges[index] ?? 0, at],
              [edges[index + 1] ?? 0, at],
              thicknessMm,
            ),
          ]
        : [],
    );
    const walls = [
      buildWall("south", [0, 0], [right, 0], 150),
      buildWall("east", [right, 0], [right, HEIGHT_MM], 150),
      buildWall("north", [right, HEIGHT_MM], [0, HEIGHT_MM], 150),
      buildWall("west", [0, HEIGHT_MM], [0, 0], 150),
      ...dividers,
      ...splits,
    ];
    const rooms = columns.flatMap(({ split }, index) => {
      const sides = {
        left: [
          ...(index === 0 ? ["west"] : []),
          index === columns.length - 1 ? "east" : name("v", index + 1),
        ],
        right: index === 0 ? [] : [name("v", index)],
      };
      if (split === "none")
        return [
          buildRoom(name("room", index), "Ambiente", {
            left: [...sides.left, "south", "north"],
            right: sides.right,
          }),
        ];
      const own = split === "wall" ? [name("h", index)] : [];
      return [
        buildRoom(name("low", index), "Embaixo", {
          left: [...sides.left, "south"],
          right: [...sides.right, ...own],
        }),
        buildRoom(name("high", index), "Em cima", {
          left: [...sides.left, "north", ...own],
          right: sides.right,
        }),
      ];
    });
    const boundaries = columns.flatMap(({ split, at }, index) =>
      split === "virtual"
        ? [
            buildVirtualBoundary(
              name("line", index),
              [edges[index] ?? 0, at],
              [edges[index + 1] ?? 0, at],
              [name("low", index), name("high", index)],
            ),
          ]
        : [],
    );
    const base = buildProject("generated", "Casa", walls, rooms, boundaries);
    // Só entram as aberturas que cabem: o resto da casa continua útil.
    const furnished = openings.reduce<Project>(
      (project, { wall, type, offsetMm, widthMm }, index) => {
        const candidate: Project = {
          ...project,
          openings: [
            ...project.openings,
            buildOpening(
              name("o", index),
              type,
              walls[wall % walls.length]?.id ?? "south",
              { offsetMm, widthMm, heightMm: 2000 },
            ),
          ],
        };
        return validateProject(candidate).ok ? candidate : project;
      },
      base,
    );
    return reversed.reduce<Project>((project, index) => {
      const result = reverseWall(
        project,
        walls[index % walls.length]?.id ?? "south",
      );
      return result.ok ? result.value : project;
    }, furnished);
  })
  .filter((project) => validateProject(project).ok);

const request = fc.record({
  wall: fc.nat(),
  side: fc.constantFrom("left", "right"),
  distanceMm: fc.oneof(
    fc.integer({ min: 1, max: 60 }).map((step) => step * 50),
    fc.integer({ min: 1, max: 3000 }),
  ),
});

const requestOn = (
  { walls }: Project,
  {
    wall,
    side,
    distanceMm,
  }: { wall: number } & Omit<WallMoveRequest, "wallId">,
): WallMoveRequest => ({
  wallId: walls[wall % walls.length]?.id ?? "",
  side,
  distanceMm,
});

const opposite = { left: "right", right: "left" } as const;

const idsOf = ({ walls, rooms, openings, virtualBoundaries }: Project) => ({
  walls: walls.map(({ id }) => id),
  rooms,
  openings: openings.map(({ id, type, wallId }) => [id, type, wallId]),
  boundaries: virtualBoundaries.map(({ id, roomIds }) => [id, roomIds]),
});

const coordinatesOf = ({ walls, openings, virtualBoundaries }: Project) => [
  ...[...walls, ...virtualBoundaries].flatMap(({ start, end }) => [
    start.value.x,
    start.value.y,
    end.value.x,
    end.value.y,
  ]),
  ...openings.map(({ offset }) => offset.value),
];

it("um deslocamento aceito e válido mantém identidades e ligações, e a volta devolve as coordenadas", () => {
  const count = { accepted: 0, refused: 0, invalid: 0 };
  fc.assert(
    fc.property(house, request, (project, choice) => {
      const move = requestOn(project, choice);
      const result = moveWall(project, move);
      if (!result.ok) {
        count.refused += 1;
        return;
      }
      if (!validateProject(result.project).ok) {
        count.invalid += 1;
        return;
      }
      count.accepted += 1;
      expect(idsOf(result.project)).toEqual(idsOf(project));
      expect(
        changedOpeningLinks(
          analyzeProject(project),
          analyzeProject(result.project),
        ),
      ).toEqual([]);

      const back = moveWall(result.project, {
        ...move,
        side: opposite[move.side],
      });
      if (!back.ok) throw new Error(`A volta foi recusada: ${back.reason}`);
      const expected = coordinatesOf(project);
      coordinatesOf(back.project).forEach((value, index) => {
        expect(value).toBeCloseTo(expected[index] ?? Number.NaN, 6);
      });
    }),
    OPTIONS,
  );
  // Sem as duas respostas em quantidade, a propriedade não provaria nada.
  expect(count.accepted).toBeGreaterThan(100);
  expect(count.refused).toBeGreaterThan(100);
});

it("só muda o que está em `changed`, e tudo o que está nele fica pendente", () => {
  fc.assert(
    fc.property(house, request, (project, choice) => {
      const move = requestOn(project, choice);
      const result = moveWall(project, move);
      if (!result.ok) return;
      const name = (ref: { entity: string; id: string; field: string }) =>
        `${ref.entity} ${ref.id} ${ref.field}`;
      const changed = new Set(result.changed.map(name));
      const measures = ({ walls, openings, virtualBoundaries }: Project) => [
        ...walls.flatMap((wall) =>
          (["start", "end", "thickness", "height"] as const).map(
            (field) =>
              [
                name({ entity: "wall", id: wall.id, field }),
                wall[field],
              ] as const,
          ),
        ),
        ...openings.flatMap((item) =>
          (["offset", "width", "height", "elevation"] as const).map(
            (field) =>
              [
                name({ entity: "opening", id: item.id, field }),
                item[field],
              ] as const,
          ),
        ),
        ...virtualBoundaries.flatMap((item) =>
          (["start", "end"] as const).map(
            (field) =>
              [
                name({ entity: "virtualBoundary", id: item.id, field }),
                item[field],
              ] as const,
          ),
        ),
      ];
      const before = new Map(measures(project));
      for (const [key, measure] of measures(result.project))
        if (changed.has(key)) expect(measure.status).toBe("unconfirmed");
        else expect(measure).toBe(before.get(key));
      // A casa gerada é toda confirmada: a lista de revisão é exatamente o que mudou.
      expect(
        pendingPositionsOf(result.project, move.wallId).map(({ ref }) =>
          name(ref),
        ),
      ).toEqual(result.changed.map(name));
    }),
    OPTIONS,
  );
});

it("não depende do sentido da parede nem da ordem das listas", () => {
  fc.assert(
    fc.property(house, request, (project, choice) => {
      const move = requestOn(project, choice);
      const result = moveWall(project, move);

      const shuffled = moveWall(
        {
          ...project,
          walls: project.walls.toReversed(),
          openings: project.openings.toReversed(),
          virtualBoundaries: project.virtualBoundaries.toReversed(),
        },
        move,
      );
      const flipped = reverseWall(project, move.wallId);
      if (!flipped.ok) throw new Error("A parede existe.");
      const mirrored = moveWall(flipped.value, {
        ...move,
        side: opposite[move.side],
      });
      if (!result.ok) {
        expect(shuffled).toEqual(result);
        expect(mirrored).toEqual(result);
        return;
      }
      if (!shuffled.ok || !mirrored.ok)
        throw new Error("A mesma casa deu outra resposta.");
      expect(areEquivalent(shuffled.project, result.project)).toBe(true);
      const restored = reverseWall(mirrored.project, move.wallId);
      expect(restored.ok && areEquivalent(restored.value, result.project)).toBe(
        true,
      );
    }),
    OPTIONS,
  );
});

it("`wallMoveOf` e `moveWall` concordam sobre o que não pode se mover", () => {
  fc.assert(
    fc.property(house, request, (project, choice) => {
      const move = requestOn(project, choice);
      const allowed = wallMoveOf(project, move.wallId);
      if (allowed.available) return;
      expect(moveWall(project, move)).toEqual({
        ok: false,
        reason: allowed.reason,
        by: allowed.by,
      });
    }),
    OPTIONS,
  );
});
