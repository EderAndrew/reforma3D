import type { Analysis } from "@repo/geometry/analysis";
import type { OpeningType, WallSide } from "@repo/geometry/project";
import type { Point } from "@repo/geometry/shapes";
import type { ScenePoint } from "../coordinates.ts";

/**
 * Montagem de `PartMesh` (data-model.md): triângulos sem índice, uma normal por vértice e a tabela que liga cada
 * trecho à sua origem no projeto (FR-070, R-08). A contagem é conferida contra o limite **antes** de alocar
 * (SEC-002), e nenhum número não finito chega à saída (SEC-004). Uma falha devolve o motivo e nunca uma malha
 * parcial.
 */

type Space = Analysis["surfaces"][number]["space"];

/** Papel e origem de cada trecho, como na tabela de data-model.md. A cor é aplicada pelo app a partir deles. */
export type PartIdentity =
  | {
      readonly role: "face";
      readonly origin: {
        readonly wallId: string;
        readonly side: WallSide;
        readonly space: Space;
        /** Trecho da face em planta, no sentido dela, como em `SurfaceAnalysis`. */
        readonly start: Point;
        readonly end: Point;
      };
    }
  | {
      readonly role: "free-end";
      readonly origin: { readonly wallId: string; readonly space: Space };
    }
  | {
      readonly role: "top" | "bottom" | "footprint";
      readonly origin: { readonly wallId: string };
    }
  | {
      readonly role: "contact";
      readonly origin: { readonly wallId: string; readonly neighborId: string };
    }
  | {
      readonly role: "jamb" | "head" | "sill" | "frame" | "glass" | "threshold";
      readonly origin: {
        readonly wallId: string;
        readonly openingId: string;
        readonly openingType: OpeningType;
      };
    }
  | { readonly role: "floor"; readonly origin: { readonly roomId: string } };

export type PartRole = PartIdentity["role"];

/** Vértices em metros, na cena. A ordem anti-horária, vista de fora, define a normal. */
export type Triangle = readonly [ScenePoint, ScenePoint, ScenePoint];

export type PartSource = PartIdentity & {
  readonly triangles: readonly Triangle[];
};

/** Trecho de vértices contíguos: de `start` a `start + count − 1`. */
export type MeshPart = PartIdentity & {
  readonly start: number;
  readonly count: number;
};

export interface PartMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly parts: readonly MeshPart[];
}

export type FailureReason = "too-complex" | "generation-failed";

export type PartMeshResult =
  | { readonly ok: true; readonly mesh: PartMesh }
  | { readonly ok: false; readonly reason: FailureReason };

/** Só lê o tamanho das listas, sem tocar nos vértices. */
export function countTriangles(parts: readonly PartSource[]): number {
  return parts.reduce((sum, { triangles }) => sum + triangles.length, 0);
}

export function buildPartMesh(
  parts: readonly PartSource[],
  maxTriangles: number,
): PartMeshResult {
  const triangleCount = countTriangles(parts);
  if (triangleCount > maxTriangles) return { ok: false, reason: "too-complex" };

  const positions = new Float32Array(triangleCount * 9);
  const normals = new Float32Array(triangleCount * 9);
  const meshParts: MeshPart[] = [];
  let vertex = 0;

  for (const { triangles, ...identity } of parts) {
    if (triangles.length === 0) continue;
    const start = vertex;
    for (const triangle of triangles) {
      const normal = unitNormal(triangle);
      if (normal === null) return { ok: false, reason: "generation-failed" };
      for (const point of triangle) {
        positions.set(point, vertex * 3);
        normals.set(normal, vertex * 3);
        vertex += 1;
      }
    }
    meshParts.push({ ...identity, start, count: vertex - start });
  }

  // Um valor finito em precisão dupla ainda pode estourar a precisão simples.
  if (!positions.every(Number.isFinite))
    return { ok: false, reason: "generation-failed" };
  return { ok: true, mesh: { positions, normals, parts: meshParts } };
}

/** `null` para vértice não finito ou triângulo sem área, que não têm normal. */
function unitNormal([a, b, c]: Triangle): ScenePoint | null {
  if (![...a, ...b, ...c].every(Number.isFinite)) return null;
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const normal: ScenePoint = [
    uy * vz - uz * vy,
    uz * vx - ux * vz,
    ux * vy - uy * vx,
  ];
  const length = Math.hypot(...normal);
  if (!(length > 0) || !Number.isFinite(length)) return null;
  return [normal[0] / length, normal[1] / length, normal[2] / length];
}
