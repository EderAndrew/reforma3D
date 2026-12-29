import type { MaterialType } from "./budget.ts";
import type { MaterialReport, MissingField } from "./calculate.ts";
import { comparePlaces, splitCents } from "./exact.ts";

/**
 * Do que cada material deu para o orçamento inteiro: a divisão por lugar, as somas, as pendências e a situação
 * (data-model.md § Resultado). Nada é medido nem arredondado aqui, fora os centavos da divisão. Uso interno do pacote.
 */

export interface MaterialShare {
  /** `null` é o lado de fora. */
  readonly roomId: string | null;
  readonly cents: number;
}

export interface SplitMaterialReport extends MaterialReport {
  /** O custo por lugar, na ordem de identidade. Vazio sem custo. */
  readonly split: readonly MaterialShare[];
}

export interface CategoryCost {
  readonly category: MaterialType;
  /** `null` quando nada tem custo conhecido: nunca zero no lugar do desconhecido. */
  readonly costCents: number | null;
  readonly pendingCount: number;
}

export type PlaceCost = (
  | { readonly kind: "room"; readonly roomId: string }
  | { readonly kind: "exterior"; readonly roomId: null }
) & {
  readonly costCents: number | null;
  readonly pendingCount: number;
};

/** `not-yet`: um tipo que esta versão ainda não calcula, para nunca passar por preço completo. */
export type PendingReason =
  | "missing-parameter"
  | "no-price"
  | "unmeasured-surface"
  | "too-many"
  | "not-yet";

export interface Pending {
  readonly materialId: string;
  readonly reason: PendingReason;
  /** Só em `missing-parameter`. */
  readonly missing: readonly MissingField[];
}

export interface BudgetReport {
  readonly state: "empty" | "pending" | "priced";
  readonly knownTotalCents: number | null;
  /** Na ordem do orçamento. */
  readonly materials: readonly SplitMaterialReport[];
  /** Só os tipos em uso, numa ordem fixa. */
  readonly categories: readonly CategoryCost[];
  /** Na ordem de identidade, com o lado de fora por último. */
  readonly places: readonly PlaceCost[];
  /** Na ordem dos materiais e, em cada um, na de `PendingReason`. */
  readonly pending: readonly Pending[];
}

const CATEGORY_ORDER: readonly MaterialType[] = [
  "paint",
  "floor",
  "covering",
  "baseboard",
  "auxiliary",
];

/** A divisão do custo na proporção da base de cada lugar (RC-09). */
function splitOf({
  bases,
  costCents,
}: MaterialReport): readonly MaterialShare[] {
  if (costCents === null) return [];
  const areas = new Map<string | null, number>();
  for (const { roomId, measure } of bases)
    areas.set(roomId, (areas.get(roomId) ?? 0) + (measure?.areaMm2 ?? 0));
  return splitCents(
    costCents,
    Array.from(areas, ([key, base]) => ({ key, base })),
  ).map(({ key, cents }) => ({ roomId: key, cents }));
}

function pendingOf({
  materialId,
  status,
  missing,
  bases,
  priceCents,
}: MaterialReport & { readonly priceCents: number | undefined }): Pending[] {
  if (status === "unused") return [];
  const found: [PendingReason, boolean][] = [
    ["missing-parameter", missing.length > 0],
    // Um tipo ainda não calculado não pede preço: a tela nem o deixa informar.
    ["no-price", status !== "not-yet" && priceCents === undefined],
    ["unmeasured-surface", bases.some(({ measure }) => measure === null)],
    ["too-many", status === "too-many"],
    ["not-yet", status === "not-yet"],
  ];
  return found.flatMap(([reason, is]) =>
    is
      ? [
          {
            materialId,
            reason,
            missing: reason === "missing-parameter" ? missing : [],
          },
        ]
      : [],
  );
}

/** Soma o que tem custo; `null` se nada tem. */
function known(costs: readonly (number | null)[]): number | null {
  const found = costs.filter((cost) => cost !== null);
  return found.length === 0 ? null : found.reduce((sum, cost) => sum + cost, 0);
}

export function consolidate(
  reports: readonly (MaterialReport & {
    readonly priceCents?: number | undefined;
  })[],
): BudgetReport {
  const items = reports.map(({ priceCents, ...report }) => {
    const material: SplitMaterialReport = {
      ...report,
      split: splitOf(report),
    };
    return { material, pending: pendingOf({ ...report, priceCents }) };
  });
  const used = items.filter(({ material }) => material.status !== "unused");
  const materials = items.map(({ material }) => material);
  const pending = items.flatMap((item) => item.pending);

  const categories = CATEGORY_ORDER.flatMap((category) => {
    const own = used.filter(({ material }) => material.type === category);
    return own.length === 0
      ? []
      : [
          {
            category,
            costCents: known(own.map(({ material }) => material.costCents)),
            pendingCount: own.reduce(
              (sum, item) => sum + item.pending.length,
              0,
            ),
          },
        ];
  });

  const roomIds = new Set(
    used.flatMap(({ material }) => material.bases.map(({ roomId }) => roomId)),
  );
  const places = [...roomIds]
    .toSorted(comparePlaces)
    .map((roomId): PlaceCost => {
      const here = used.filter(({ material }) =>
        material.bases.some((base) => base.roomId === roomId),
      );
      return {
        ...(roomId === null
          ? { kind: "exterior", roomId }
          : { kind: "room", roomId }),
        costCents: known(
          here.flatMap(({ material }) =>
            material.split
              .filter((share) => share.roomId === roomId)
              .map(({ cents }) => cents),
          ),
        ),
        pendingCount: here.reduce((sum, item) => sum + item.pending.length, 0),
      };
    });

  const knownTotalCents = known(materials.map(({ costCents }) => costCents));
  // FR-075: se as três somas não baterem, nenhum total sai, e a tela mostra "indisponível" (EC-57).
  for (const parts of [categories, places])
    if (known(parts.map(({ costCents }) => costCents)) !== knownTotalCents)
      throw new Error("as somas do orçamento não batem");

  return {
    state:
      used.length === 0 ? "empty" : pending.length > 0 ? "pending" : "priced",
    knownTotalCents,
    materials,
    categories,
    places,
    pending,
  };
}
