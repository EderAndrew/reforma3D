import { defineConfig } from "vitest/config";

// Sem navegador nem cena (SPEC-004, FR-003).
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
  },
});
