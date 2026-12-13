import { describe, expect, it } from "vitest";
import { buildProject, buildWall } from "../fixtures/build.ts";
import { partitionedRoom } from "../fixtures/integrated.ts";
import { referenceHouse } from "../fixtures/reference-house.ts";
import { adjacentRooms, diagonalRoom, lShapedRoom } from "../fixtures/rooms.ts";
import { analyzeProject } from "../measurement/analyze.ts";
import type { BodyEdge, WallBody } from "../measurement/wall-bodies.ts";
import { signedArea } from "../math/planar.ts";
import type { Point } from "../math/shapes.ts";
import type { Project, Wall } from "../project/types.ts";
import { deriveWallGeometry } from "./contours.ts";

/**
 * Corpos das paredes (SPEC-003, contrato E1, ADR-0008). Os valores foram feitos à mão em
 * specs/003-procedural-3d-rendering/contracts/fixtures.md e nas contas abaixo: não os copie da saída.
 */

const MM2_PER_M2 = 1_000_000;

const polygonOf = ({ outline }: WallBody): Point[] =>
  outline.map(({ start }) => start);

const areaOf = (body: WallBody) => signedArea(polygonOf(body));

const bodiesOf = (project: Project) => analyzeProject(project).wallBodies;

const totalM2 = (project: Project) =>
  bodiesOf(project).reduce((sum, body) => sum + areaOf(body), 0) / MM2_PER_M2;

const areasByWall = (project: Project) =>
  bodiesOf(project).map((body) => [
    body.wallId,
    Number((areaOf(body) / MM2_PER_M2).toFixed(6)),
  ]);

const plan = (...walls: Wall[]) => buildProject("plan", "Planta", walls);

/** Cruzamento próprio entre lados não vizinhos, com folga do erro binário. Toques e lados alinhados valem. */
function crossesItself(points: readonly Point[]): boolean {
  const n = points.length;
  const side = (a: Point, b: Point, c: Point) => {
    const value =
      ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) /
      Math.hypot(b.x - a.x, b.y - a.y);
    return Math.abs(value) <= 1e-6 ? 0 : Math.sign(value);
  };
  for (let i = 0; i < n; i += 1)
    for (let j = i + 2; j < n; j += 1) {
      if (i === 0 && j === n - 1) continue;
      const [a, b, c, d] = [
        points[i],
        points[(i + 1) % n],
        points[j],
        points[(j + 1) % n],
      ] as [Point, Point, Point, Point];
      if (
        side(a, b, c) * side(a, b, d) < 0 &&
        side(c, d, a) * side(c, d, b) < 0
      )
        return true;
    }
  return false;
}

describe("área dos corpos, feita à mão", () => {
  it.each([
    // Faces de fora: 5,90 × 4,30 = 25,37. Áreas úteis: 12,00 + 10,00.
    ["B", adjacentRooms.project, 3.37],
    // Contorno externo: 5,30 × 4,30 − 2,00 × 2,00 = 18,79. Área útil: 16,00.
    ["C", lShapedRoom.project, 2.79],
    // Faixa de 0,15 m em volta de um polígono convexo: 20,00 × 0,15 + 0,15² × (3 + tg 18,43° + tg 26,57°).
    ["D", diagonalRoom.project, 3.08625],
    // 18,00 × 0,15 + 0,15² × 4 = 2,79, mais a divisória de 2,00 × 0,10.
    ["J", partitionedRoom.project, 2.99],
    // contracts/fixtures.md: 10,30 × 6,40 − 59,62.
    ["F", referenceHouse.project, 6.3],
  ] as const)("Fixture %s: %d m²", (_, project, expected) => {
    expect(totalM2(project)).toBeCloseTo(expected, 6);
  });

  it("Fixture F: um corpo por parede", () => {
    const ids = bodiesOf(referenceHouse.project).map(({ wallId }) => wallId);
    expect(ids.toSorted()).toEqual(
      referenceHouse.project.walls.map(({ id }) => id).toSorted(),
    );
  });
});

describe("dono do miolo (R-02)", () => {
  it("cruz: a mais grossa passa inteira, e a outra vira dois corpos (Fixture M)", () => {
    expect(
      areasByWall(
        plan(
          buildWall("a", [-2000, 0], [2000, 0], 150),
          buildWall("b", [0, -2000], [0, 2000], 100),
        ),
      ),
    ).toEqual([
      // 4,00 × 0,15
      ["a", 0.6],
      // (2,00 − 0,075) × 0,10, de cada lado
      ["b", 0.1925],
      ["b", 0.1925],
    ]);
  });

  it("cruz de mesma espessura: vence o menor identificador", () => {
    expect(
      areasByWall(
        plan(
          buildWall("b", [-2000, 0], [2000, 0], 100),
          buildWall("a", [0, -2000], [0, 2000], 100),
        ),
      ).map(([wallId]) => wallId),
    ).toEqual(["a", "b", "b"]);
  });

  it("T: a parede que passa fica com o miolo, e o ramo para na face dela", () => {
    expect(
      areasByWall(
        plan(
          buildWall("host", [0, 0], [4000, 0], 150),
          buildWall("branch", [2000, 0], [2000, 2000], 100),
        ),
      ),
    ).toEqual([
      // (2,00 − 0,075) × 0,10
      ["branch", 0.1925],
      ["host", 0.6],
    ]);
  });

  it("L: as duas dividem o canto na diagonal, com áreas iguais quando as espessuras são iguais", () => {
    // Cada braço tem 2,00 m no eixo e 0,10 m de espessura. O quadrado do canto, 0,10 × 0,10, é dividido ao meio.
    // 2,00 × 0,10 − 0,05 × 0,10 + 0,10 × 0,10 / 2 = 0,2
    expect(
      areasByWall(
        plan(
          buildWall("a", [0, 0], [2000, 0], 100),
          buildWall("b", [0, 0], [0, 2000], 100),
        ),
      ),
    ).toEqual([
      ["a", 0.2],
      ["b", 0.2],
    ]);
  });

  it("degrau: a parede mais grossa fica com a extremidade livre do degrau", () => {
    const [thick, thin] = bodiesOf(
      plan(
        buildWall("thick", [0, 0], [1000, 0], 200),
        buildWall("thin", [1000, 0], [2000, 0], 100),
      ),
    );
    expect(thick && areaOf(thick)).toBe(200_000);
    expect(thin && areaOf(thin)).toBe(100_000);
    expect(
      thick?.outline.filter(
        (edge) => edge.kind === "surface" && edge.surface.kind === "free-end",
      ),
    ).toHaveLength(3);
  });

  it("três paredes que terminam juntas: a mais grossa fica com o miolo", () => {
    const bodies = bodiesOf(
      plan(
        buildWall("a", [0, 0], [1000, 0], 100),
        buildWall("b", [0, 0], [-700, 900], 150),
        buildWall("c", [0, 0], [-700, -900], 80),
      ),
    );
    const contacts = (wallId: string) =>
      bodies
        .find((body) => body.wallId === wallId)
        ?.outline.flatMap((edge) =>
          edge.kind === "contact" ? [edge.wallId] : [],
        )
        .toSorted();
    expect(contacts("b")).toEqual(["a", "c"]);
    expect(contacts("a")).toEqual(["b"]);
    expect(contacts("c")).toEqual(["b"]);
  });
});

const cases: readonly [string, Project][] = [
  ["B", adjacentRooms.project],
  ["C", lShapedRoom.project],
  ["D", diagonalRoom.project],
  ["J", partitionedRoom.project],
  ["F", referenceHouse.project],
  [
    "diagonais do mesmo lado",
    plan(
      buildWall("a", [-2000, 0], [2000, 0], 150),
      buildWall("b", [0, 0], [1000, 1500], 100),
      buildWall("c", [0, 0], [-1000, 1500], 100),
    ),
  ],
  [
    "degrau em T",
    plan(
      buildWall("a", [0, 0], [1000, 0], 200),
      buildWall("b", [1000, 0], [2000, 0], 100),
      buildWall("c", [1000, 0], [1000, 1000], 300),
    ),
  ],
];

describe.each(cases)("forma dos corpos: %s", (_, project) => {
  const bodies = bodiesOf(project);

  it("polígonos simples, no sentido anti-horário e sem lado nulo", () => {
    for (const body of bodies) {
      expect(areaOf(body)).toBeGreaterThan(0);
      expect(crossesItself(polygonOf(body))).toBe(false);
      for (const { start, end } of body.outline)
        expect(Math.hypot(end.x - start.x, end.y - start.y)).toBeGreaterThan(
          1e-6,
        );
      // Cada lado termina onde o próximo começa.
      body.outline.forEach(({ end }, index) => {
        const next = body.outline[(index + 1) % body.outline.length];
        expect(next?.start).toEqual(end);
      });
    }
  });

  it("todo contato tem o par no corpo da outra parede, no mesmo lugar e em sentido oposto", () => {
    const contacts = bodies.flatMap(({ wallId, outline }) =>
      outline.flatMap((edge) =>
        edge.kind === "contact" ? [{ from: wallId, edge }] : [],
      ),
    );
    expect(contacts.length).toBeGreaterThan(0);
    for (const { from, edge } of contacts) {
      const covered = contacts
        .filter(
          (other) => other.from === edge.wallId && other.edge.wallId === from,
        )
        .reduce((sum, other) => sum + overlapOpposite(edge, other.edge), 0);
      expect(covered).toBeCloseTo(
        Math.hypot(edge.end.x - edge.start.x, edge.end.y - edge.start.y),
        6,
      );
    }
  });
});

/** Comprimento em comum de dois lados na mesma reta e em sentidos opostos. Zero nos demais casos. */
function overlapOpposite(a: BodyEdge, b: BodyEdge): number {
  const length = Math.hypot(a.end.x - a.start.x, a.end.y - a.start.y);
  const unit = {
    x: (a.end.x - a.start.x) / length,
    y: (a.end.y - a.start.y) / length,
  };
  const offset = (p: Point) =>
    (p.x - a.start.x) * unit.x + (p.y - a.start.y) * unit.y;
  const away = (p: Point) =>
    Math.abs((p.x - a.start.x) * unit.y - (p.y - a.start.y) * unit.x);
  if (away(b.start) > 1e-6 || away(b.end) > 1e-6) return 0;
  const [from, to] = [offset(b.end), offset(b.start)];
  if (to <= from) return 0;
  return Math.max(0, Math.min(length, to) - Math.max(0, from));
}

describe("ligação com a geometria", () => {
  it("não muda nenhum resultado anterior da análise", () => {
    const geometry = deriveWallGeometry(referenceHouse.project.walls);
    expect(geometry.issues).toEqual([]);
    expect(geometry.bodies).toHaveLength(8);
  });

  it("com erro entre paredes, não há corpos", () => {
    const geometry = deriveWallGeometry([
      buildWall("a", [0, 0], [4000, 0], 150),
      buildWall("b", [0, 0], [4000, 0], 150),
    ]);
    expect(geometry.issues).not.toEqual([]);
    expect(geometry.bodies).toEqual([]);
  });
});
