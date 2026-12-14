/**
 * Contas das câmeras quando só a casa muda (SPEC-004, FR-081, FR-082, EC-32, EC-72, SC-009). A câmera da pessoa não se
 * move por causa de uma edição, mesmo que a casa cresça ou encolha. Os controles prendem a câmera aos limites a cada
 * quadro, e por isso os limites novos são alargados até caber onde ela já está.
 */
import type { OverviewFraming, TopFraming } from "@repo/renderer/framing";
import type { SceneOrigin, ScenePoint } from "@repo/renderer/coordinates";
import type { Polygon } from "@repo/geometry/shapes";
import { keepsViewpoint } from "@repo/renderer/viewpoint";

const distanceBetween = (a: ScenePoint, b: ScenePoint): number =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Menor distância do que é desenhado, como em `frameOverview`. */
const MIN_NEAR_M = 0.05;

/** Os limites da visão 3D para a casa de agora. No enquadramento inicial, são os dele. */
export function overviewLimits(
  framing: OverviewFraming,
  held: { readonly target: ScenePoint; readonly distance: number },
) {
  const shift = distanceBetween(held.target, framing.target);
  const tooClose = Math.max(framing.minDistance - held.distance, 0);
  const tooFar = Math.max(held.distance - framing.maxDistance, 0);
  return {
    minDistance: framing.minDistance - tooClose,
    maxDistance: framing.maxDistance + tooFar,
    // A casa pode estar mais perto ou mais longe do que o enquadramento supõe: nada dela pode ser cortado.
    near:
      shift + tooClose > 0
        ? Math.max(framing.near - shift - tooClose, MIN_NEAR_M)
        : framing.near,
    far: framing.far + shift + tooFar,
  };
}

/** Os limites da vista superior. Sem perspectiva, a altura não muda a imagem, e só o alcance a acompanha. */
export function topLimits(
  framing: TopFraming,
  held: { readonly zoom: number; readonly height: number },
) {
  const above = held.height - framing.position[1];
  return {
    minZoom: Math.min(framing.zoom, held.zoom),
    maxZoom: Math.max(framing.maxZoom, held.zoom),
    near: framing.near + above,
    far: framing.far + above,
  };
}

/**
 * Onde a visão interna fica depois de uma alteração: onde estava, enquanto ainda está dentro do ambiente com 300 mm de
 * folga, e no ponto de observação novo quando deixou de estar (EC-72). Devolve o mesmo objeto quando não se move.
 */
export function interiorPosition(
  held: ScenePoint,
  viewpointPosition: ScenePoint,
  room: { readonly polygon: Polygon },
  origin: SceneOrigin,
): ScenePoint {
  return keepsViewpoint(held, room, origin) ? held : viewpointPosition;
}
