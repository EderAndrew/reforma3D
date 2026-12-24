import { type FurnitureTypeId, typeOf } from "@repo/furniture/catalog";
import {
  outsideRooms,
  overlapping,
  sameType,
  stacked,
  throughWalls,
} from "@repo/furniture/fixtures";
import type { FurnitureObject } from "@repo/furniture/object";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { lShapedRoom } from "@repo/geometry/fixtures/rooms";
import type { Project, Wall } from "@repo/geometry/project";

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

export interface ExpectedWallFinding {
  readonly category: "K-02" | "K-04";
  readonly object: string;
  /** Na ordem das identidades. `separationMm` só existe no K-04. */
  readonly walls: readonly {
    readonly id: string;
    readonly separationMm?: number;
  }[];
}

/** Um caso com a casa própria. */
export interface WallCase {
  readonly name: string;
  readonly project: Project;
  readonly objects: readonly FurnitureObject[];
  readonly expected: readonly ExpectedWallFinding[];
  readonly unanalyzed: readonly string[];
}

const confirmed = <Value>(value: Value) =>
  ({ value, source: "user", status: "confirmed" }) as const;

/** Uma parede de 2.700 mm de altura. */
const wallBetween = (
  id: string,
  from: readonly [number, number],
  to: readonly [number, number],
  thicknessMm: number,
  baseMm = 0,
): Wall => ({
  id,
  start: confirmed({ x: from[0], y: from[1] }),
  end: confirmed({ x: to[0], y: to[1] }),
  thickness: confirmed(thicknessMm),
  height: confirmed(2700),
  baseElevation: confirmed(baseMm),
});

const onlyWalls = (...walls: readonly Wall[]): Project => ({
  ...referenceHouse.project,
  walls,
  rooms: [],
  virtualBoundaries: [],
  openings: [],
  dimensions: [],
});

const wallCase = (
  name: string,
  objects: readonly FurnitureObject[],
  expected: readonly ExpectedWallFinding[] = [],
  project: Project = referenceHouse.project,
  unanalyzed: readonly string[] = [],
): WallCase => ({ name, project, objects, expected, unanalyzed });

const cabinet = (
  x: number,
  y: number,
  rotation = 0,
  elevation = 0,
): FurnitureObject =>
  objectAt({
    id: "armario",
    type: "cabinet",
    at: [x, y],
    rotation,
    elevation,
  });

const crosses = (
  object: string,
  ...walls: readonly (readonly [string, number])[]
): ExpectedWallFinding => ({
  category: "K-04",
  object,
  walls: walls.map(([id, separationMm]) => ({ id, separationMm })),
});

/** Parede de (0, 0) a (3000, 3000), e o armário de costas para ela, com o centro a `distanceMm` do eixo. */
const facingDiagonal = (distanceMm: number) => {
  const offset = distanceMm / Math.SQRT2;
  return cabinet(1500 - offset, 1500 + offset, 225);
};
const diagonal = onlyWalls(wallBetween("diagonal", [0, 0], [3000, 3000], 100));

/**
 * Três paredes de 100 mm que saem de (0, 0): o corpo de `a` fica com o miolo da junção e não é convexo, com a
 * reentrância em (120,71; 50).
 */
const junction = onlyWalls(
  wallBetween("a", [0, 0], [2000, 0], 100),
  wallBetween("b", [0, 0], [0, 2000], 100),
  wallBetween("c", [0, 0], [2000, 2000], 100),
);

/** Tabela E: paredes, na casa de referência, salvo o que for dito. */
export const wallCases: readonly WallCase[] = [
  wallCase("sofá com o centro na parede do meio", fromFurniture(throughWalls), [
    crosses("objeto-1", ["middle", 1050]),
  ]),
  wallCase(
    "armário dentro da parede oeste",
    [cabinet(350, 2000)],
    [crosses("armario", ["west", 50])],
  ),
  wallCase(
    "armário na parede do meio",
    [cabinet(5550, 2500)],
    [crosses("armario", ["middle", 50])],
  ),
  wallCase(
    "armário na divisória",
    [cabinet(1150, 700)],
    [crosses("armario", ["partition", 50])],
  ),
  wallCase(
    "armário em volta da ponta da divisória",
    [cabinet(1550, 1300)],
    [crosses("armario", ["partition", 175])],
  ),
  wallCase(
    "armário no canto, em duas paredes",
    [cabinet(350, 5875)],
    [crosses("armario", ["north", 50], ["west", 50])],
  ),
  wallCase("armário encostado na parede oeste", [cabinet(400, 2000)]),
  wallCase(
    "quadro na verga da porta",
    [
      objectAt({
        id: "quadro",
        type: "picture",
        at: [5950, 900],
        elevation: 2200,
      }),
    ],
    [crosses("quadro", ["middle", 350])],
  ),
  wallCase(
    "armário 50 mm dentro de uma parede diagonal",
    [facingDiagonal(275)],
    [crosses("armario", ["diagonal", 50])],
    diagonal,
  ),
  wallCase(
    "armário encostado numa parede diagonal",
    [facingDiagonal(325)],
    [],
    diagonal,
  ),
  wallCase(
    "armário embaixo de uma parede de base elevada",
    [cabinet(1000, 0)],
    [],
    onlyWalls(wallBetween("alta", [0, 0], [3000, 0], 150, 1000)),
  ),
  wallCase(
    "armário 50 mm dentro de uma parede de corpo não convexo",
    [cabinet(1500, 275)],
    [crosses("armario", ["a", 50])],
    junction,
  ),
  wallCase(
    "armário encostado numa parede de corpo não convexo",
    [cabinet(1500, 325)],
    [],
    junction,
  ),
  wallCase(
    "armário 262 mm dentro da diagonal, encostado na de corpo não convexo",
    [cabinet(700, 325)],
    // Canto (300, 600) até a face y = x − 70,71 da diagonal: 370,71 / √2.
    [crosses("armario", ["c", 262.13])],
    junction,
  ),
  wallCase(
    "partes não comparáveis dentro da parede",
    // Um tipo que o catálogo não conhece: o volume existe, e a forma não.
    [{ ...cabinet(350, 2000), type: "piano" as FurnitureTypeId }],
    [{ category: "K-02", object: "armario", walls: [{ id: "west" }] }],
    referenceHouse.project,
    ["armario"],
  ),
];

export interface ExpectedOpeningFinding {
  readonly category: "K-02" | "K-05" | "K-06" | "K-12";
  readonly opening: string;
  /** Na ordem das identidades. */
  readonly objects: readonly string[];
  /** Só no K-05. */
  readonly freeWidthMm?: number;
  readonly extent?: "whole" | "partial";
  /** Só no K-06: largura e altura ocupadas. */
  readonly occupiedMm?: readonly [number, number];
}

/** Um caso de vãos, com o que ele dá também nas paredes. */
export interface OpeningCase {
  readonly name: string;
  readonly project: Project;
  readonly objects: readonly FurnitureObject[];
  readonly expected: readonly ExpectedOpeningFinding[];
  /** Os K-04, que continuam valendo ao lado dos resultados do vão (EC-27). */
  readonly walls: readonly ExpectedWallFinding[];
  readonly unanalyzed: readonly string[];
}

const openingCase = (
  name: string,
  objects: readonly FurnitureObject[],
  expected: readonly ExpectedOpeningFinding[] = [],
  walls: readonly ExpectedWallFinding[] = [],
  unanalyzed: readonly string[] = [],
): OpeningCase => ({
  name,
  project: referenceHouse.project,
  objects,
  expected,
  walls,
  unanalyzed,
});

/** Na porta do quarto, de `y` 500 a 1300 na parede `middle`, com a largura da cômoda ao longo de `x`. */
const dresser = (y: number, depthMm: number) =>
  objectAt({
    id: "comoda",
    type: "dresser",
    at: [5950, y],
    rotation: 180,
    size: [1000, depthMm, 850],
  });

const coffeeTable = (id: string, y: number) =>
  objectAt({ id, type: "coffee-table", at: [5950, y], size: [1000, 450, 400] });

/** 2000 × 800, inteiro dentro da passagem, de `y` 4000 a 4900. */
const rugInPassage = (elevation = 0) =>
  objectAt({
    id: "tapete",
    type: "rug",
    at: [5950, 4450],
    elevation,
    size: [2000, 800, 10],
  });

const occupies = (
  opening: string,
  freeWidthMm: number,
  ...objects: readonly string[]
): ExpectedOpeningFinding => ({
  category: "K-05",
  opening,
  objects,
  freeWidthMm,
  extent: freeWidthMm === 0 ? "whole" : "partial",
});

/** Tabela F, menos as linhas da frente da porta, e os casos de borda dos vãos. */
export const openingCases: readonly OpeningCase[] = [
  openingCase(
    "cômoda em parte na porta do quarto",
    [dresser(1050, 500)],
    [occupies("bedroom-door", 300, "comoda")],
  ),
  openingCase(
    "cômoda em parte na porta e 150 mm na parede (EC-27)",
    [dresser(1225, 450)],
    [occupies("bedroom-door", 500, "comoda")],
    [crosses("comoda", ["middle", 150])],
  ),
  openingCase(
    "duas mesas de centro fecham a passagem",
    [coffeeTable("mesa-1", 4225), coffeeTable("mesa-2", 4675)],
    [occupies("laundry-passage", 0, "mesa-1", "mesa-2")],
  ),
  openingCase(
    "tapete no chão na passagem: só informação (EC-34)",
    [rugInPassage()],
    [{ category: "K-12", opening: "laundry-passage", objects: ["tapete"] }],
  ),
  openingCase(
    "tapete elevado na passagem ocupa como um móvel",
    [rugInPassage(200)],
    [occupies("laundry-passage", 50, "tapete")],
  ),
  openingCase("sofá sob o peitoril", [
    objectAt({ id: "sofa", type: "sofa", at: [4000, 450] }),
  ]),
  openingCase(
    "armário sobre o peitoril, dentro da janela da sala",
    [cabinet(4000, 225, 180, 900)],
    [
      {
        category: "K-06",
        opening: "living-window",
        objects: ["armario"],
        occupiedMm: [800, 850],
      },
    ],
  ),
  openingCase(
    "armário na verga, acima da porta (EC-28)",
    [cabinet(5950, 900, 90, 2100)],
    [],
    // De x 5675 a 6225, numa parede de 5900 a 6000: 325 para qualquer dos lados.
    [crosses("armario", ["middle", 325])],
  ),
  openingCase(
    "mesa de centro atravessa a porta de um ambiente ao outro (EC-29)",
    // De y 675 a 1125 numa porta de 500 a 1300: sobram 175 de cada lado.
    [coffeeTable("mesa", 900)],
    [occupies("bedroom-door", 175, "mesa")],
  ),
  openingCase(
    "partes não comparáveis dentro do vão",
    [
      {
        ...cabinet(5950, 900, 90),
        type: "piano" as FurnitureTypeId,
      },
    ],
    [{ category: "K-02", opening: "bedroom-door", objects: ["armario"] }],
    [],
    ["armario"],
  ),
];

export interface BoundsCase {
  readonly name: string;
  readonly project: Project;
  readonly objects: readonly FurnitureObject[];
  readonly expected: readonly {
    readonly category: "K-08" | "K-09";
    readonly object: string;
  }[];
  /** Os K-04, que continuam valendo ao lado dos resultados de limites (FR-077). */
  readonly walls: readonly {
    readonly object: string;
    readonly ids: readonly string[];
  }[];
  readonly unanalyzed: readonly string[];
}

const boundsCase = (
  name: string,
  objects: readonly FurnitureObject[],
  expected: BoundsCase["expected"] = [],
  walls: BoundsCase["walls"] = [],
  project: Project = referenceHouse.project,
  unanalyzed: readonly string[] = [],
): BoundsCase => ({ name, project, objects, expected, walls, unanalyzed });

/** A casa em L da tabela H: o ambiente de 4 × 4 m sem um canto de 2 × 2 m, com paredes de 150 mm. */
const lHouse: Project = {
  ...lShapedRoom.project,
  walls: (
    [
      ["south", [-75, -75], [4075, -75]],
      ["east", [4075, -75], [4075, 2075]],
      ["inner-north", [4075, 2075], [2075, 2075]],
      ["inner-east", [2075, 2075], [2075, 4075]],
      ["north", [2075, 4075], [-75, 4075]],
      ["west", [-75, 4075], [-75, -75]],
    ] as const
  ).map(([id, from, to]) => wallBetween(id, from, to, 150)),
};

const sofaAt = (x: number, y: number, rotation = 0) =>
  objectAt({ id: "sofa", type: "sofa", at: [x, y], rotation });

/** A face de fora da parede sul fica em `y` = −150, e o armário tem 550 mm de profundidade. */
const atSouthFace = (y: number) => cabinet(2000, y);

const [inside, farCorner, farEast] = fromFurniture(outsideRooms);
const partly = (object: string) => ({ category: "K-08", object }) as const;
const wholly = (object: string) => ({ category: "K-09", object }) as const;

/** Um tipo que o catálogo não conhece: o volume existe, e a forma não. */
const unreadable = (object: FurnitureObject): FurnitureObject => ({
  ...object,
  type: "piano" as FurnitureTypeId,
});

/** Tabelas G e H, e os casos de borda dos limites da casa. */
export const boundsCases: readonly BoundsCase[] = [
  boundsCase(
    "sofá atravessando a parede externa: conflito e parte fora",
    [sofaAt(4000, -150)],
    [partly("sofa")],
    [{ object: "sofa", ids: ["south"] }],
  ),
  boundsCase(
    "os três sofás de `outsideRooms`",
    fromFurniture(outsideRooms),
    [wholly(farCorner?.id ?? ""), wholly(farEast?.id ?? "")],
    [{ object: inside?.id ?? "", ids: ["middle"] }],
  ),
  boundsCase(
    "casa em L: os quatro cantos dentro e parte na reentrância (EC-33, EC-82)",
    [
      objectAt({
        id: "sofa",
        type: "sofa",
        at: [2100, 2100],
        rotation: 315,
        size: [2800, 500, 850],
      }),
    ],
    [partly("sofa")],
    [{ object: "sofa", ids: ["inner-east", "inner-north"] }],
    lHouse,
  ),
  boundsCase(
    "casa em L: dentro, sobre as emendas das peças do ambiente",
    [sofaAt(1100, 1100, 45)],
    [],
    [],
    lHouse,
  ),
  boundsCase(
    "casa em L: todo na reentrância (EC-82)",
    [sofaAt(3300, 3300)],
    [wholly("sofa")],
    [],
    lHouse,
  ),
  boundsCase("sofá sobre o limite entre sala e cozinha (EC-32)", [
    sofaAt(3000, 3800),
  ]),
  boundsCase(
    "armário dentro da parede externa: está na casa (FR-077)",
    [atSouthFace(200)],
    [],
    [{ object: "armario", ids: ["south"] }],
  ),
  boundsCase(
    "1 mm além da face de fora não é parte fora",
    [atSouthFace(124)],
    [],
    [{ object: "armario", ids: ["south"] }],
  ),
  boundsCase(
    "2 mm além da face de fora é parte fora",
    [atSouthFace(123)],
    [partly("armario")],
    [{ object: "armario", ids: ["south"] }],
  ),
  boundsCase(
    "entrar 1 mm na casa é estar fora",
    [atSouthFace(-424)],
    [wholly("armario")],
  ),
  boundsCase(
    "entrar 2 mm na casa é estar em parte fora",
    [atSouthFace(-423)],
    [partly("armario")],
    [{ object: "armario", ids: ["south"] }],
  ),
  boundsCase(
    "tapete em parte fora, como qualquer objeto (EC-73)",
    [objectAt({ id: "tapete", type: "rug", at: [3500, 0] })],
    [partly("tapete")],
    [{ object: "tapete", ids: ["south"] }],
  ),
  boundsCase(
    "junto ao limite de 100 m (EC-37)",
    [sofaAt(99_000, 99_000)],
    [wholly("sofa")],
  ),
  boundsCase(
    "num espaço que nenhum ambiente declara (EC-35)",
    [sofaAt(8000, 1750)],
    [wholly("sofa")],
    [],
    {
      ...referenceHouse.project,
      rooms: referenceHouse.project.rooms.filter(({ id }) => id !== "bedroom"),
    },
  ),
  boundsCase(
    "casa sem nenhum ambiente declarado (EC-36)",
    [sofaAt(90_000, 0)],
    [],
    [],
    {
      ...referenceHouse.project,
      rooms: [],
    },
  ),
  boundsCase(
    "partes não comparáveis saindo da casa: não dá para afirmar",
    [unreadable(atSouthFace(100))],
    [],
    [],
    referenceHouse.project,
    ["armario"],
  ),
  boundsCase(
    "partes não comparáveis, todo fora: o volume basta",
    [unreadable(atSouthFace(-2000))],
    [wholly("armario")],
  ),
];
