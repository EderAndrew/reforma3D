// @ts-check
import prettier from "eslint-config-prettier";
import { defineConfig } from "eslint/config";
import { createNodeResolver, importX } from "eslint-plugin-import-x";
import { baseRules } from "./base.js";

/**
 * Barreiras do Geometry Core (SPEC-002: FR-001, FR-120, D-11, research R-11).
 * A lista é de permissão: tudo o que não está nela reprova, inclusive uma pasta nova em `src`.
 */

/** Da base para o topo. Uma camada só importa as que vêm antes dela. */
const LAYERS = [
  "math",
  "project",
  "geometry",
  "measurement",
  "serialization",
  "fixtures",
];

/** Únicas camadas que usam Zod: a fronteira de dados. */
const ZOD_LAYERS = new Set(["project", "serialization"]);

const FILE = String.raw`[\w-]+\.ts`;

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

/** @param {string} layer */
function layerRules(layer) {
  const lower = LAYERS.slice(0, LAYERS.indexOf(layer));
  const allowed = [String.raw`\./${FILE}`, String.raw`\.\./${FILE}`];
  if (lower.length > 0)
    allowed.push(String.raw`\.\./(?:${lower.join("|")})/${FILE}`);
  if (ZOD_LAYERS.has(layer)) allowed.push("zod");
  return {
    files: [`src/${layer}/*.ts`],
    rules: onlyImports(
      allowed,
      `A camada "${layer}" só importa a si mesma, a base e: ${lower.join(", ") || "nenhuma outra"}.`,
    ),
  };
}

const TEST_FILES = ["src/**/*.test.ts", "tests/**/*.ts", "bench/**/*.ts"];
const RELATIVE = String.raw`\.\.?/.+\.ts`;
const TEST_IMPORTS = [
  RELATIVE,
  "vitest",
  "fast-check",
  String.raw`@repo/geometry/[\w/-]+`,
];

export const geometryConfig = defineConfig([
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
        [String.raw`\./${FILE}`],
        "Só são permitidos módulos da base. Uma pasta nova precisa entrar em LAYERS.",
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
        ...["Date", "globalThis"].map((name) => ({
          name,
          message: "O domínio é determinístico e não usa o ambiente (FR-120).",
        })),
      ],
      "no-restricted-properties": [
        "error",
        {
          object: "Math",
          property: "random",
          message: "O domínio é determinístico (FR-120).",
        },
      ],
    },
  },
  ...LAYERS.map(layerRules),
  {
    files: TEST_FILES,
    rules: onlyImports(
      TEST_IMPORTS,
      "Os testes usam só o pacote, Vitest e fast-check.",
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
  prettier,
]);

export default geometryConfig;
