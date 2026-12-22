import { defineConfig } from "vitest/config";

// Sem navegador nem cena (SPEC-006, FR-005, R-01).
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
  },
});
