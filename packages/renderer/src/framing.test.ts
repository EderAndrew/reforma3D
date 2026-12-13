import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { OrthographicCamera, PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { planAtLimit } from "../tests/plan-at-limit.ts";
import { frameOverview, frameTop, type OverviewFraming } from "./framing.ts";
import { buildHouseScene, type HouseScene } from "./house-scene.ts";

/**
 * Enquadramento da visão 3D (FR-100, FR-102, R-06). A conferência usa a câmera do Three.js, e não as contas do código:
 * cada canto da casa é projetado na tela, de −1 a 1.
 */

type Bounds = HouseScene["bounds"];
interface Viewport {
  readonly width: number;
  readonly height: number;
}

/** 8% da tela livres em cada borda: 1 − 2 × 0,08. */
const USABLE = 0.84;

const house = (width: number, depth: number, height = 2.7): Bounds => ({
  min: [-width / 2, 0, -depth / 2],
  max: [width / 2, height, depth / 2],
});

const HOUSES: readonly (readonly [string, Bounds])[] = [
  ["a Fixture F", house(10.3, 6.4)],
  ["um cômodo", house(1.2, 1)],
  ["200 m nos dois sentidos", house(200, 200)],
  ["200 m por 1 m", house(200, 1)],
  ["mais alta do que larga", house(1, 1, 10)],
  [
    "com base acima do piso",
    { min: [-1.5, 0.5, -0.075], max: [1.5, 1.5, 0.075] },
  ],
];

const SCREENS: readonly (readonly [string, Viewport])[] = [
  ["larga", { width: 1600, height: 500 }],
  ["quadrada", { width: 600, height: 600 }],
  ["de celular", { width: 340, height: 416 }],
  ["alta e estreita", { width: 200, height: 1200 }],
  ["de um ponto", { width: 1, height: 1 }],
];

const CASES = HOUSES.flatMap(([house, bounds]) =>
  SCREENS.map(([screen, viewport]) => ({ house, bounds, screen, viewport })),
);

const cornersOf = ({ min, max }: Bounds): Vector3[] =>
  [min[0], max[0]].flatMap((x) =>
    [min[1], max[1]].flatMap((y) =>
      [min[2], max[2]].map((z) => new Vector3(x, y, z)),
    ),
  );

function cameraAt(
  framing: OverviewFraming,
  { width, height }: Viewport,
  position: Vector3 = new Vector3(...framing.position),
): PerspectiveCamera {
  const camera = new PerspectiveCamera(
    framing.fovDegrees,
    width / height,
    framing.near,
    framing.far,
  );
  camera.position.copy(position);
  camera.lookAt(...framing.target);
  camera.updateMatrixWorld();
  return camera;
}

/** Maior distância de um canto até o centro da tela, na largura ou na altura. 1 é a borda. */
const reachOf = (bounds: Bounds, camera: PerspectiveCamera): number =>
  Math.max(
    ...cornersOf(bounds).flatMap((corner) => {
      const { x, y } = corner.project(camera);
      return [Math.abs(x), Math.abs(y)];
    }),
  );

describe("frameOverview", () => {
  it.each(CASES)(
    "$house cabe inteira na tela $screen, encostada na margem de 8%",
    ({ bounds, viewport }) => {
      const framing = frameOverview(bounds, viewport);
      const reach = reachOf(bounds, cameraAt(framing, viewport));
      // Igual, e não só menor: é a menor distância em que a casa cabe.
      expect(reach).toBeCloseTo(USABLE, 5);
    },
  );

  it("olha de entre a direita e a frente da planta, a 55°", () => {
    const { position, target } = frameOverview(house(10.3, 6.4), {
      width: 800,
      height: 600,
    });
    const [x, y, z] = position.map(
      (value, axis) => value - (target[axis] ?? NaN),
    ) as [number, number, number];

    // Na cena, a direita da planta é +X, e a frente (Y negativo), +Z.
    expect(x).toBeGreaterThan(0);
    expect(x).toBeCloseTo(z, 9);
    expect((Math.atan2(y, Math.hypot(x, z)) * 180) / Math.PI).toBeCloseTo(55);
    expect(target).toEqual([0, 1.35, 0]);
  });

  it("permite de 0,3 a 2 vezes a distância inicial, sem descer do piso", () => {
    const framing = frameOverview(house(10.3, 6.4), {
      width: 800,
      height: 600,
    });
    const distance = new Vector3(...framing.position).distanceTo(
      new Vector3(...framing.target),
    );
    expect(framing.minDistance).toBeCloseTo(distance * 0.3);
    expect(framing.maxDistance).toBeCloseTo(distance * 2);
    expect((framing.minPolarAngle * 180) / Math.PI).toBeCloseTo(90 - 85);
    expect((framing.maxPolarAngle * 180) / Math.PI).toBeCloseTo(90 - 15);
  });

  it.each(CASES)(
    "$house na tela $screen não é cortada pelo alcance em nenhuma posição permitida",
    ({ bounds, viewport }) => {
      const framing = frameOverview(bounds, viewport);
      const target = new Vector3(...framing.target);
      const { minDistance, maxDistance, minPolarAngle, maxPolarAngle } =
        framing;

      for (const distance of [
        minDistance,
        maxDistance / 2,
        maxDistance,
      ] as const)
        for (let polar = 0; polar <= 4; polar += 1)
          for (let turn = 0; turn < 24; turn += 1) {
            const position = new Vector3()
              .setFromSphericalCoords(
                distance,
                minPolarAngle + ((maxPolarAngle - minPolarAngle) * polar) / 4,
                (turn * Math.PI) / 12,
              )
              .add(target);
            const camera = cameraAt(framing, viewport, position);
            for (const point of surfaceOf(bounds)) {
              const { x, y, z } = point.clone().project(camera);
              const depth = -point.applyMatrix4(camera.matrixWorldInverse).z;
              const isOnScreen =
                depth > 0 && Math.abs(x) <= 1 && Math.abs(y) <= 1;
              // Dentro da casa, o que está a menos de 5 cm da câmera não conta.
              if (isOnScreen && depth > 0.05)
                expect(Math.abs(z)).toBeLessThanOrEqual(1);
            }
          }
    },
  );

  it("sem área de desenho, devolve um enquadramento utilizável (EC-33)", () => {
    for (const viewport of [
      { width: 800, height: 0 },
      { width: 0, height: 600 },
      { width: 0, height: 0 },
    ]) {
      const framing = frameOverview(house(10.3, 6.4), viewport);
      expect(Object.values(framing).flat().every(Number.isFinite)).toBe(true);
      expect(framing.near).toBeGreaterThan(0);
      expect(framing.far).toBeGreaterThan(framing.near);
    }
  });

  it("enquadra a Fixture F e o projeto no limite a partir da cena gerada", () => {
    const viewport = { width: 800, height: 600 };
    for (const project of [referenceHouse.project, planAtLimit()]) {
      const result = buildHouseScene(project, analyzeProject(project));
      if (!result.ok) throw new Error(result.reason);
      const { bounds } = result.scene;
      const camera = cameraAt(frameOverview(bounds, viewport), viewport);
      expect(reachOf(bounds, camera)).toBeCloseTo(USABLE, 5);
    }
  });

  it("enquadra dois grupos de paredes distantes (EC-15)", () => {
    const wallAt = (id: string, x: number) => ({
      id,
      thickness: known(150),
      height: known(2700),
      baseElevation: known(0),
      start: known({ x, y: 0 }),
      end: known({ x: x + 3000, y: 0 }),
    });
    const project = {
      ...referenceHouse.project,
      walls: [wallAt("near", -90_000), wallAt("far", 80_000)],
      rooms: [],
      openings: [],
      virtualBoundaries: [],
      dimensions: [],
    };
    const result = buildHouseScene(project, analyzeProject(project));
    if (!result.ok) throw new Error(result.reason);
    const viewport = { width: 800, height: 600 };
    const { bounds, walls } = result.scene;
    const camera = cameraAt(frameOverview(bounds, viewport), viewport);

    for (const { solid } of walls)
      for (let index = 0; index < solid.positions.length; index += 3) {
        const { x, y, z } = new Vector3()
          .fromArray(solid.positions, index)
          .project(camera);
        expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThanOrEqual(
          USABLE + 1e-5,
        );
        expect(Math.abs(z)).toBeLessThanOrEqual(1);
      }
  });
});

describe("frameTop", () => {
  /** Como o app a monta: sem rotação, com o Y da planta (−Z na cena) para cima. */
  function topCamera(bounds: Bounds, { width, height }: Viewport, zoomIn = 1) {
    const { position, zoom, near, far } = frameTop(bounds, {
      width,
      height,
    });
    const camera = new OrthographicCamera(
      -width / 2,
      width / 2,
      height / 2,
      -height / 2,
      near,
      far,
    );
    camera.zoom = zoom * zoomIn;
    camera.up.set(0, 0, -1);
    camera.position.set(...position);
    camera.lookAt(position[0], 0, position[2]);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return camera;
  }

  it.each(CASES)(
    "$house cabe inteira na tela $screen, encostada na margem, sem corte pelo alcance",
    ({ bounds, viewport }) => {
      const corners = cornersOf(bounds).map((corner) =>
        corner.project(topCamera(bounds, viewport)),
      );
      const reach = Math.max(
        ...corners.flatMap(({ x, y }) => [Math.abs(x), Math.abs(y)]),
      );
      expect(reach).toBeCloseTo(USABLE, 5);
      for (const { z } of corners) expect(Math.abs(z)).toBeLessThanOrEqual(1);
    },
  );

  it("põe o X da planta para a direita e o Y para cima, na mesma escala em qualquer altura", () => {
    const bounds = house(10.3, 6.4);
    const viewport = { width: 800, height: 600 };
    const camera = topCamera(bounds, viewport);
    const screen = (x: number, y: number, z: number) => {
      const point = new Vector3(x, y, z).project(camera);
      return [(point.x * 800) / 2, (point.y * 600) / 2] as const;
    };
    const [originX, originY] = screen(0, 0, 0);
    // Na cena, 1 m no Y da planta é −1 em Z.
    const [rightX, rightY] = screen(1, 0, 0);
    const [upX, upY] = screen(0, 2.7, -1);
    const { zoom } = frameTop(bounds, viewport);

    expect([rightX - originX, rightY - originY]).toEqual([
      expect.closeTo(zoom, 6),
      expect.closeTo(0, 6),
    ]);
    expect([upX - originX, upY - originY]).toEqual([
      expect.closeTo(0, 6),
      expect.closeTo(zoom, 6),
    ]);
  });

  it("permite aproximar até 10 vezes", () => {
    const { zoom, maxZoom } = frameTop(house(10.3, 6.4), {
      width: 800,
      height: 600,
    });
    expect(maxZoom).toBeCloseTo(zoom * 10);
  });

  it("sem área de desenho, devolve um enquadramento utilizável (EC-33)", () => {
    const framing = frameTop(house(10.3, 6.4), { width: 0, height: 600 });
    expect(Object.values(framing).flat().every(Number.isFinite)).toBe(true);
    expect(framing.zoom).toBeGreaterThan(0);
  });
});

const known = <Value>(value: Value) =>
  ({ value, source: "user", status: "confirmed" }) as const;

/** Grade de pontos sobre as seis faces da caixa. */
function surfaceOf({ min, max }: Bounds): Vector3[] {
  const steps = [0, 0.25, 0.5, 0.75, 1];
  return steps.flatMap((a) =>
    steps.flatMap((b) =>
      [0, 1].flatMap((side) =>
        (
          [
            [side, a, b],
            [a, side, b],
            [a, b, side],
          ] as const
        ).map(
          ([x, y, z]) =>
            new Vector3(
              min[0] + (max[0] - min[0]) * x,
              min[1] + (max[1] - min[1]) * y,
              min[2] + (max[2] - min[2]) * z,
            ),
        ),
      ),
    ),
  );
}
