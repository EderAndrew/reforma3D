import type { Result } from "../issues.ts";
import type { Draft, Project } from "../project/types.ts";
import { parseJson, writeJson } from "./input-guard.ts";
import {
  type ProjectResult,
  validateDraft,
  validateProject,
} from "./validate.ts";

/**
 * Gravação e leitura em JSON. As duas validam de novo: nem o tipo nem a marca `kind` provam que os dados são
 * válidos (FR-104, FR-108). Nada derivado é gravado (FR-003). Cada leitura recusa a marca da outra.
 */

export function serializeProject(project: Project): Result<string> {
  const result = validateProject(project);
  if (!result.ok)
    return { ok: false, issues: result.issues, truncated: result.truncated };
  return writeJson(result.value);
}

export function deserializeProject(text: string): ProjectResult {
  const parsed = parseJson(text);
  return parsed.ok
    ? validateProject(parsed.value)
    : { ...parsed, outcome: "invalid" };
}

/** Grava mesmo com erros de medida, referência ou geometria. Só a estrutura mínima é exigida (FR-107). */
export function serializeDraft(draft: Draft): Result<string> {
  const result = validateDraft(draft);
  return result.ok ? writeJson(result.value) : result;
}

/** Ler um rascunho não o valida nem o torna projeto (FR-108). */
export function deserializeDraft(text: string): Result<Draft> {
  const parsed = parseJson(text);
  return parsed.ok ? validateDraft(parsed.value) : parsed;
}
