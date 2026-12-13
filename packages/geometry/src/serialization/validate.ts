import {
  collectIssues,
  createIssue,
  type Issue,
  failure,
  type IssueList,
  type Result,
} from "../issues.ts";
import { checkDocument } from "../measurement/check.ts";
import { parseDraftDocument, parseProjectDocument } from "../project/schema.ts";
import type { Draft, Project } from "../project/types.ts";
import { checkCollections, checkStructure, isRecord } from "./input-guard.ts";

/** Validação de projetos e de rascunhos. Contrato: specs/002-geometry-core/contracts/errors.md. */

export type ProjectResult =
  | { readonly ok: true; readonly value: Project }
  | ({
      readonly ok: false;
      /** `incomplete` quando só faltam medidas. Qualquer outro erro torna o projeto `invalid`. */
      readonly outcome: "incomplete" | "invalid";
    } & IssueList);

const SUPPORTED_VERSION = 1;

/**
 * Único caminho de dados desconhecidos, ou de um rascunho, para `Project`. Os níveis rodam em ordem, e cada
 * um só quando o anterior passou: estrutura, versão, quantidades e schema. As regras semânticas,
 * referenciais e geométricas rodam juntas, e cada uma pula só o que depende de um dado errado (FR-101).
 * Devolve uma cópia.
 */
export function validateProject(input: unknown): ProjectResult {
  const barred = checkBarriers(input);
  if (barred.length > 0) return rejectProject(barred);
  const document = parseProjectDocument(input);
  if (!document.ok) return { ...document, outcome: "invalid" };

  // Uma cota pode divergir da geometria sem invalidar o projeto (FR-098, FR-104).
  const issues = checkDocument(document.value).issues.filter(
    ({ category }) => category !== "dimensional",
  );
  if (issues.length > 0) return rejectProject(issues);
  // Uma medida desconhecida teria erro próprio: aqui, todas têm valor.
  return { ok: true, value: document.value as Project };
}

/**
 * Confere só a estrutura mínima e os limites (FR-106). Um rascunho aceito **não** foi validado: pode ter
 * medidas desconhecidas, valores fora da faixa, referências inexistentes e geometria impossível, que aparecem
 * em `analyzeProject`. Devolve uma cópia, sem corrigir nem descartar nada (FR-107).
 */
export function validateDraft(input: unknown): Result<Draft> {
  const barred = checkBarriers(input);
  return barred.length > 0 ? failure(barred) : parseDraftDocument(input);
}

/** O que precisa passar antes do schema. Devolve os erros da primeira barreira que falhar. */
function checkBarriers(input: unknown): Issue[] {
  for (const check of [checkStructure, checkVersion, checkCollections]) {
    const issues = check(input);
    if (issues.length > 0) return issues;
  }
  return [];
}

/** A classificação usa todos os erros, e não só os que cabem na lista devolvida. */
export const rejectProject = (
  issues: readonly Issue[],
): Extract<ProjectResult, { ok: false }> => ({
  ok: false,
  outcome: issues.every(({ code }) => code === "measurement.unknown")
    ? "incomplete"
    : "invalid",
  ...collectIssues(issues),
});

/** Antes de interpretar o restante, que pode ter outro formato em outra versão (EC-31). */
function checkVersion(input: unknown): Issue[] {
  if (!isRecord(input)) return [];
  const { schemaVersion: received } = input;
  if (received === SUPPORTED_VERSION) return [];
  if (received === undefined)
    return [
      createIssue({
        code: "schema.missing_version",
        entity: "project",
        field: "schemaVersion",
      }),
    ];
  const isReadable = typeof received === "string" || Number.isFinite(received);
  return [
    createIssue({
      code: "schema.unsupported_version",
      entity: "project",
      field: "schemaVersion",
      details: {
        supportedVersion: SUPPORTED_VERSION,
        ...(isReadable && { receivedVersion: received as string | number }),
      },
    }),
  ];
}
