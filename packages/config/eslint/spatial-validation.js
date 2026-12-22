// @ts-check
import prettier from "eslint-config-prettier";
import { defineConfig } from "eslint/config";
import { createNodeResolver, importX } from "eslint-plugin-import-x";
import { baseRules } from "./base.js";

/**
 * Barreiras do pacote de validação espacial (SPEC-006: R-01, FR-005, SEC-008).
 * A lista é de permissão: o próprio pacote, `@repo/geometry` e quatro subcaminhos de `@repo/furniture`. React,
 * `three`, o editor, o renderer, Node e qualquer outro pacote reprovam. As fixtures dos outros pacotes só entram em
 * `src/fixtures.ts`, nos testes e no benchmark.
 */

const FILE = String.raw`[\w-]+\.ts`;

/** As três pastas de `src/`. Uma pasta nova precisa de regra própria. */
const FOLDERS = "(?:planar|solids|checks)";

const GEOMETRY = String.raw`@repo/geometry/(?!fixtures/)[\w-]+`;
const FURNITURE = "@repo/furniture/(?:frame|shapes|object|catalog)";
const FIXTURES = String.raw`@repo/(?:furniture/fixtures|geometry/fixtures/[\w-]+)`;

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
  "performance",
];

const TEST_FILES = ["src/**/*.test.ts", "tests/**/*.ts", "bench/**/*.ts"];
const TEST_IMPORTS = [
  String.raw`\.\.?/.+\.ts`,
  "vitest",
  "fast-check",
  String.raw`@repo/geometry/[\w/-]+`,
  String.raw`@repo/furniture/[\w-]+`,
  String.raw`@repo/spatial-validation/[\w-]+`,
];

const ROOT = [
  String.raw`\./${FILE}`,
  String.raw`\./${FOLDERS}/${FILE}`,
  GEOMETRY,
  FURNITURE,
];

export const spatialValidationConfig = defineConfig([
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
        ["@repo/geometry/limits"],
        "O pacote só tem as pastas `planar`, `solids` e `checks`. Uma pasta nova precisa de regra própria.",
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
            "A validação espacial não usa navegador, Node nem console (FR-005, SEC-008).",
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
      ROOT,
      "Só módulos próprios, `@repo/geometry` e `frame`, `shapes`, `object` e `catalog` de `@repo/furniture` (R-01).",
    ),
  },
  {
    files: ["src/fixtures.ts"],
    rules: onlyImports(
      [...ROOT, FIXTURES],
      "Além do que o pacote já usa, só as fixtures públicas dos domínios.",
    ),
  },
  {
    files: ["src/planar/*.ts", "src/solids/*.ts", "src/checks/*.ts"],
    rules: onlyImports(
      [
        String.raw`\./${FILE}`,
        String.raw`\.\./${FILE}`,
        String.raw`\.\./${FOLDERS}/${FILE}`,
        GEOMETRY,
        FURNITURE,
      ],
      "Só módulos próprios, `@repo/geometry` e `frame`, `shapes`, `object` e `catalog` de `@repo/furniture` (R-01).",
    ),
  },
  {
    files: TEST_FILES,
    rules: {
      ...onlyImports(
        TEST_IMPORTS,
        "Os testes usam só os pacotes, Vitest e fast-check.",
      ),
      "no-restricted-globals": "off",
    },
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
    // Compara a lista do contrato com os subcaminhos publicados.
    files: ["tests/public-contract.test.ts"],
    rules: onlyImports(
      [...TEST_IMPORTS, String.raw`\.\./package\.json`],
      "Só o pacote, pelo nome, e o manifesto dele.",
    ),
  },
  {
    // Precisa ler o README para comparar o exemplo.
    files: ["tests/readme.test.ts"],
    rules: onlyImports([...TEST_IMPORTS, "node:fs"], "Só a leitura do README."),
  },
  prettier,
]);

export default spatialValidationConfig;
