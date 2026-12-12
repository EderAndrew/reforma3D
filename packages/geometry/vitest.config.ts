import { defineConfig } from "vitest/config";

// Sem navegador nem GPU (FR-140).
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
  },
});
