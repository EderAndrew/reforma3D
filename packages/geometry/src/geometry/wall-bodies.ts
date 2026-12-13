import { COMPUTATION_EPSILON_MM } from "../limits.ts";
import { distanceBetween, dot, subtract } from "../math/planar.ts";
import type { Point, Polygon } from "../math/shapes.ts";
import { WallConflicts } from "./conflicts.ts";
import { type Axis, type Node, type Ray, turnBetween } from "./junctions.ts";

/**
 * Corpo de cada parede em planta, a partir dos mesmos nós e cantos do percurso das faces (ADR-0008, SPEC-003 E1).
 * Não muda nenhum resultado existente e não é a área ocupada por paredes (SPEC-002, FR-085). Uso interno.
 *
 * Regras do encontro:
 * 1. Paredes que terminam no mesmo ponto dividem o canto na linha entre os cantos interno e externo.
 * 2. Uma parede que passa pelo encontro fica com o miolo. As demais param na face dela.
 * 3. Entre várias que passam, vence a mais grossa e, em empate, a de menor identificador.
 * 4. Se nenhuma passa, a mesma ordem escolhe a dona, entre as que formam degrau quando há um.
 */

/**
 * O que fica em cada lado do corpo. `own` é uma face ou extremidade livre da própria parede, e `contact`, o
 * encontro com outra parede, conhecido pelo nó em que o lado nasce.
 */
export type ShapeSide =
  | { readonly kind: "own" }
  | { readonly kind: "contact"; readonly wallId: string };

export interface WallShape {
  readonly wallId: string;
  /** No sentido anti-horário, sem pontos repetidos. */
  readonly polygon: Polygon;
  /** `sides[i]` é o lado que vai de `polygon[i]` ao ponto seguinte. */
  readonly sides: readonly ShapeSide[];
}

const OWN: ShapeSide = { kind: "own" };

/** Ponto, ou dois pontos quando há ponta livre ou degrau, entre dois trechos vizinhos de um nó. */
type Turn = readonly Point[];

interface NodeShape {
  /** `turns[i]` vai da face do raio `i + 1` até a face do raio `i`. */
  readonly turns: readonly Turn[];
  readonly owner: Axis;
  readonly passes: boolean;
}

/** Espera nós sem conflito: com erro entre paredes, os corpos não são usados. Custo linear nos trechos. */
export function shapeWalls(
  axes: readonly Axis[],
  nodes: readonly Node[],
): WallShape[] {
  // Os erros de ângulo já foram registrados no percurso das faces.
  const scratch = new WallConflicts();
  const shapes = new Map(nodes.map((node) => [node, shapeNode(node, scratch)]));
  const shapeOf = (node: Node): NodeShape => {
    const shape = shapes.get(node);
    if (!shape) throw new Error("Todo trecho termina em um nó conhecido");
    return shape;
  };
  const raysByAxis = Map.groupBy(
    nodes.flatMap(({ rays }) => rays).filter(({ side }) => side === "left"),
    ({ axis }) => axis,
  );

  return axes.flatMap((axis) => {
    const pieces = (raysByAxis.get(axis) ?? [])
      .map((ray) => ({ ray, from: ray.reverse.to }))
      .sort((a, b) => offsetOf(axis, a.from) - offsetOf(axis, b.from));
    const groups: (typeof pieces)[] = [];
    let group: typeof pieces = [];
    pieces.forEach((piece, index) => {
      group.push(piece);
      const end = shapeOf(piece.ray.to);
      // O corpo atravessa o nó só quando esta parede passa por ele e fica com o miolo.
      if (index === pieces.length - 1 || end.owner !== axis || !end.passes) {
        groups.push(group);
        group = [];
      }
    });
    return groups.map((parts) => ({
      wallId: axis.wallId,
      ...outlineOf(axis, parts, shapeOf),
    }));
  });
}

function shapeNode(node: Node, conflicts: WallConflicts): NodeShape {
  const { rays } = node;
  const turns = rays.map((ray, index) =>
    turnBetween(cyclic(rays, index + 1).reverse, ray, conflicts),
  );
  const counts = new Map<Axis, number>();
  for (const { axis } of rays) counts.set(axis, (counts.get(axis) ?? 0) + 1);
  const passing = [...counts].filter(([, count]) => count === 2);
  const steps =
    rays.length > 1
      ? turns.flatMap((turn, index) =>
          turn.length === 2
            ? [thickerOf(rays[index]?.axis, cyclic(rays, index + 1).axis)]
            : [],
        )
      : [];
  const pool =
    passing.length > 0
      ? passing.map(([axis]) => axis)
      : steps.length > 0
        ? steps
        : [...counts.keys()];
  const owner = pool.reduce((best, axis) => thickerOf(best, axis));
  return { turns, owner, passes: counts.get(owner) === 2 };
}

/** Mais grossa e, em empate, a de menor identificador. A mesma regra do degrau em `contours.ts`. */
function thickerOf(a: Axis | undefined, b: Axis): Axis {
  if (!a) return b;
  const difference = a.halfThicknessMm - b.halfThicknessMm;
  if (difference === 0) return a.wallId < b.wallId ? a : b;
  return difference > 0 ? a : b;
}

/**
 * Pontos do contorno, no sentido anti-horário: lado direito na ida, ponta, lado esquerdo na volta. Cada ponto
 * leva o tipo do lado que começa nele.
 */
function outlineOf(
  axis: Axis,
  parts: readonly { readonly ray: Ray; readonly from: Node }[],
  shapeOf: (node: Node) => NodeShape,
): { polygon: Polygon; sides: ShapeSide[] } {
  const points: Point[] = [];
  const sides: ShapeSide[] = [];
  const add = (point: Point | undefined, side: ShapeSide) => {
    if (!point) throw new Error("Todo canto existe");
    const last = points.at(-1);
    // Um ponto repetido não abre lado novo: o lado que começa nele é o que vem depois.
    if (last && distanceBetween(last, point) <= COMPUTATION_EPSILON_MM)
      sides[sides.length - 1] = side;
    else {
      points.push(point);
      sides.push(side);
    }
  };
  const indexIn = (node: Node, ray: Ray) => node.rays.indexOf(ray);
  /** Entrada do trecho `index` no nó: canto à direita e canto à esquerda de quem sai por ele. */
  const mouth = (node: Node, index: number) => {
    const { turns } = shapeOf(node);
    return {
      right: cyclic(turns, index - 1)[0],
      left: cyclic(turns, index).at(-1),
    };
  };
  /**
   * Cantos do nó, no sentido anti-horário, do lado esquerdo do trecho `from` ao direito do trecho `to`. Entre o
   * último ponto de um canto e o primeiro do seguinte fica a boca do trecho do meio: se ele é de outra parede, o
   * lado é o contato com ela. Entre os dois pontos de um mesmo canto fica uma extremidade livre desta parede.
   */
  const core = (node: Node, from: number, to: number) => {
    const { turns } = shapeOf(node);
    for (let m = from; ; m = (m + 1) % turns.length) {
      // Do lado em que a parede só segue reto, o ponto do nó não é canto. Quando outra parede invade a face
      // perto dele, ele pode até ficar além do fim real da face, e por isso não entra no contorno.
      const isStraight =
        turns.length > 1 &&
        cyclic(turns, m).length === 1 &&
        cyclic(node.rays, m).axis === cyclic(node.rays, m + 1).axis;
      if (!isStraight) {
        const corner = [...cyclic(turns, m)].reverse();
        const across = cyclic(node.rays, m + 1).axis;
        corner.forEach((point, index) => {
          add(
            point,
            index < corner.length - 1 || across === axis
              ? OWN
              : { kind: "contact", wallId: across.wallId },
          );
        });
      }
      if ((m + 1) % turns.length === to) break;
    }
  };
  const ownerOf = (node: Node) => shapeOf(node).owner;

  const first = parts[0];
  if (!first) throw new Error("Toda parede tem ao menos um trecho");
  add(mouth(first.from, indexIn(first.from, first.ray)).right, OWN);
  parts.forEach(({ ray }, index) => {
    const node = ray.to;
    const arriving = indexIn(node, ray.reverse);
    const next = parts[index + 1];
    if (next) core(node, arriving, indexIn(node, next.ray));
    else if (ownerOf(node) === axis) core(node, arriving, arriving);
    else {
      // Quem não é dono do encontro termina na face de quem é.
      const { left, right } = mouth(node, arriving);
      add(left, { kind: "contact", wallId: ownerOf(node).wallId });
      add(right, OWN);
    }
  });
  for (let index = parts.length - 1; index > 0; index -= 1) {
    const part = parts[index];
    const previous = parts[index - 1];
    if (!part || !previous) continue;
    core(
      part.from,
      indexIn(part.from, part.ray),
      indexIn(part.from, previous.ray.reverse),
    );
  }
  const start = indexIn(first.from, first.ray);
  if (ownerOf(first.from) === axis) core(first.from, start, start);
  else
    add(mouth(first.from, start).left, {
      kind: "contact",
      wallId: ownerOf(first.from).wallId,
    });

  // O último ponto pode repetir o primeiro. O lado que sai dele some, e o anterior passa a fechar o contorno.
  const repeatsFirst = () => {
    const [head] = points;
    const tail = points.at(-1);
    return (
      points.length > 1 &&
      head !== undefined &&
      tail !== undefined &&
      distanceBetween(head, tail) <= COMPUTATION_EPSILON_MM
    );
  };
  while (repeatsFirst()) {
    points.pop();
    sides.pop();
  }
  return { polygon: points, sides };
}

const offsetOf = (axis: Axis, node: Node): number =>
  dot(subtract(node.point, axis.start), axis.direction);

function cyclic<T>(items: readonly T[], index: number): T {
  const item = items.at(((index % items.length) + items.length) % items.length);
  if (item === undefined) throw new Error("A lista não pode estar vazia");
  return item;
}
