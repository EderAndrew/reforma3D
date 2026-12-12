/**
 * Formas em planta. X para a direita e Y para cima, em milímetros (ADR-0004).
 * Um vetor usa a mesma forma de um ponto: é a diferença entre dois deles.
 */

export interface Point {
  readonly x: number;
  readonly y: number;
}

export type Vector = Point;

export interface Segment {
  readonly start: Point;
  readonly end: Point;
}

/** Vértices em sequência. O último se liga ao primeiro, que não é repetido. */
export type Polygon = readonly Point[];

/** Retângulo envolvente, alinhado aos eixos. */
export interface Bounds {
  readonly min: Point;
  readonly max: Point;
}

export type Orientation = "counterclockwise" | "clockwise";

export type SegmentRelation =
  | { readonly kind: "disjoint" }
  | { readonly kind: "crossing"; readonly point: Point }
  | { readonly kind: "shared-endpoint"; readonly point: Point }
  | { readonly kind: "endpoint-on-segment"; readonly point: Point }
  | { readonly kind: "collinear-disjoint" }
  | { readonly kind: "overlap"; readonly start: Point; readonly end: Point }
  | { readonly kind: "coincident" };

export type PointLocation = "inside" | "outside" | "boundary";
