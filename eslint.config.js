import { baseConfig } from "@repo/config/eslint/base";
import { defineConfig } from "eslint/config";

// Na raiz, o lint cobre apenas os scripts (`pnpm lint:root`). Os workspaces têm config própria.
export default defineConfig([
  { ignores: ["apps/**", "packages/**"] },
  baseConfig,
]);
