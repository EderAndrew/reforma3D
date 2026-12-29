// @ts-check
import prettier from "eslint-config-prettier";
import { defineConfig } from "eslint/config";
import { createNodeResolver, importX } from "eslint-plugin-import-x";
import { baseRules } from "./base.js";

/**
 * Barreiras do pacote de edição (SPEC-004: FR-002, FR-003, SEC-008, research R-01, ADR-0009).
 * A lista é de permissão: só o próprio pacote, a interface pública do Geometry Core e `zod`. React, `three`, o
 * renderer, Node e qualquer outro pacote reprovam.
 */

const FILE = String.raw`[\w-]+\.ts`;

const OWN = String.raw`\./${FILE}`;

/** Só os subcaminhos públicos. A raiz do pacote não exporta nada. */
const GEOMETRY = String.raw`@repo/geometry/[\w/-]+`;

/** Catálogo, objeto, orientação e formas dos móveis (SPEC-005, R-01). */
const FURNITURE = String.raw`@repo/furniture/[\w/-]+`;

/**
 * O formato e os limites do orçamento (SPEC-007, ADR-0015). O cálculo (`/calculate`) continua fora: a casa só guarda o
 * que a pessoa informou.
 */
const BUDGET = String.raw`@repo/materials-budget/(?:budget|limits)`;

/**
 * @param {string[]} allowed expressões dos caminhos permitidos
 * @param {string} message
 * @returns {import("eslint").Linter.RulesRecord}
 */
function onlyImports(allowed, message) {
  return {
    "no-restricted-imports": [
      "error",
      { patterns: [{ regex: `^(?!(?:${allowed.join("|")})$)`, message }] },
    ],
  };
}

/** O tipo já não conhece o navegador nem o Node. O lint repete a barreira para quem ignorar o tipo. */
const ENVIRONMENT = [
  "window",
  "document",
  "navigator",
  "self",
  "globalThis",
  "fetch",
  "localStorage",
  "sessionStorage",
  "indexedDB",
  "process",
  "require",
  "console",
];

const TEST_FILES = ["src/**/*.test.ts", "tests/**/*.ts", "bench/**/*.ts"];
const TEST_IMPORTS = [
  String.raw`\.\.?/.+\.ts`,
  "vitest",
  "fast-check",
  GEOMETRY,
  FURNITURE,
  BUDGET,
  // Casas de teste com materiais, só nos testes.
  "@repo/materials-budget/fixtures",
  String.raw`@repo/editor/[\w/-]+`,
];

export const editorConfig = defineConfig([
  { ignores: ["tests/samples/**"] },
  baseRules,
  {
    files: ["**/*.ts"],
    plugins: { "import-x": importX },
    settings: {
      "import-x/extensions": [".ts"],
      "import-x/resolver-next": [createNodeResolver({ extensions: [".ts"] })],
    },
    rules: { "import-x/no-cycle": "error" },
  },
  {
    files: ["src/**/*.ts"],
    rules: {
      ...onlyImports(
        ["zod"],
        "O pacote não tem pastas em `src`. Uma pasta nova precisa de regra própria.",
      ),
      "no-restricted-syntax": [
        "error",
        {
          selector: "ImportExpression",
          message: "Import dinâmico contorna as barreiras do pacote.",
        },
      ],
      "no-restricted-globals": [
        "error",
        {
          name: "Date",
          message: "A edição é determinística (NFR-002).",
        },
        ...ENVIRONMENT.map((name) => ({
          name,
          message:
            "O pacote de edição não usa navegador, Node nem console (FR-003, SEC-008).",
        })),
      ],
      "no-restricted-properties": [
        "error",
        {
          object: "Math",
          property: "random",
          message: "A edição é determinística (NFR-002).",
        },
      ],
    },
  },
  {
    files: ["src/*.ts"],
    rules: onlyImports(
      [OWN, GEOMETRY, FURNITURE, BUDGET, "zod"],
      "O pacote de edição só importa módulos próprios, `@repo/geometry/*`, `@repo/furniture/*`, `@repo/materials-budget/{budget,limits}` e `zod` (ADR-0009, ADR-0015).",
    ),
  },
  {
    files: TEST_FILES,
    rules: onlyImports(
      TEST_IMPORTS,
      "Os testes usam só os pacotes, Vitest e fast-check.",
    ),
  },
  {
    // Precisa executar o próprio lint e o compilador.
    files: ["tests/boundaries.test.ts"],
    rules: onlyImports(
      [...TEST_IMPORTS, "eslint", "typescript", "node:.+"],
      "Só as ferramentas usadas para testar as barreiras.",
    ),
  },
  {
    // Precisa ler o README para comparar o exemplo.
    files: ["tests/readme.test.ts"],
    rules: onlyImports([...TEST_IMPORTS, "node:fs"], "Só a leitura do README."),
  },
  prettier,
]);

export default editorConfig;
