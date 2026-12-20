// @ts-check
import prettier from "eslint-config-prettier";
import { defineConfig } from "eslint/config";
import { createNodeResolver, importX } from "eslint-plugin-import-x";
import { baseRules } from "./base.js";

/**
 * Barreiras do pacote de móveis (SPEC-005: R-01, FR-006, SEC-008).
 * A lista é de permissão: só o próprio pacote, `@repo/geometry/limits` e `zod`. React, `three`, o editor, o
 * renderer, Node e qualquer outro pacote reprovam.
 */

const FILE = String.raw`[\w-]+\.ts`;

const OWN = String.raw`\./${FILE}`;

/** Só o subcaminho dos limites do Geometry Core. */
const GEOMETRY = String.raw`@repo/geometry/limits`;

/** Formas por tipo ficam em `src/shapes/`, a única pasta permitida. */
const SHAPES = String.raw`\./shapes/${FILE}`;
const PARENT = String.raw`\.\./${FILE}`;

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
  String.raw`@repo/furniture/[\w/-]+`,
];

export const furnitureConfig = defineConfig([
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
        "O pacote só tem a pasta `src/shapes`. Uma pasta nova precisa de regra própria.",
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
          message: "O pacote é determinístico (NFR-002).",
        },
        ...ENVIRONMENT.map((name) => ({
          name,
          message:
            "O pacote de móveis não usa navegador, Node nem console (R-01, SEC-008).",
        })),
      ],
      "no-restricted-properties": [
        "error",
        {
          object: "Math",
          property: "random",
          message: "O pacote é determinístico (NFR-002).",
        },
      ],
    },
  },
  {
    files: ["src/*.ts"],
    rules: onlyImports(
      [OWN, SHAPES, GEOMETRY, "zod"],
      "O pacote de móveis só importa módulos próprios, `@repo/geometry/limits` e `zod` (R-01).",
    ),
  },
  {
    files: ["src/shapes/*.ts"],
    rules: onlyImports(
      [OWN, PARENT, GEOMETRY, "zod"],
      "As formas só importam módulos do pacote, `@repo/geometry/limits` e `zod` (R-01).",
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

export default furnitureConfig;
