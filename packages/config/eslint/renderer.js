// @ts-check
import prettier from "eslint-config-prettier";
import { defineConfig } from "eslint/config";
import { createNodeResolver, importX } from "eslint-plugin-import-x";
import { baseRules } from "./base.js";

/**
 * Barreiras do renderer (SPEC-003: FR-001, FR-005, SEC-005, SEC-008, research R-01, ADR-0007).
 * A lista é de permissão: só o próprio pacote, a interface pública do Geometry Core e `three`. React,
 * R3F, Drei, Node e qualquer outro pacote reprovam.
 */

const FILE = String.raw`[\w-]+\.ts`;

/** Módulos próprios de cada pasta de `src`. Uma pasta nova precisa entrar aqui. */
const FOLDERS = {
  "src/*.ts": [String.raw`\./${FILE}`, String.raw`\./mesh/${FILE}`],
  "src/mesh/*.ts": [String.raw`\./${FILE}`, String.raw`\.\./${FILE}`],
};

/** Só os subcaminhos públicos. A raiz do pacote não exporta nada. */
const GEOMETRY = String.raw`@repo/geometry/[\w/-]+`;

/** Formas e orientação dos móveis, para a malha dos objetos (SPEC-005, R-08). */
const FURNITURE = String.raw`@repo/furniture/[\w/-]+`;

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
  "three",
  GEOMETRY,
  FURNITURE,
  String.raw`@repo/renderer/[\w/-]+`,
];

export const rendererConfig = defineConfig([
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
        [GEOMETRY, "three"],
        "Pasta sem módulos próprios. Uma pasta nova precisa entrar em FOLDERS.",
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
          message: "A geração é determinística (NFR-002).",
        },
        ...ENVIRONMENT.map((name) => ({
          name,
          message:
            "O renderer não usa navegador, Node nem console (FR-005, SEC-008).",
        })),
      ],
      "no-restricted-properties": [
        "error",
        {
          object: "Math",
          property: "random",
          message: "A geração é determinística (NFR-002).",
        },
      ],
    },
  },
  ...Object.entries(FOLDERS).map(([files, own]) => ({
    files: [files],
    rules: onlyImports(
      [...own, GEOMETRY, FURNITURE, "three"],
      "O renderer só importa módulos próprios, `@repo/geometry/*`, `@repo/furniture/*` e `three` (ADR-0007).",
    ),
  })),
  {
    files: TEST_FILES,
    rules: onlyImports(
      TEST_IMPORTS,
      "Os testes usam só os pacotes, `three`, Vitest e fast-check.",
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

export default rendererConfig;
