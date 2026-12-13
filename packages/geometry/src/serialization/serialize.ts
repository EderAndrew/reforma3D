import type { Result } from "../issues.ts";
import type { Project } from "../project/types.ts";
import { parseJson, writeJson } from "./input-guard.ts";
import { type ProjectResult, validateProject } from "./validate.ts";

/**
 * Gravação e leitura em JSON. As duas validam de novo: nem o tipo nem a marca `kind` provam que os dados são
 * válidos (FR-104, FR-108). Nada derivado é gravado (FR-003).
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
