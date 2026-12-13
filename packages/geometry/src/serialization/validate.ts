import {
  collectIssues,
  createIssue,
  type Issue,
  type IssueList,
} from "../issues.ts";
import { checkDocument } from "../measurement/check.ts";
import { parseProjectDocument } from "../project/schema.ts";
import type { Project } from "../project/types.ts";
import { checkCollections, checkStructure, isRecord } from "./input-guard.ts";

/** Validação completa. Contrato: specs/002-geometry-core/contracts/errors.md. */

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
  for (const check of [checkStructure, checkVersion, checkCollections]) {
    const issues = check(input);
    if (issues.length > 0) return rejectProject(issues);
  }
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
