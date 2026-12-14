import type { Analysis } from "@repo/geometry/analysis";
import type { Project } from "@repo/geometry/project";
import {
  type SceneOrigin,
  type ScenePoint,
  sceneOriginOf,
  toScene,
} from "./coordinates.ts";
import { MAX_SCENE_TRIANGLES } from "./limits.ts";
import { buildFloorMesh } from "./mesh/floor.ts";
import { buildThresholdMesh } from "./mesh/opening.ts";
import type { FailureReason, PartMesh } from "./mesh/part-mesh.ts";
import { buildWallMeshes, type WallMesh } from "./mesh/wall-solid.ts";

/**
 * Cena inteira da casa (contracts/renderer-api.md, FR-004, FR-005). Só reúne o que `mesh/` gera a partir da análise.
 * É descartável: nada aqui é gravado nem volta para o projeto.
 */

/** data-model.md `HouseScene`. Posições em metros. */
export interface HouseScene {
  readonly origin: SceneOrigin;
  /** Caixa da casa. Começa no piso quando há algum, mesmo com todas as paredes acima dele. */
  readonly bounds: { readonly min: ScenePoint; readonly max: ScenePoint };
  /** Uma por parede, em ordem de identificador. */
  readonly walls: readonly WallMesh[];
  readonly floors: PartMesh;
  readonly thresholds: PartMesh;
  /** De todas as malhas, inclusive as que só aparecem com uma parede oculta. */
  readonly triangleCount: number;
}

export type HouseSceneResult =
  | { readonly ok: true; readonly scene: HouseScene }
  | { readonly ok: false; readonly reason: FailureReason };

/**
 * `fixedOrigin` (S2, contracts/editor-api.md) mantém a cena parada quando a casa muda de tamanho: sem ele, a origem
 * é o centro dos limites. Espera o projeto e a análise que `openProject` devolveu em `ready`: o tipo não prova validade. Uma falha nunca
 * devolve parte da casa (EC-26). Cada malha é contada antes de ser alocada e só recebe o que resta do limite, e por
 * isso a soma alocada nunca passa dele (SEC-002).
 */
export function buildHouseScene(
  project: Project,
  analysis: Analysis,
  fixedOrigin?: SceneOrigin,
): HouseSceneResult {
  const bounds = analysis.bounds;
  if (bounds === null && project.walls.length > 0)
    return { ok: false, reason: "generation-failed" };
  const origin = fixedOrigin ?? sceneOriginOf(bounds);
  if (![origin.xMm, origin.yMm].every(Number.isFinite))
    return { ok: false, reason: "generation-failed" };
  const box = boundsOf(bounds, origin, project.rooms.length > 0);
  // Não passam pelas malhas, mas posicionam a câmera (SEC-004).
  if (![...box.min, ...box.max].every(Number.isFinite))
    return { ok: false, reason: "generation-failed" };

  const floors = buildFloorMesh(analysis, origin, MAX_SCENE_TRIANGLES);
  if (!floors.ok) return floors;
  const afterFloors = MAX_SCENE_TRIANGLES - trianglesIn(floors.mesh);
  const thresholds = buildThresholdMesh(project, analysis, origin, afterFloors);
  if (!thresholds.ok) return thresholds;
  const left = afterFloors - trianglesIn(thresholds.mesh);
  const walls = buildWallMeshes(project, analysis, origin, left);
  if (!walls.ok) return walls;

  return {
    ok: true,
    scene: {
      origin,
      bounds: box,
      walls: walls.walls,
      floors: floors.mesh,
      thresholds: thresholds.mesh,
      triangleCount: MAX_SCENE_TRIANGLES - left + walls.triangleCount,
    },
  };
}

const trianglesIn = ({ positions }: PartMesh): number => positions.length / 9;

/** Sem paredes, uma caixa de tamanho zero na origem. O Y da planta é −Z na cena, e por isso as pontas se trocam. */
function boundsOf(
  bounds: Analysis["bounds"],
  origin: SceneOrigin,
  hasFloor: boolean,
): HouseScene["bounds"] {
  if (bounds === null) return { min: [0, 0, 0], max: [0, 0, 0] };
  const { min, max, minElevationMm, maxElevationMm } = bounds;
  return {
    min: toScene(
      { x: min.x, y: max.y, z: hasFloor ? 0 : minElevationMm },
      origin,
    ),
    max: toScene({ x: max.x, y: min.y, z: maxElevationMm }, origin),
  };
}
