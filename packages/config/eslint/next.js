// @ts-check
import nextPlugin from "@next/eslint-plugin-next";
import prettier from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig } from "eslint/config";
import globals from "globals";

import { baseRules } from "./base.js";

/** Configuração para apps Next.js: base + Next (core-web-vitals) + React Hooks. */
export const nextConfig = defineConfig([
  {
    ignores: [
      ".next/**",
      "next-env.d.ts",
      "playwright-report/**",
      "test-results/**",
    ],
  },
  baseRules,
  nextPlugin.configs["core-web-vitals"],
  {
    // Fixtures do Playwright usam `use()`, que a regra de hooks confundiria com React.
    files: ["**/*.{ts,tsx}"],
    ignores: ["e2e/**"],
    extends: [reactHooks.configs.flat["recommended-latest"]],
  },
  {
    files: ["**/*.tsx"],
    languageOptions: { globals: { ...globals.browser } },
  },
  prettier,
]);

export default nextConfig;
