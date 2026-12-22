import { type FurnitureTypeId, typeOf } from "@repo/furniture/catalog";
import { overlapping, sameType, stacked } from "@repo/furniture/fixtures";
import type { FurnitureObject } from "@repo/furniture/object";

/**
 * Casos da análise espacial entre objetos, todos na Casa F (SPEC-006, contracts/fixtures.md § A a D e I). Os valores
 * esperados foram feitos à mão e nunca mudam para acompanhar a saída do código (V-03, G-09). As categorias da casa, como
 * K-04 e K-11, entram com as etapas que as conferem.
 */
export interface ExpectedPair {
  readonly category: "K-01" | "K-02" | "K-03";
  /** Na ordem do resultado: em um K-03, o tapete vem primeiro. */
  readonly between: readonly [string, string];
  readonly separationMm?: number;
  readonly sharedHeightMm?: number;
}

export interface SpatialCase {
  readonly name: string;
  readonly objects: readonly FurnitureObject[];
  readonly expected: readonly ExpectedPair[];
  /** Identidades dos objetos que não puderam ser analisados por inteiro. */
  readonly unanalyzed: readonly string[];
}

interface Spec {
  readonly id: string;
  readonly type: FurnitureTypeId;
  readonly at: readonly [number, number];
  readonly rotation?: number;
  readonly elevation?: number;
  readonly size?: readonly [number, number, number];
}

/** Um objeto com as medidas padrão do tipo, no chão e sem giro, salvo o que for dito. */
export function objectAt(spec: Spec): FurnitureObject {
  const type = typeOf(spec.type);
  const [widthMm, depthMm, heightMm] = spec.size ?? [
    type.width.defaultMm,
    type.depth.defaultMm,
    type.height.defaultMm,
  ];
  const origin = spec.size === undefined ? "catalog" : "user";
  return {
    id: spec.id,
    type: spec.type,
    typeVersion: type.version,
    name: type.name,
    widthMm,
    depthMm,
    heightMm,
    sizeOrigin: { width: origin, depth: origin, height: origin },
    position: { xMm: spec.at[0], yMm: spec.at[1] },
    rotationDeg: spec.rotation ?? 0,
    elevationMm: spec.elevation ?? 0,
  };
}

const caseOf = (
  name: string,
  objects: readonly FurnitureObject[],
  expected: readonly ExpectedPair[] = [],
  unanalyzed: readonly string[] = [],
): SpatialCase => ({ name, objects, expected, unanalyzed });

const fromFurniture = ({
  objects,
}: {
  readonly objects: readonly { readonly object: FurnitureObject }[];
}) => objects.map(({ object }) => object);

/** Tabela B: folga entre dois armários e o que ela dá. `separationMm` é nulo quando não há resultado. */
export const gaps: readonly {
  readonly gapMm: number;
  readonly separationMm: number | null;
}[] = [
  { gapMm: 1.1, separationMm: null },
  { gapMm: 1, separationMm: null },
  { gapMm: 0.9, separationMm: null },
  { gapMm: 0.5, separationMm: null },
  { gapMm: 0, separationMm: null },
  { gapMm: -0.5, separationMm: null },
  { gapMm: -0.9, separationMm: null },
  { gapMm: -1, separationMm: null },
  { gapMm: -1.1, separationMm: 1.1 },
  { gapMm: -300, separationMm: 300 },
];

/** Dois armários de 800 × 550 × 850, lado a lado no sentido da largura, com a folga pedida. */
export function sideBySide(
  gapMm: number,
  rotation: number,
): readonly FurnitureObject[] {
  const step = 800 + gapMm;
  const angle = (rotation * Math.PI) / 180;
  // Exatos nos ângulos retos, como em `frameOf`.
  const [cos, sin] =
    rotation === 0
      ? [1, 0]
      : rotation === 90
        ? [0, 1]
        : [Math.cos(angle), Math.sin(angle)];
  return [
    objectAt({ id: "a", type: "cabinet", at: [2500, 1900], rotation }),
    objectAt({
      id: "b",
      type: "cabinet",
      at: [2500 + step * cos, 1900 + step * sin],
      rotation,
    }),
  ];
}

/** Os mesmos armários, um em cima do outro. */
export function oneAbove(gapMm: number): readonly FurnitureObject[] {
  return [
    objectAt({ id: "a", type: "cabinet", at: [2500, 1900] }),
    objectAt({
      id: "b",
      type: "cabinet",
      at: [2500, 1900],
      elevation: 850 + gapMm,
    }),
  ];
}

const DIAGONAL_MM = 500 / Math.SQRT2;

/** Tabelas A e C: separados, girados e sobrepostos. */
export const separationCases: readonly SpatialCase[] = [
  caseOf("duas cômodas a 45°, a 50 mm, com caixas que se cruzam", [
    objectAt({
      id: "a",
      type: "dresser",
      at: [3000, 1900],
      rotation: 45,
    }),
    objectAt({
      id: "b",
      type: "dresser",
      at: [3000 - DIAGONAL_MM, 1900 + DIAGONAL_MM],
      rotation: 45,
    }),
  ]),
  caseOf(
    "dois sofás iguais no mesmo lugar",
    [
      objectAt({ id: "a", type: "sofa", at: [3000, 1900] }),
      objectAt({ id: "b", type: "sofa", at: [3000, 1900] }),
    ],
    [
      {
        category: "K-01",
        between: ["a", "b"],
        separationMm: 900,
        sharedHeightMm: 850,
      },
    ],
  ),
  caseOf(
    "dois sofás iguais, os dois fora da casa",
    [
      objectAt({ id: "a", type: "sofa", at: [-5000, -5000] }),
      objectAt({ id: "b", type: "sofa", at: [-5000, -5000] }),
    ],
    [{ category: "K-01", between: ["a", "b"], separationMm: 900 }],
  ),
  caseOf("sameType: cadeiras em volta da mesa", fromFurniture(sameType)),
  caseOf(
    "overlapping: dois sofás e um tapete sob a mesa de centro",
    fromFurniture(overlapping),
    [
      {
        category: "K-01",
        between: ["objeto-1", "objeto-2"],
        separationMm: 900,
        sharedHeightMm: 850,
      },
      {
        category: "K-01",
        between: ["objeto-1", "objeto-3"],
        separationMm: 650,
        sharedHeightMm: 400,
      },
      {
        category: "K-01",
        between: ["objeto-2", "objeto-3"],
        separationMm: 650,
        sharedHeightMm: 400,
      },
      { category: "K-03", between: ["objeto-4", "objeto-1"] },
      { category: "K-03", between: ["objeto-4", "objeto-2"] },
      { category: "K-03", between: ["objeto-4", "objeto-3"] },
    ],
  ),
];

const televisionAt = (elevation: number) => [
  objectAt({ id: "rack", type: "tv-stand", at: [3000, 300], rotation: 180 }),
  objectAt({
    id: "tv",
    type: "television",
    at: [3000, 300],
    rotation: 180,
    elevation,
  }),
];

const chairAt = (y: number) => [
  objectAt({ id: "cadeira", type: "chair", at: [3000, y] }),
  objectAt({ id: "mesa", type: "table", at: [3000, 1900] }),
];

/** Tabelas D e I: alturas e sobreposições intencionais. */
export const verticalCases: readonly SpatialCase[] = [
  caseOf("televisão sobre o rack", televisionAt(550)),
  caseOf("televisão dentro do rack", televisionAt(400), [
    {
      category: "K-01",
      between: ["rack", "tv"],
      separationMm: 265,
      sharedHeightMm: 150,
    },
  ]),
  caseOf("armário a 1.500 mm sobre outro", [
    objectAt({ id: "a", type: "cabinet", at: [2500, 5800] }),
    objectAt({ id: "b", type: "cabinet", at: [2500, 5800], elevation: 1500 }),
  ]),
  caseOf("stacked: planta sobre a mesa", fromFurniture(stacked)),
  ...[2500, 2300, 2100].map((y) =>
    caseOf(`cadeira sob a mesa, em y ${String(y)}`, chairAt(y)),
  ),
  caseOf("cadeira com o encosto dentro do tampo", chairAt(2050), [
    {
      category: "K-01",
      between: ["cadeira", "mesa"],
      separationMm: 500,
      sharedHeightMm: 750,
    },
  ]),
];

const sofa = (elevation = 0) =>
  objectAt({ id: "sofa", type: "sofa", at: [3000, 1900], elevation });
const rug = (elevation = 0, id = "tapete") =>
  objectAt({ id, type: "rug", at: [3000, 1800], elevation });
/** Mais baixa que o mínimo do catálogo: com as faixas atuais, nenhum objeto válido é tão baixo quanto um tapete. */
const lowTable = (heightMm: number) =>
  objectAt({
    id: "baixa",
    type: "coffee-table",
    at: [3000, 1800],
    size: [1000, 600, heightMm],
  });
const onRug = (object: string): ExpectedPair => ({
  category: "K-03",
  between: ["tapete", object],
});

/** Um a um, os casos entre objetos da "Regra do tapete" da spec (P-24). */
export const rugCases: readonly SpatialCase[] = [
  caseOf("sofá no chão sobre tapete no chão", [sofa(), rug()], [onRug("sofa")]),
  caseOf(
    "sofá elevado 5 mm sobre tapete de 10 mm",
    [sofa(5), rug()],
    [onRug("sofa")],
  ),
  caseOf("sofá com a base no topo do tapete", [sofa(10), rug()]),
  caseOf("tapete a 1 mm do chão", [sofa(), rug(1)], [onRug("sofa")]),
  ...[2, 400].map((elevation) =>
    caseOf(
      `tapete a ${String(elevation)} mm do chão, no espaço do sofá`,
      [sofa(), rug(elevation)],
      [
        {
          category: "K-01",
          between: ["sofa", "tapete"],
          separationMm: 1050,
          sharedHeightMm: 10,
        },
      ],
    ),
  ),
  ...[10, 11].map((height) =>
    caseOf(
      `objeto com o topo a ${String(height - 10)} mm do topo do tapete`,
      [lowTable(height), rug()],
      [
        {
          category: "K-01",
          between: ["baixa", "tapete"],
          separationMm: 1000,
          sharedHeightMm: 10,
        },
      ],
    ),
  ),
  caseOf(
    "objeto com o topo a 2 mm do topo do tapete",
    [lowTable(12), rug()],
    [onRug("baixa")],
  ),
  caseOf(
    "dois tapetes no chão, sobrepostos",
    [rug(0, "a"), rug(0, "b")],
    [
      {
        category: "K-01",
        between: ["a", "b"],
        separationMm: 1400,
        sharedHeightMm: 10,
      },
    ],
  ),
  caseOf(
    "dois tapetes no chão, um mais grosso que o outro",
    [
      rug(0, "a"),
      objectAt({
        id: "b",
        type: "rug",
        at: [3000, 1800],
        size: [2000, 1400, 30],
      }),
    ],
    [
      {
        category: "K-01",
        between: ["a", "b"],
        separationMm: 1400,
        sharedHeightMm: 10,
      },
    ],
  ),
  caseOf("dois tapetes, o de cima no topo do outro", [
    rug(0, "a"),
    rug(10, "b"),
  ]),
  caseOf(
    "tapete elevado sobre outro, com móvel no chão",
    [sofa(), rug(), rug(10, "de-cima")],
    [
      {
        category: "K-01",
        between: ["de-cima", "sofa"],
        separationMm: 1050,
        sharedHeightMm: 10,
      },
      onRug("sofa"),
    ],
  ),
  caseOf("o mesmo, com o móvel acima dos dois", [
    sofa(20),
    rug(),
    rug(10, "de-cima"),
  ]),
  caseOf(
    "partes do objeto não comparáveis",
    [
      // Um tipo que o catálogo não conhece: o volume existe, e a forma não.
      { ...sofa(), type: "piano" as FurnitureTypeId },
      rug(),
    ],
    [{ category: "K-02", between: ["sofa", "tapete"] }],
    ["sofa"],
  ),
];
