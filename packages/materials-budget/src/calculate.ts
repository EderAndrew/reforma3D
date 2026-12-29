import type { Analysis } from "@repo/geometry/analysis";
import type { Project } from "@repo/geometry/project";
import type { FurnitureTypeId } from "@repo/furniture/catalog";
import { wallBases, type MaterialBases } from "./bases.ts";
import type { Budget, Material, MaterialType, Paint } from "./budget.ts";
import { consolidate, type BudgetReport } from "./consolidate.ts";
import { countPackages } from "./exact.ts";
import { BASE_RESIDUE_MM2 } from "./limits.ts";

/**
 * O orçamento calculado: derivado da casa atual, sem gravar nada e sem mudar a entrada (FR-002, R-08). Por enquanto
 * só a tinta é calculada.
 */

export type { DivergentDimension, LeftOutFreeEnd } from "./bases.ts";
export type { SurfaceMeasure, WallBase } from "./bases.ts";
export type {
  BudgetReport,
  CategoryCost,
  MaterialShare,
  Pending,
  PendingReason,
  PlaceCost,
  SplitMaterialReport,
} from "./consolidate.ts";

export interface BudgetInput {
  readonly project: Project;
  readonly analysis: Analysis;
  readonly budget: Budget;
  /** Com o ambiente do ponto de referência, já resolvido. `null` é fora dos ambientes. */
  readonly objects: readonly {
    readonly id: string;
    readonly type: FurnitureTypeId;
    readonly roomId: string | null;
  }[];
}

/** `not-yet`: um tipo de material que esta versão ainda não calcula. */
export type MaterialStatus =
  "unused" | "missing" | "partial" | "too-many" | "calculated" | "not-yet";

/** O que falta para a quantidade (data-model.md § Material). O preço é só do custo. */
export type MissingField =
  | "yieldMm2"
  | "yieldPer"
  | "yieldBasis"
  | "marginPerMille"
  | "coats"
  | "contentMl";

/** Em litros ou em embalagens, conforme o rendimento. Valores completos: quem arredonda é a tela (FR-101). */
export interface Quantity {
  readonly unit: "liter" | "package";
  readonly consumed: number;
  /** Com a margem. */
  readonly needed: number;
  readonly packages: number;
  readonly purchased: number;
  readonly leftover: number;
}

export interface MaterialReport extends MaterialBases {
  readonly materialId: string;
  readonly type: MaterialType;
  readonly status: MaterialStatus;
  readonly missing: readonly MissingField[];
  /** A soma das bases com medida. */
  readonly areaMm2: number;
  /** Em um material parcial, só o que há. */
  readonly quantity: Quantity | null;
  /** Só com quantidade inteira e preço: nunca zero no lugar do desconhecido. */
  readonly costCents: number | null;
}

export function calculateBudget(input: BudgetInput): BudgetReport {
  const { budget } = input;
  return consolidate(
    budget.materials.map((material) => ({
      ...(material.type === "paint"
        ? paintReport(input, material)
        : otherReport(budget, material)),
      priceCents: material.priceCents,
    })),
  );
}

const NOTHING = {
  missing: [],
  bases: [],
  leftOut: [],
  areaMm2: 0,
  quantity: null,
  costCents: null,
} as const;

function otherReport(
  { walls, rooms, links }: Budget,
  { id, type }: Material,
): MaterialReport {
  const used =
    walls.some(({ materialId }) => materialId === id) ||
    rooms.some(({ materialId }) => materialId === id) ||
    links.some(({ auxiliaryId }) => auxiliaryId === id);
  return {
    ...NOTHING,
    materialId: id,
    type,
    status: used ? "not-yet" : "unused",
  };
}

interface PaintTerms {
  readonly yieldMm2: number;
  readonly yieldPer: "liter" | "package";
  readonly marginPerMille: number;
  readonly coats: number;
  readonly contentMl: number | undefined;
}

/** O que a conta da tinta precisa, ou o que falta para tê-la. */
function paintTerms(
  paint: Paint,
): { readonly missing: readonly MissingField[] } | PaintTerms {
  const { yieldMm2, yieldPer, yieldBasis, marginPerMille, coats, contentMl } =
    paint;
  if (
    yieldMm2 === undefined ||
    yieldPer === undefined ||
    yieldBasis === undefined ||
    marginPerMille === undefined ||
    (yieldBasis === "coat" && coats === undefined) ||
    (yieldPer === "liter" && contentMl === undefined)
  ) {
    const absent: [MissingField, boolean][] = [
      ["yieldMm2", yieldMm2 === undefined],
      ["yieldPer", yieldPer === undefined],
      ["yieldBasis", yieldBasis === undefined],
      ["marginPerMille", marginPerMille === undefined],
      ["coats", yieldBasis === "coat" && coats === undefined],
      ["contentMl", yieldPer === "liter" && contentMl === undefined],
    ];
    return {
      missing: absent.flatMap(([field, is]) => (is ? [field] : [])),
    };
  }
  return {
    yieldMm2,
    yieldPer,
    marginPerMille,
    // Na pintura acabada as demãos não entram, mesmo guardadas (FR-041).
    coats: yieldBasis === "coat" ? (coats ?? 1) : 1,
    contentMl,
  };
}

function paintReport(
  { project, analysis, budget }: BudgetInput,
  paint: Paint,
): MaterialReport {
  const { id, type, priceCents } = paint;
  const { bases, leftOut } = wallBases(
    project,
    analysis,
    budget.walls.filter(({ materialId }) => materialId === id),
  );
  const measured = bases.flatMap(({ measure }) => (measure ? [measure] : []));
  const areaMm2 = measured.reduce((sum, measure) => sum + measure.areaMm2, 0);
  const report = {
    ...NOTHING,
    materialId: id,
    type,
    bases,
    leftOut,
    areaMm2,
  };
  if (bases.length === 0) return { ...report, status: "unused" };

  const terms = paintTerms(paint);
  if ("missing" in terms)
    return { ...report, status: "missing", missing: terms.missing };

  const isPartial = measured.length < bases.length;
  if (measured.length === 0) return { ...report, status: "partial" };

  const { yieldMm2, yieldPer, coats, marginPerMille, contentMl } = terms;
  const count = countPackages(
    areaMm2,
    BASE_RESIDUE_MM2,
    // Embalagens por mm²: demãos e margem sobre o rendimento, e o conteúdo quando o rendimento é por litro.
    BigInt(coats) * BigInt(1_000 + marginPerMille),
    BigInt(yieldMm2) * BigInt(yieldPer === "liter" ? (contentMl ?? 0) : 1_000),
  );
  if (!count.ok)
    return {
      ...report,
      status: count.reason === "too-many" ? "too-many" : "partial",
    };

  const { packages } = count;
  // Sem volume, a conta é em embalagens (FR-042).
  const litersPerPackage = contentMl === undefined ? null : contentMl / 1_000;
  const perYield = (areaMm2 * coats) / yieldMm2;
  const consumed =
    yieldPer === "liter" || litersPerPackage === null
      ? perYield
      : perYield * litersPerPackage;
  const needed = (consumed * (1_000 + marginPerMille)) / 1_000;
  const purchased = packages * (litersPerPackage ?? 1);
  return {
    ...report,
    status: isPartial ? "partial" : "calculated",
    quantity: {
      unit: litersPerPackage === null ? "package" : "liter",
      consumed,
      needed,
      packages,
      purchased,
      // O resíduo desprezado na compra não vira sobra negativa.
      leftover: Math.max(0, purchased - needed),
    },
    costCents:
      isPartial || priceCents === undefined ? null : packages * priceCents,
  };
}
