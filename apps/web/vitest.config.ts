import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Testes unitários sem navegador nem GPU (FR-100, research R-07).
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["**/*.test.ts"],
    exclude: ["e2e/**", "node_modules/**", ".next/**"],
  },
});
