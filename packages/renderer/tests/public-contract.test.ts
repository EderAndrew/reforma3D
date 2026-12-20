import type { Analysis } from "@repo/geometry/analysis";
import {
  integratedRooms,
  partitionedRoom,
} from "@repo/geometry/fixtures/integrated";
import { doorAndWindow, passage } from "@repo/geometry/fixtures/openings";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import {
  adjacentRooms,
  diagonalRoom,
  lShapedRoom,
  rectangularRoom,
} from "@repo/geometry/fixtures/rooms";
import type { Project } from "@repo/geometry/project";
import type {
  ProjectPoint,
  SceneOrigin,
  ScenePoint,
} from "@repo/renderer/coordinates";
import {
  crossingWalls,
  type GraphicFixture,
  type HeightsExpected,
  lowHostTallBranch,
  raisedWall,
  stackedOpenings,
  tallHostLowBranch,
  unconfirmedRoom,
} from "@repo/renderer/fixtures";
import type {
  OverviewFraming,
  TopFraming,
  Viewport,
} from "@repo/renderer/framing";
import {
  buildHouseScene,
  type HouseScene,
  type HouseSceneResult,
} from "@repo/renderer/house-scene";
import type {
  FurnitureMesh,
  FurniturePart,
  FurniturePlacement,
} from "@repo/renderer/furniture-mesh";
import { openProject, type OpenedProject } from "@repo/renderer/open-project";
import type { Viewpoint } from "@repo/renderer/viewpoint";
import { describe, expect, it } from "vitest";

/**
 * O que os outros módulos podem usar (US-012, SC-013). Este arquivo só importa os pacotes pelo nome, como um
 * consumidor. Contratos: specs/003-procedural-3d-rendering/contracts/renderer-api.md e, para a mobília,
 * specs/005-parametric-furniture-decoration/contracts/renderer-furniture.md.
 */

/** Todos os símbolos que existem em execução, por subcaminho. */
const SUBPATHS: Readonly<Record<string, readonly string[]>> = {
  "open-project": ["openProject", "describeProject"],
  "house-scene": ["buildHouseScene"],
  coordinates: ["sceneOriginOf", "toScene", "toProject"],
  framing: ["frameOverview", "frameTop"],
  "furniture-mesh": ["buildFurnitureMesh", "placementOf"],
  "wall-hiding": ["hiddenWalls"],
  viewpoint: ["viewpointOf", "keepsViewpoint"],
  limits: [
    "MAX_SCENE_TRIANGLES",
    "EYE_HEIGHT_MM",
    "MIN_VIEWPOINT_CLEARANCE_MM",
    "HIDE_WALL_SINE",
    "SHOW_WALL_SINE",
    "FRAME_WIDTH_MM",
    "FRAME_DEPTH_MM",
    "MIN_FRAME_MM",
  ],
  fixtures: [
    "crossingWalls",
    "lowHostTallBranch",
    "tallHostLowBranch",
    "raisedWall",
    "unconfirmedRoom",
    "stackedOpenings",
  ],
};

/** O nome fica em uma variável para só ser resolvido na execução. */
const load = (specifier: string): Promise<Record<string, unknown>> =>
  import(specifier) as Promise<Record<string, unknown>>;

describe("subcaminhos", () => {
  it("o pacote publica os do contrato, e nenhum outro", async () => {
    const manifest = await import("../package.json", {
      with: { type: "json" },
    });
    expect(Object.keys(manifest.default.exports).sort()).toEqual(
      Object.keys(SUBPATHS)
        .map((subpath) => `./${subpath}`)
        .sort(),
    );
  });

  it.each(Object.entries(SUBPATHS))(
    "/%s traz os símbolos do contrato, e nenhum outro",
    async (subpath, symbols) => {
      const loaded = await load(`@repo/renderer/${subpath}`);
      expect(Object.keys(loaded).sort()).toEqual([...symbols].sort());
    },
  );

  it.each([
    "@repo/renderer",
    "@repo/renderer/mesh/part-mesh",
    "@repo/renderer/mesh/wall-solid",
    "@repo/renderer/mesh/furniture-shape",
    "@repo/renderer/src/limits.ts",
    "@repo/renderer/package.json",
  ])("%s não pode ser importado", async (specifier) => {
    await expect(load(specifier)).rejects.toThrow(/export/i);
  });

  it("os tipos do contrato existem", () => {
    // Falha em `check-types` se um deles sair da interface pública.
    type Contract = [
      ...[OpenedProject, HouseScene, HouseSceneResult],
      ...[ProjectPoint, SceneOrigin, ScenePoint],
      ...[Viewport, OverviewFraming, TopFraming, Viewpoint],
      ...[GraphicFixture<unknown>, HeightsExpected],
      ...[FurnitureMesh, FurniturePart, FurniturePlacement],
    ];
    expect<Contract["length"]>(15).toBe(15);
  });
});

type PartMesh = HouseScene["floors"];
type Part = PartMesh["parts"][number];

function openedOf(input: unknown): { project: Project; analysis: Analysis } {
  const opened = openProject(input);
  if (opened.kind !== "ready") throw new Error(opened.kind);
  return opened;
}

function sceneOf(input: unknown): HouseScene {
  const { project, analysis } = openedOf(input);
  const result = buildHouseScene(project, analysis);
  if (!result.ok) throw new Error(result.reason);
  return result.scene;
}

/** Todas as malhas, cada uma com o lugar que ocupa na cena. */
const meshesOf = ({
  walls,
  floors,
  thresholds,
}: HouseScene): (readonly [place: string, mesh: PartMesh])[] => [
  ...walls.flatMap(({ wallId, solid, contacts, footprint, frames, glass }) => [
    [`${wallId} solid`, solid] as const,
    ...contacts.map(
      (contact) =>
        [`${wallId} contact ${contact.neighborId}`, contact] as const,
    ),
    [`${wallId} footprint`, footprint] as const,
    ...(frames ? [[`${wallId} frames`, frames] as const] : []),
    ...(glass ? [[`${wallId} glass`, glass] as const] : []),
  ]),
  ["floors", floors],
  ["thresholds", thresholds],
];

/** Papel, origem e vértices de cada trecho, na ordem da cena. */
const originsOf = (scene: HouseScene) =>
  meshesOf(scene).map(([place, { parts }]) => ({ place, parts }));

describe.each<[string, Project]>([
  ["A", rectangularRoom.project],
  ["B", adjacentRooms.project],
  ["C", lShapedRoom.project],
  ["D", diagonalRoom.project],
  ["E", doorAndWindow.project],
  ["F", referenceHouse.project],
  ["H", integratedRooms.project],
  ["J", partitionedRoom.project],
  ["K", passage.project],
  ["M", crossingWalls.project],
  ["N, passante baixa", lowHostTallBranch.project],
  ["N, passante alta", tallHostLowBranch.project],
  ["O", raisedWall.project],
  ["P", unconfirmedRoom.project],
  ["Q", stackedOpenings.project],
])("origem de cada trecho, na %s (SC-013)", (_, project) => {
  const scene = sceneOf(project);

  it("é uma parede, um ambiente ou uma abertura do projeto", () => {
    const wallIds = new Set(project.walls.map(({ id }) => id));
    const roomIds = new Set(project.rooms.map(({ id }) => id));
    const openings = new Map(project.openings.map((item) => [item.id, item]));

    for (const [place, { parts }] of meshesOf(scene))
      for (const { origin } of parts) {
        if ("roomId" in origin) {
          expect(roomIds).toContain(origin.roomId);
          continue;
        }
        expect(wallIds).toContain(origin.wallId);
        // A malha de uma parede só traz trechos dela.
        if (place !== "thresholds")
          expect(place.startsWith(`${origin.wallId} `)).toBe(true);
        if ("neighborId" in origin)
          expect(wallIds).toContain(origin.neighborId);
        if ("space" in origin && origin.space.kind === "room")
          expect(roomIds).toContain(origin.space.roomId);
        if ("openingId" in origin)
          expect(openings.get(origin.openingId)).toMatchObject({
            wallId: origin.wallId,
            type: origin.openingType,
          });
      }
  });

  it("identifica cada face e cada piso sem repetição", () => {
    const identities = meshesOf(scene).flatMap(([, { parts }]) =>
      parts
        .filter(({ role }) => role === "face" || role === "floor")
        .map(({ origin }) => JSON.stringify(origin)),
    );
    expect(new Set(identities).size).toBe(identities.length);
  });

  it("é a mesma depois de refazer a cena (FR-072)", () => {
    // Outra leitura do mesmo projeto, sem nenhum objeto em comum com a primeira.
    const again = sceneOf(JSON.parse(JSON.stringify(project)));
    expect(originsOf(again)).toEqual(originsOf(scene));
  });
});

describe("troca de cor sem refazer a geometria (FR-081)", () => {
  type ColorOf = (part: Part) => readonly [number, number, number];
  const WHITE = [1, 1, 1] as const;
  const RED = [1, 0, 0] as const;

  /** Uma cor por vértice, só com a tabela de trechos: é o que o app faz. */
  const paint = ({ positions, parts }: PartMesh, colorOf: ColorOf) => {
    const colors = new Float32Array(positions.length);
    for (const part of parts)
      for (let vertex = part.start; vertex < part.start + part.count; vertex++)
        colors.set(colorOf(part), vertex * 3);
    return colors;
  };
  const changedVertices = (before: Float32Array, after: Float32Array) =>
    Array.from({ length: before.length / 3 }, (_, vertex) => vertex).filter(
      (vertex) =>
        [0, 1, 2].some(
          (channel) =>
            before[vertex * 3 + channel] !== after[vertex * 3 + channel],
        ),
    );
  const rangeOf = ({ start, count }: Part) =>
    Array.from({ length: count }, (_, index) => start + index);

  const scene = sceneOf(referenceHouse.project);
  const middle = scene.walls.find(({ wallId }) => wallId === "middle");
  if (!middle) throw new Error("Sem a parede `middle`");

  it.each([
    // O lado direito de `middle` dá para o quarto e para a lavanderia.
    [
      "a face do quarto em `middle`",
      middle.solid,
      ({ role, origin }: Part) =>
        role === "face" &&
        "space" in origin &&
        origin.space.kind === "room" &&
        origin.space.roomId === "bedroom",
    ],
    [
      "o piso do banheiro",
      scene.floors,
      ({ origin }: Part) => "roomId" in origin && origin.roomId === "bathroom",
    ],
  ])("%s muda sozinha", (_, mesh, isChosen) => {
    const chosen = mesh.parts.filter(isChosen);
    const [part] = chosen;
    if (!part || chosen.length > 1) throw new Error("Trecho não é único");
    const positions = mesh.positions.slice();
    const normals = mesh.normals.slice();

    const before = paint(mesh, () => WHITE);
    const after = paint(mesh, (item) => (item === part ? RED : WHITE));

    expect(changedVertices(before, after)).toEqual(rangeOf(part));
    expect(mesh.positions).toEqual(positions);
    expect(mesh.normals).toEqual(normals);
  });

  it("nenhum vértice pertence a dois trechos, e todos pertencem a um", () => {
    for (const [, { positions, parts }] of meshesOf(scene))
      expect(parts.flatMap(rangeOf)).toEqual(
        Array.from({ length: positions.length / 3 }, (_, vertex) => vertex),
      );
  });

  it("a cena não traz cor nenhuma", () => {
    for (const [, mesh] of meshesOf(scene))
      expect(Object.keys(mesh)).toEqual(
        expect.not.arrayContaining([
          expect.stringMatching(/colou?r|material/i),
        ]),
      );
  });
});
