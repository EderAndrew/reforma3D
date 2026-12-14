import { analyzeProject, type Analysis } from "@repo/geometry/analysis";
import type { Issue } from "@repo/geometry/issues";
import type { Project } from "@repo/geometry/project";
import { validateDraft, validateProject } from "@repo/geometry/validation";

/**
 * Única entrada de dados não confiáveis do renderer (contracts/renderer-api.md, SEC-001). A situação vem só da
 * validação do Geometry Core: o tipo ou a marca dos dados nunca prova validade (FR-011). Nada é corrigido nem
 * descartado, e a entrada não é alterada (FR-004, FR-013).
 */

/** data-model.md `OpenedProject`. Só `ready` pode ser desenhado. */
export type OpenedProject =
  | {
      readonly kind: "ready";
      /** Cópia validada pelo Geometry Core. */
      readonly project: Project;
      readonly analysis: Analysis;
      /** Sem paredes nem ambientes (EC-01). */
      readonly isEmpty: boolean;
      /** Há cota confirmada divergente ou cotas confirmadas em conflito (FR-012). */
      readonly hasInconsistency: boolean;
      /** Alguma medida de entrada ou cota não está confirmada. */
      readonly hasUnconfirmed: boolean;
    }
  /** Só faltam medidas. */
  | { readonly kind: "incomplete"; readonly issues: readonly Issue[] }
  /** Todos os erros são de recurso ainda não suportado. */
  | { readonly kind: "unsupported"; readonly issues: readonly Issue[] }
  /** Aceito como rascunho, com ou sem problemas, que não são analisados aqui (FR-014). */
  | { readonly kind: "draft" }
  /** Qualquer outro caso, inclusive rascunho malformado. */
  | {
      readonly kind: "invalid";
      readonly issues: readonly Issue[];
      readonly truncated: boolean;
    };

const INCONSISTENCY_CODES: ReadonlySet<string> = new Set([
  "dimension.divergent",
  "dimension.conflict",
]);

export function openProject(input: unknown): OpenedProject {
  const result = validateProject(input);
  if (result.ok)
    return describeProject(result.value, analyzeProject(result.value));
  if (validateDraft(input).ok) return { kind: "draft" };

  const { outcome, issues, truncated } = result;
  if (outcome === "incomplete") return { kind: "incomplete", issues };
  // Com a lista cortada, não há como saber se todos os erros são de recurso não suportado.
  const isUnsupported =
    !truncated && issues.every(({ category }) => category === "unsupported");
  return isUnsupported
    ? { kind: "unsupported", issues }
    : { kind: "invalid", issues, truncated };
}

/**
 * S1 (contracts/editor-api.md): classifica um projeto que o Geometry Core já validou, com a análise que ele gerou,
 * sem validar de novo. Confia em quem chama, como `buildHouseScene`: a entrada de dados não confiáveis continua a
 * ser `openProject`.
 */
export function describeProject(
  project: Project,
  analysis: Analysis,
): Extract<OpenedProject, { kind: "ready" }> {
  return {
    kind: "ready",
    project,
    analysis,
    isEmpty: project.walls.length === 0 && project.rooms.length === 0,
    hasInconsistency: analysis.issues.some(({ code }) =>
      INCONSISTENCY_CODES.has(code),
    ),
    hasUnconfirmed: hasUnconfirmed(project),
  };
}

/** Lê a confirmação declarada em cada medida de entrada e em cada cota. Não calcula nada. */
function hasUnconfirmed({
  walls,
  openings,
  virtualBoundaries,
  dimensions,
}: Project): boolean {
  const statuses = [
    ...walls.flatMap((wall) => [
      wall.start,
      wall.end,
      wall.thickness,
      wall.height,
      wall.baseElevation,
    ]),
    ...openings.flatMap((opening) => [
      opening.offset,
      opening.width,
      opening.height,
      opening.elevation,
    ]),
    ...virtualBoundaries.flatMap((boundary) => [boundary.start, boundary.end]),
    ...dimensions,
  ].map(({ status }) => status);
  return statuses.some((status) => status !== "confirmed");
}
