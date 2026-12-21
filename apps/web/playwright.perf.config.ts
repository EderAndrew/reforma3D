import { defineConfig } from "@playwright/test";

// A medição da V-01 (SPEC-005, T072): no Chrome do computador, com a placa de vídeo real, contra o build de produção.
// Fora do `playwright.config.ts`: não roda na CI nem na suíte comum, porque os números só valem na máquina de referência.
export default defineConfig({
  testDir: "./perf",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3000" },
  projects: [{ name: "chrome" }],
  webServer: {
    command: "pnpm build && pnpm start",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
