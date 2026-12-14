import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import type { Project } from "@repo/geometry/project";
import { openProject } from "@repo/renderer/open-project";
import type { Viewpoint } from "@repo/renderer/viewpoint";
import { describe, expect, it } from "vitest";

import {
  initialView,
  keepView,
  reduceView,
  viewpointsOf,
  type ViewAction,
  type ViewState,
  type Viewpoints,
} from "./view-state";

const OPEN: Viewpoint = {
  available: true,
  position: [0, 1.6, 0],
  direction: [1, 0, 0],
};
const NARROW: Viewpoint = { available: false, reason: "too-narrow" };

const house: Viewpoints = new Map<string, Viewpoint>([
  ["shaft", NARROW],
  ["living", OPEN],
  ["kitchen", OPEN],
]);
const withoutViewpoint: Viewpoints = new Map([["shaft", NARROW]]);

const after = (
  actions: readonly ViewAction[],
  viewpoints: Viewpoints = house,
): ViewState =>
  actions.reduce<ViewState>(
    (state, action) => reduceView(state, action, viewpoints),
    initialView(viewpoints),
  );

describe("estado inicial", () => {
  it("é a visão 3D, com o primeiro ambiente que tem ponto, paredes da frente ocultas e sombras", () => {
    expect(initialView(house)).toEqual({
      mode: "overview",
      roomId: "living",
      hideWalls: true,
      shadows: true,
    });
  });

  it.each([
    ["sem ambientes", new Map<string, Viewpoint>()],
    ["sem ponto válido", withoutViewpoint],
  ])("casa %s não tem ambiente para a visão interna", (_, viewpoints) => {
    expect(initialView(viewpoints).roomId).toBeNull();
  });
});

describe("ações", () => {
  it("trocar de modo mantém o ambiente e as escolhas de paredes e sombras", () => {
    const state = after([
      { type: "hideWalls", isOn: false },
      { type: "shadows", isOn: false },
      { type: "room", roomId: "kitchen" },
      { type: "mode", mode: "interior" },
      { type: "mode", mode: "top" },
    ]);
    expect(state).toEqual({
      mode: "top",
      roomId: "kitchen",
      hideWalls: false,
      shadows: false,
    });
  });

  it.each([
    ["sem ambientes", new Map<string, Viewpoint>()],
    ["sem ponto válido", withoutViewpoint],
  ])("casa %s não aceita a visão interna, e aceita as outras", (_, rooms) => {
    expect(after([{ type: "mode", mode: "interior" }], rooms).mode).toBe(
      "overview",
    );
    expect(after([{ type: "mode", mode: "top" }], rooms).mode).toBe("top");
  });

  it.each(["shaft", "de outra casa"])(
    "não aceita o ambiente %s, sem ponto válido",
    (roomId) => {
      const state = after([{ type: "mode", mode: "interior" }]);
      expect(reduceView(state, { type: "room", roomId }, house)).toBe(state);
    },
  );

  it("abrir outro projeto volta tudo ao início, com os ambientes dele (EC-37)", () => {
    const state = after([
      { type: "mode", mode: "interior" },
      { type: "hideWalls", isOn: false },
      { type: "shadows", isOn: false },
    ]);
    const other: Viewpoints = new Map([["studio", OPEN]]);
    expect(reduceView(state, { type: "openProject" }, other)).toEqual(
      initialView(other),
    );
  });
});

describe("viewpointsOf", () => {
  const viewpointsIn = (project: Project) => {
    const opened = openProject(project);
    if (opened.kind !== "ready") throw new Error(opened.kind);
    return viewpointsOf(opened);
  };

  it("traz todos os ambientes, na ordem do projeto", () => {
    const { project } = referenceHouse;
    const viewpoints = viewpointsIn(project);
    expect([...viewpoints.keys()]).toEqual(project.rooms.map(({ id }) => id));
    expect([...viewpoints.values()].every(({ available }) => available)).toBe(
      true,
    );
  });

  it("aceita uma casa sem ambientes e uma vazia (EC-01)", () => {
    const { project } = rectangularRoom;
    const noRooms = { ...project, rooms: [], dimensions: [] };
    expect(viewpointsIn(noRooms).size).toBe(0);
    expect(viewpointsIn({ ...noRooms, walls: [] }).size).toBe(0);
  });
});

describe("depois de uma alteração da casa (SPEC-004, FR-081, EC-32)", () => {
  const inKitchen = after([
    { type: "room", roomId: "kitchen" },
    { type: "mode", mode: "interior" },
    { type: "shadows", isOn: false },
  ]);
  const withoutKitchen: Viewpoints = new Map<string, Viewpoint>([
    ["living", OPEN],
    ["kitchen", NARROW],
  ]);

  it("é a mesma enquanto o ambiente tem ponto de observação", () => {
    expect(keepView(inKitchen, house)).toBe(inKitchen);
  });

  it("sem o ponto, a visão interna volta à 3D e o resto continua", () => {
    expect(keepView(inKitchen, withoutKitchen)).toEqual({
      mode: "overview",
      roomId: "living",
      hideWalls: true,
      shadows: false,
    });
  });

  it("sem o ponto, a vista superior continua, com outro ambiente escolhido", () => {
    const top: ViewState = { ...inKitchen, mode: "top" };
    expect(keepView(top, withoutKitchen)).toMatchObject({
      mode: "top",
      roomId: "living",
    });
    expect(keepView(top, withoutViewpoint).roomId).toBeNull();
  });
});
