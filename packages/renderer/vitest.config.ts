import { defineConfig } from "vitest/config";

// Sem navegador nem GPU (SPEC-003, FR-005 e FR-172).
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    // Testes de propriedades e de limites levam de 3 a 5 s na CI, e o padrão é 5 s. O desempenho é medido no `bench`.
    testTimeout: 30_000,
  },
});
