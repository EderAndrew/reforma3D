import { CATALOG, type FurnitureTypeId, type Range } from "./catalog.ts";

/**
 * Casos de medidas para provar a fidelidade das formas e os tetos de triângulos (R-07). Só medidas de entrada: o
 * esperado é regra (a forma ocupa exatamente o volume), e não número a acompanhar a saída do código.
 */
export interface DimensionCase {
  readonly type: FurnitureTypeId;
  readonly widthMm: number;
  readonly depthMm: number;
  readonly heightMm: number;
  /** `combination`: mínimo, padrão ou máximo nas três medidas. `cut`: 1 mm antes, no ponto ou 1 mm depois de um corte. */
  readonly kind: "combination" | "cut";
}

type Dimension = "widthMm" | "depthMm" | "heightMm";

/**
 * Pontos de corte das adaptações e das simplificações de `contracts/furniture-api.md` § Formas e de O5, calculados à
 * mão: onde uma regra muda de lado (`min(a, b)`, `round`, `floor` e os limiares da tabela).
 */
const CUTS: Partial<
  Record<FurnitureTypeId, Partial<Record<Dimension, readonly number[]>>>
> = {
  sofa: { widthMm: [1100, 1250], heightMm: [600], depthMm: [800] },
  armchair: { widthMm: [650, 1000], heightMm: [600], depthMm: [800] },
  "tv-stand": { widthMm: [900, 1500, 2100, 2700], heightMm: [300, 500] },
  "coffee-table": { widthMm: [500], depthMm: [500], heightMm: [400] },
  television: { depthMm: [20], widthMm: [400], heightMm: [400] },
  bed: { heightMm: [600, 1100], depthMm: [1200] },
  wardrobe: { widthMm: [750, 1250, 1750, 2250, 2750, 3250, 3750] },
  dresser: { heightMm: [600, 800, 1000, 1200] },
  refrigerator: { heightMm: [1500] },
  stove: { widthMm: [540, 700] },
  cabinet: { widthMm: [750, 1250, 1750, 2250, 2750] },
  table: { widthMm: [600], depthMm: [600] },
  chair: { widthMm: [400], depthMm: [400], heightMm: [800] },
  toilet: { depthMm: [600], heightMm: [400] },
  vanity: { widthMm: [580, 750, 1250, 1750], depthMm: [430], heightMm: [900] },
  "washing-machine": { depthMm: [600], heightMm: [800] },
  plant: { heightMm: [1143] },
  picture: { widthMm: [300], heightMm: [300] },
};

const inside = (range: Range, value: number): boolean =>
  value >= range.minMm && value <= range.maxMm;

function build(): readonly DimensionCase[] {
  const cases: DimensionCase[] = [];
  const seen = new Set<string>();
  const add = (c: DimensionCase): void => {
    const key = [c.type, c.widthMm, c.depthMm, c.heightMm, c.kind].join("|");
    if (seen.has(key)) return;
    seen.add(key);
    cases.push(c);
  };
  for (const type of CATALOG) {
    const pick = (r: Range): number[] => [r.minMm, r.defaultMm, r.maxMm];
    for (const widthMm of pick(type.width)) {
      for (const depthMm of pick(type.depth)) {
        for (const heightMm of pick(type.height)) {
          add({
            type: type.id,
            widthMm,
            depthMm,
            heightMm,
            kind: "combination",
          });
        }
      }
    }
    const ranges: Record<Dimension, Range> = {
      widthMm: type.width,
      depthMm: type.depth,
      heightMm: type.height,
    };
    for (const [dimension, points] of Object.entries(CUTS[type.id] ?? {}) as [
      Dimension,
      number[],
    ][]) {
      for (const point of points) {
        for (const value of [point - 1, point, point + 1]) {
          if (!inside(ranges[dimension], value)) continue;
          add({
            type: type.id,
            widthMm: type.width.defaultMm,
            depthMm: type.depth.defaultMm,
            heightMm: type.height.defaultMm,
            [dimension]: value,
            kind: "cut",
          });
        }
      }
    }
  }
  return Object.freeze(cases);
}

export const dimensionCases: readonly DimensionCase[] = build();
