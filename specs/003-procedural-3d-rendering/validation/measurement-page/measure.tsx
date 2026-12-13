"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { doorAndWindow } from "@repo/geometry/fixtures/openings";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { diagonalRoom } from "@repo/geometry/fixtures/rooms";
import type { Project } from "@repo/geometry/project";
import { buildHouseScene, type HouseScene } from "@repo/renderer/house-scene";
import { openProject } from "@repo/renderer/open-project";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  type DirectionalLight,
  Mesh,
  MeshBasicMaterial,
  type PerspectiveCamera,
  Raycaster,
  Vector2,
} from "three";

import { HouseModel } from "@/features/house-viewer/scene/house-canvas";

import {
  gridAtJunctionLimit,
  hostileFan,
  planAtLimit,
} from "../../../../packages/renderer/tests/plan-at-limit";

/**
 * Página temporária de medição (SPEC-003, T051). Não faz parte do produto: copie para `apps/web/app/medicao/`,
 * meça com o build de produção e apague. Usa as malhas e os componentes reais da cena.
 */

/** Fixture E girada 30°, para os vãos ficarem em paredes diagonais. */
const turned = (project: Project): Project => {
  const [cos, sin] = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
  const turn = <P extends { value: { x: number; y: number } }>(point: P) => ({
    ...point,
    value: {
      x: point.value.x * cos - point.value.y * sin,
      y: point.value.x * sin + point.value.y * cos,
    },
  });
  return {
    ...project,
    walls: project.walls.map((wall) => ({
      ...wall,
      start: turn(wall.start),
      end: turn(wall.end),
    })),
  };
};

const PLANS: Record<string, () => Project> = {
  F: () => referenceHouse.project,
  D: () => diagonalRoom.project,
  E30: () => turned(doorAndWindow.project),
  limit: () => planAtLimit(),
  grid: gridAtJunctionLimit,
  fan: hostileFan,
};

interface View {
  azimuth: number;
  elevation: number;
  zoom: number;
  target: readonly [number, number, number];
}

const START: View = {
  azimuth: -45,
  elevation: 55,
  zoom: 1,
  target: [0, 1.35, 0],
};

type Api = Record<string, (...args: never[]) => unknown>;

export function Measure() {
  const [house, setHouse] = useState<{
    scene: HouseScene;
    key: number;
  } | null>(null);
  const [shadows, setShadows] = useState(true);
  const [clicks, setClicks] = useState(0);
  const drawn = useRef<(() => void) | null>(null);

  useEffect(() => {
    let key = 0;
    const api: Api = {
      /** Da entrada ao primeiro quadro na GPU. Com outra casa já aberta, é a reconstrução. */
      async open(name: string) {
        const project = PLANS[name]?.();
        if (!project) throw new Error(name);
        const start = performance.now();
        const opened = openProject(project);
        const validated = performance.now();
        if (opened.kind !== "ready")
          return { kind: opened.kind, openMs: validated - start };
        const result = buildHouseScene(opened.project, opened.analysis);
        const built = performance.now();
        if (!result.ok) return { reason: result.reason };
        const finished = new Promise<void>((resolve) => {
          drawn.current = resolve;
        });
        key += 1;
        flushSync(() => {
          setHouse({ scene: result.scene, key });
        });
        const committed = performance.now();
        await finished;
        return {
          openMs: validated - start,
          sceneMs: built - validated,
          commitMs: committed - built,
          firstDrawMs: performance.now() - start,
          triangles: result.scene.triangleCount,
        };
      },
      shadows(value: boolean) {
        setShadows(value);
      },
    };
    (window as unknown as { measure: Api }).measure = api;
  }, []);

  return (
    <div>
      <button
        onClick={() => {
          setClicks((value) => value + 1);
        }}
      >
        Responde: {clicks}
      </button>
      <div style={{ width: 1200, height: 700 }}>
        <Canvas
          frameloop="demand"
          dpr={[1, 2]}
          flat
          shadows
          gl={{ preserveDrawingBuffer: false }}
          camera={{ fov: 35 }}
        >
          <color attach="background" args={["#f2f4f1"]} />
          <ambientLight intensity={1.2} />
          {house && (
            <>
              <Light radius={radiusOf(house.scene)} shadows={shadows} />
              <Model key={house.key} scene={house.scene} drawn={drawn} />
            </>
          )}
        </Canvas>
      </div>
    </div>
  );
}

const radiusOf = ({ bounds: { min, max } }: HouseScene) =>
  Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2;

function Light({ radius, shadows }: { radius: number; shadows: boolean }) {
  const light = useRef<DirectionalLight>(null);
  useLayoutEffect(() => {
    const camera = light.current?.shadow.camera;
    if (!camera) return;
    Object.assign(camera, {
      left: -radius,
      right: radius,
      top: radius,
      bottom: -radius,
      near: 0.1,
      far: 4 * radius,
    });
    camera.updateProjectionMatrix();
  }, [radius]);
  return (
    <directionalLight
      ref={light}
      position={[radius, 1.6 * radius, 0.8 * radius]}
      intensity={2.4}
      castShadow={shadows}
      shadow-mapSize={[2048, 2048]}
      shadow-bias={-0.0005}
      shadow-normalBias={0.02}
    />
  );
}

function Model({
  scene,
  drawn,
}: {
  scene: HouseScene;
  drawn: React.RefObject<(() => void) | null>;
}) {
  const { gl, camera, scene: root, invalidate } = useThree();

  useLayoutEffect(() => {
    root.traverse((object) => {
      object.castShadow = true;
      object.receiveShadow = true;
    });
    const radius = radiusOf(scene);
    const place = (view: View) => {
      const distance =
        (1.25 * radius) / Math.sin((35 * Math.PI) / 360) / view.zoom;
      const [azimuth, elevation] = [
        (-view.azimuth * Math.PI) / 180,
        (view.elevation * Math.PI) / 180,
      ];
      const [x, y, z] = view.target;
      const perspective = camera as PerspectiveCamera;
      perspective.position.set(
        x + distance * Math.cos(elevation) * Math.sin(azimuth),
        y + distance * Math.sin(elevation),
        z + distance * Math.cos(elevation) * Math.cos(azimuth),
      );
      perspective.near = Math.max(0.05, (distance - 2 * radius) / 2);
      perspective.far = distance + 4 * radius;
      perspective.lookAt(x, y, z);
      perspective.updateProjectionMatrix();
    };
    place(START);
    const pixel = new Uint8Array(4);
    /** Espera a GPU acabar: sem isto, só a CPU seria medida. */
    const finish = () => {
      const context = gl.getContext();
      context.readPixels(
        0,
        0,
        1,
        1,
        context.RGBA,
        context.UNSIGNED_BYTE,
        pixel,
      );
    };
    root.onAfterRender = () => {
      const done = drawn.current;
      if (!done) return;
      drawn.current = null;
      finish();
      done();
    };
    const api = (window as unknown as { measure: Api }).measure;
    api.view = (view: Partial<View>) => {
      place({ ...START, ...view });
      gl.render(root, camera);
      invalidate();
    };
    /** Uma volta inteira, um passo por quadro da tela. */
    api.turn = async (frames: number) => {
      const gaps: number[] = [];
      const work: number[] = [];
      let last = await new Promise<number>(requestAnimationFrame);
      for (let index = 0; index < frames; index += 1) {
        const now = await new Promise<number>(requestAnimationFrame);
        gaps.push(now - last);
        last = now;
        place({ ...START, azimuth: START.azimuth + (360 * index) / frames });
        const start = performance.now();
        gl.render(root, camera);
        finish();
        work.push(performance.now() - start);
      }
      const p = (values: number[], q: number) =>
        values.toSorted((a, b) => a - b)[
          Math.min(values.length - 1, Math.floor(values.length * q))
        ];
      return {
        gapP50: p(gaps, 0.5),
        gapP95: p(gaps, 0.95),
        workP50: p(work, 0.5),
        workP95: p(work, 0.95),
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
      };
    };
    /**
     * Pontos claros entre faixas (R-03). Cada parede é desenhada sozinha, toda branca sobre fundo preto e sem o verso
     * das faces, de várias posições. Uma fresta vira um pixel escuro entre dois claros, na horizontal ou na vertical.
     * Só conta o pixel que a parede cobre por inteiro, conferido por raios.
     * `gapMm` afasta um trecho de propósito, para provar que a busca enxerga.
     */
    api.cracks = (gapMm = 0) => {
      const context = gl.getContext();
      const { width, height } = gl.domElement;
      const image = new Uint8Array(width * height * 4);
      const background = root.background;
      root.background = null;
      gl.setClearColor(0x000000, 1);
      const meshes: Mesh[] = [];
      root.traverse((object) => {
        if (object instanceof Mesh) meshes.push(object);
      });
      const white = new MeshBasicMaterial({ color: 0xffffff });
      const caster = new Raycaster();
      /** A parede cobre o pixel inteiro: raios nos quatro cantos, a 1 pixel do centro, caem a até 4 cm um do outro. */
      const isCovered = (shown: Mesh[], x: number, y: number) => {
        const hits = [-1, 1].flatMap((dx) =>
          [-1, 1].flatMap((dy) => {
            caster.setFromCamera(
              new Vector2(
                ((x + 0.5 + dx) / width) * 2 - 1,
                ((y + 0.5 + dy) / height) * 2 - 1,
              ),
              camera,
            );
            return caster.intersectObjects(shown, false).slice(0, 1);
          }),
        );
        const [first] = hits;
        return (
          hits.length === 4 &&
          first !== undefined &&
          hits.every(({ point }) => point.distanceTo(first.point) < 0.04)
        );
      };
      let cracks = 0;
      let darkest = 255;
      let views = 0;
      const found: Record<string, number> = {};
      const objectOf = ({ positions }: { positions: Float32Array }) => {
        const found = meshes.find(
          ({ geometry }) =>
            geometry.getAttribute("position").array === positions,
        );
        if (!found) throw new Error("Malha sem objeto");
        return found;
      };
      const walls = scene.walls.map(({ solid }) => objectOf(solid));
      const ground = [scene.floors, scene.thresholds]
        .filter(({ parts }) => parts.length > 0)
        .map(objectOf);
      // Cada parede sozinha, e a casa montada vista em volta de cada parede.
      const groups = [
        ...walls.map((own) => ({ own, shown: [own] })),
        ...walls.map((own) => ({ own, shown: [...walls, ...ground] })),
      ];
      const originals = new Map(meshes.map((mesh) => [mesh, mesh.material]));
      for (const { own, shown } of groups) {
        for (const mesh of meshes) mesh.visible = shown.includes(mesh);
        for (const mesh of shown) mesh.material = white;
        own.geometry.computeBoundingSphere();
        const { center, radius: size } = own.geometry.boundingSphere ?? {
          center: own.position,
          radius: 1,
        };
        const moved = own.geometry.getAttribute("position");
        // Segundo triângulo de uma face: deslocado ao longo dela.
        if (gapMm > 0) {
          for (let i = 3; i < 6; i += 1)
            moved.setY(i, moved.getY(i) + gapMm / 1000);
          moved.needsUpdate = true;
        }
        for (let azimuth = 0; azimuth < 360; azimuth += 15)
          for (const elevation of [7, 33, 55])
            for (const near of [1, 2.6]) {
              place({
                azimuth: azimuth + 0.37,
                elevation,
                zoom: (near * radius) / size,
                target: [center.x, center.y, center.z],
              });
              gl.render(root, camera);
              context.readPixels(
                0,
                0,
                width,
                height,
                context.RGBA,
                context.UNSIGNED_BYTE,
                image,
              );
              views += 1;
              const at = (x: number, y: number) =>
                image[(y * width + x) * 4] ?? 0;
              for (let y = 2; y < height - 2; y += 1)
                for (let x = 2; x < width - 2; x += 1) {
                  if (at(x, y) > 250) continue;
                  const across = at(x - 2, y) > 250 && at(x + 2, y) > 250;
                  const along = at(x, y - 2) > 250 && at(x, y + 2) > 250;
                  if ((across || along) && isCovered(shown, x, y)) {
                    cracks += 1;
                    darkest = Math.min(darkest, at(x, y));
                    const key = `${shown.length > 1 ? "casa " : ""}${own.geometry.uuid.slice(0, 4)} az${String(azimuth)} el${String(elevation)} x${String(near)}`;
                    found[key] = (found[key] ?? 0) + 1;
                  }
                }
            }
        if (gapMm > 0)
          for (let i = 3; i < 6; i += 1)
            moved.setY(i, moved.getY(i) - gapMm / 1000);
        for (const [mesh, material] of originals) mesh.material = material;
      }
      for (const mesh of meshes) mesh.visible = true;
      root.background = background;
      white.dispose();
      place(START);
      gl.render(root, camera);
      return { views, darkest, cracks, width, height, found };
    };
    api.info = () => ({
      geometries: gl.info.memory.geometries,
      textures: gl.info.memory.textures,
      programs: gl.info.programs?.length,
      heapMB:
        (performance as unknown as { memory: { usedJSHeapSize: number } })
          .memory.usedJSHeapSize / 1e6,
    });
    invalidate();
  }, [camera, drawn, gl, invalidate, root, scene]);

  return <HouseModel scene={scene} />;
}
