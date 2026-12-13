import type { HouseScene } from "@repo/renderer/house-scene";

type PartMesh = HouseScene["floors"];

/** Espaço, em metros, entre o topo mais alto da casa e as marcas. */
const LIFT_M = 0.1;

/**
 * Marcas dos vãos para a vista superior, onde o topo da parede esconde portas, passagens e janelas (US-005, FR-112).
 * Cada uma é a verga do vão, que tem a largura dele e a espessura da parede, virada para cima e erguida acima da casa:
 * sem perspectiva, a altura não muda o lugar dela na planta. Um vão até o topo não tem verga nem precisa de marca,
 * porque já interrompe a parede.
 */
export function openingMarksOf({ walls, bounds }: HouseScene): PartMesh {
  const top = bounds.max[1];
  const sources = walls.flatMap(({ solid }) =>
    solid.parts
      .filter(({ role }) => role === "head")
      .map((part) => ({ part, positions: solid.positions })),
  );
  const vertexCount = sources.reduce((sum, { part }) => sum + part.count, 0);
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);

  let start = 0;
  const parts = sources.map(({ part, positions: from }) => {
    for (let index = 0; index < part.count; index += 1) {
      // A verga olha para baixo: trocar dois vértices de cada triângulo a vira.
      const source = part.start + index - (index % 3) + (2 - (index % 3));
      const [x = 0, y = 0, z = 0] = from.subarray(source * 3, source * 3 + 3);
      // Entre vãos empilhados, a marca do mais alto continua por cima.
      positions.set([x, top + LIFT_M * (1 + y / top), z], (start + index) * 3);
      normals.set([0, 1, 0], (start + index) * 3);
    }
    const moved = { ...part, start };
    start += part.count;
    return moved;
  });
  return { positions, normals, parts };
}
