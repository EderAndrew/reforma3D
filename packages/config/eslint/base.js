// @ts-check
import comments from "@eslint-community/eslint-plugin-eslint-comments/configs";
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import turbo from "eslint-plugin-turbo";
import { defineConfig } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

/**
 * Regras comuns a todo o monorepo (research R-06, FR-090–FR-094, SEC-011).
 * Lint com informação de tipos para TypeScript. Arquivos JS ficam sem regras type-aware.
 */
export const baseRules = defineConfig([
  {
    ignores: [
      "**/node_modules/**",
      "**/.turbo/**",
      "**/coverage/**",
      "**/dist/**",
    ],
  },
  {
    linterOptions: { reportUnusedDisableDirectives: "error" },
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true },
      globals: { ...globals.node },
    },
  },
  comments.recommended,
  turbo.configs["flat/recommended"],
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": "error",
      "no-unreachable": "error",
      "no-eval": "error",
      "no-new-func": "error",
      "no-script-url": "error",
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message:
            "SEC-011: injeção de HTML não é permitida. Renderize conteúdo como texto ou componentes.",
        },
      ],
      "@eslint-community/eslint-comments/require-description": "error",
      "@eslint-community/eslint-comments/no-unlimited-disable": "error",
      "turbo/no-undeclared-env-vars": "error",
    },
  },
  {
    files: ["**/*.{js,mjs,cjs}"],
    extends: [tseslint.configs.disableTypeChecked],
  },
]);

/** Configuração base completa. O `eslint-config-prettier` vem por último. */
export const baseConfig = defineConfig([baseRules, prettier]);

export default baseConfig;
