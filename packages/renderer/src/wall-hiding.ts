import type { ScenePoint } from "./coordinates.ts";
import type { HouseScene } from "./house-scene.ts";
import { HIDE_WALL_SINE, SHOW_WALL_SINE } from "./limits.ts";

type Wall = Pick<HouseScene["walls"][number], "wallId" | "outward">;

/**
 * Paredes externas entre a câmera e a casa (FR-120, R-06): as que têm a câmera do lado de fora da sua face externa. Só
 * conta a planta, e não a altura da câmera.
 *
 * `previous` é o resultado anterior, e mantém cada parede como está entre os dois limiares, para ela não piscar
 * (FR-124). Use `null` ao abrir, restaurar ou reativar: o resultado passa a depender só da câmera (FR-116). Quando nada
 * muda, devolve o próprio `previous`.
 */
export function hiddenWalls(
  walls: readonly Wall[],
  camera: ScenePoint,
  previous: ReadonlySet<string> | null,
): ReadonlySet<string> {
  const hidden = new Set<string>();
  let changed = previous === null;
  for (const { wallId, outward } of walls) {
    // Só as externas têm lado de fora.
    if (!outward) continue;
    const { point, direction } = outward;
    const dx = camera[0] - point[0];
    const dz = camera[2] - point[2];
    const outside = dx * direction[0] + dz * direction[2];
    // Sem dividir pela distância, que é zero com a câmera sobre a face.
    const distance = Math.hypot(dx, dz);
    const wasHidden = previous?.has(wallId) ?? false;
    const isHidden = wasHidden
      ? outside >= SHOW_WALL_SINE * distance
      : outside > HIDE_WALL_SINE * distance;
    if (isHidden) hidden.add(wallId);
    if (isHidden !== wasHidden) changed = true;
  }
  return changed || previous === null ? hidden : previous;
}
