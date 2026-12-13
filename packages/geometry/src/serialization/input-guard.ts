import { createIssue, failure, type Issue, type Result } from "../issues.ts";
import {
  MAX_DEPTH,
  MAX_DIMENSIONS,
  MAX_FACES_PER_ROOM,
  MAX_JSON_LENGTH,
  MAX_OPENINGS,
  MAX_ROOMS,
  MAX_VALUES,
  MAX_VIRTUAL_BOUNDARIES,
  MAX_WALLS,
} from "../limits.ts";
import { formatPath } from "../project/schema.ts";

/**
 * Barreiras antes do schema, para dados de qualquer origem (SEC-001 a SEC-004). Nada aqui interpreta o
 * projeto. Uso interno.
 */

/** Nível sintático. O tamanho é conferido antes da leitura. */
export function parseJson(text: string): Result<unknown> {
  const size = checkSize(text);
  if (!size.ok) return size;
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    // A mensagem do motor muda entre ambientes e pode copiar um trecho da planta (SEC-006).
    return failure([createIssue({ code: "json.invalid", entity: "project" })]);
  }
}

/** Espera dados já validados. Um texto que a leitura recusaria também não é gravado. */
export const writeJson = (value: object): Result<string> =>
  checkSize(JSON.stringify(value));

const checkSize = (text: string): Result<string> =>
  text.length <= MAX_JSON_LENGTH
    ? { ok: true, value: text }
    : failure([
        createIssue({
          code: "limit.exceeded",
          entity: "project",
          details: { length: text.length, maximum: MAX_JSON_LENGTH },
        }),
      ]);

type Path = readonly (string | number)[];

/** Um objeto ou lista a percorrer, ou o aviso de que tudo dentro dele já foi percorrido. */
type Step =
  | { readonly value: object; readonly path: Path }
  | { readonly leaving: object };

/**
 * Percorre a estrutura sem recursão, para não estourar a pilha. Lê só descritores de propriedades: um
 * _getter_ é recusado sem ser executado. Custo: O(valores), até `MAX_VALUES`.
 */
export function checkStructure(input: unknown): Issue[] {
  const issues: Issue[] = [];
  const report = (
    code: Issue["code"],
    path: Path,
    details: Issue["details"] = {},
  ) => {
    issues.push(
      createIssue({
        code,
        entity: "project",
        field: path.length > 0 ? formatPath(path) : null,
        details,
      }),
    );
  };
  /** Do objeto atual até a raiz. O mesmo objeto em dois ramos não é um ciclo. */
  const ancestors = new Set<object>();
  const pending: Step[] = [];
  const visit = (value: unknown, path: Path) => {
    if (typeof value === "function") report("schema.not_plain_data", path);
    else if (typeof value === "object" && value !== null)
      pending.push({ value, path });
  };

  let count = 1;
  visit(input, []);
  for (let step = pending.pop(); step; step = pending.pop()) {
    if ("leaving" in step) {
      ancestors.delete(step.leaving);
      continue;
    }
    const { value, path } = step;
    if (ancestors.has(value)) {
      report("schema.circular_reference", path);
      continue;
    }
    // O caminho tem um item por nível acima deste.
    if (path.length >= MAX_DEPTH) {
      report("limit.exceeded", path, { maximum: MAX_DEPTH });
      continue;
    }
    if (!isPlain(value)) {
      report("schema.not_plain_data", path);
      continue;
    }
    // O tamanho da lista vem antes das chaves, que seriam uma por item.
    const keys =
      Array.isArray(value) && value.length > MAX_VALUES
        ? null
        : Reflect.ownKeys(value);
    count += keys?.length ?? MAX_VALUES;
    // `length` é uma chave da lista, mas não um valor.
    if (Array.isArray(value)) count -= 1;
    if (!keys || count > MAX_VALUES)
      // Só este erro: os anteriores dependeriam da ordem dos campos (FR-120).
      return [
        createIssue({
          code: "limit.exceeded",
          entity: "project",
          details: { maximum: MAX_VALUES },
        }),
      ];
    // Um buraco na lista não tem chave, e um campo a mais nela seria ignorado.
    if (Array.isArray(value) && keys.length !== value.length + 1)
      report("schema.not_plain_data", path);

    ancestors.add(value);
    pending.push({ leaving: value });
    for (const key of keys) {
      if (Array.isArray(value) && key === "length") continue;
      const isIndex = Array.isArray(value) && /^\d+$/.test(String(key));
      const at = [...path, isIndex ? Number(key) : String(key)];
      const property = Object.getOwnPropertyDescriptor(value, key);
      if (
        typeof key !== "symbol" &&
        property?.enumerable &&
        "value" in property
      )
        visit(property.value, at);
      else report("schema.not_plain_data", at);
    }
  }
  return issues;
}

function isPlain(value: object): boolean {
  const prototype: unknown = Object.getPrototypeOf(value);
  return Array.isArray(value)
    ? prototype === Array.prototype
    : prototype === null || prototype === Object.prototype;
}

const MAXIMUMS = {
  walls: MAX_WALLS,
  rooms: MAX_ROOMS,
  openings: MAX_OPENINGS,
  virtualBoundaries: MAX_VIRTUAL_BOUNDARIES,
  dimensions: MAX_DIMENSIONS,
};

/**
 * Quantidades por coleção, antes de o schema conferir cada item. Espera dados aprovados por
 * `checkStructure`. O que não é lista fica para o schema.
 */
export function checkCollections(input: unknown): Issue[] {
  if (!isRecord(input)) return [];
  const issues = Object.entries(MAXIMUMS).flatMap(([field, maximum]) => {
    const count = lengthOf(input[field]);
    return count > maximum
      ? [
          createIssue({
            code: "limit.exceeded",
            entity: "project",
            field,
            details: { count, maximum },
          }),
        ]
      : [];
  });
  // Com ambientes demais, as faces de cada um nem são contadas.
  if (issues.length > 0 || !Array.isArray(input.rooms)) return issues;
  return input.rooms.flatMap((room: unknown, index) => {
    const count = isRecord(room) ? lengthOf(room.walls) : 0;
    if (!isRecord(room) || count <= MAX_FACES_PER_ROOM) return [];
    return [
      createIssue({
        code: "limit.exceeded",
        entity: "room",
        entityId: typeof room.id === "string" ? room.id : null,
        field: formatPath(["rooms", index, "walls"]),
        details: { count, maximum: MAX_FACES_PER_ROOM },
      }),
    ];
  });
}

const lengthOf = (value: unknown): number =>
  Array.isArray(value) ? value.length : 0;

export const isRecord = (
  value: unknown,
): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
