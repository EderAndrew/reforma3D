import type { OpenedProject } from "@repo/renderer/open-project";
import { sceneOriginOf } from "@repo/renderer/coordinates";
import { viewpointOf, type Viewpoint } from "@repo/renderer/viewpoint";

/**
 * O que a pessoa escolhe ver (data-model.md `ViewState`, R-09). Não faz parte do projeto, não é gravado e não inclui a
 * câmera, que vive na cena (FR-130, FR-131).
 */

export type ViewMode = "overview" | "top" | "interior";

export interface ViewState {
  readonly mode: ViewMode;
  /** Ambiente da visão interna. `null` quando nenhum tem ponto de observação. */
  readonly roomId: string | null;
  readonly hideWalls: boolean;
  readonly shadows: boolean;
}

export type ViewAction =
  | { readonly type: "mode"; readonly mode: ViewMode }
  | { readonly type: "room"; readonly roomId: string }
  | { readonly type: "hideWalls"; readonly isOn: boolean }
  | { readonly type: "shadows"; readonly isOn: boolean }
  | { readonly type: "openProject" };

/** Por ambiente, na ordem do projeto. */
export type Viewpoints = ReadonlyMap<string, Viewpoint>;

export const viewpointsOf = ({
  analysis: { bounds, rooms },
}: Extract<OpenedProject, { kind: "ready" }>): Viewpoints => {
  const origin = sceneOriginOf(bounds);
  return new Map(
    rooms.map((room) => [
      room.id,
      // Num projeto pronto, todo ambiente tem polígono.
      viewpointOf({ polygon: room.available ? room.polygon : [] }, origin),
    ]),
  );
};

export const initialView = (viewpoints: Viewpoints): ViewState => ({
  mode: "overview",
  roomId: [...viewpoints].find(([, { available }]) => available)?.[0] ?? null,
  hideWalls: true,
  shadows: true,
});

/** Uma escolha que não pode ser atendida devolve o mesmo estado. `viewpoints` é sempre do projeto aberto. */
export function reduceView(
  state: ViewState,
  action: ViewAction,
  viewpoints: Viewpoints,
): ViewState {
  switch (action.type) {
    case "mode":
      return action.mode === "interior" && state.roomId === null
        ? state
        : { ...state, mode: action.mode };
    case "room":
      return viewpoints.get(action.roomId)?.available
        ? { ...state, roomId: action.roomId }
        : state;
    case "hideWalls":
      return { ...state, hideWalls: action.isOn };
    case "shadows":
      return { ...state, shadows: action.isOn };
    case "openProject":
      return initialView(viewpoints);
  }
}
