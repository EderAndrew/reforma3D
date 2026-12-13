import { defineConfig } from "vitest/config";

// Sem navegador nem GPU (SPEC-003, FR-005 e FR-172).
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
  },
});
