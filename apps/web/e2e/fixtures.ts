import { test as base, expect } from "@playwright/test";

/** Problemas observados durante um teste. Ao final, todas as listas precisam estar vazias. */
export interface PageProblems {
  consoleErrors: string[];
  pageErrors: string[];
  crossOriginRequests: string[];
  cspViolations: string[];
  /**
   * Espera o detalhe das mensagens do console. O Firefox entrega `console.error(erro)` só como "Error": o nome e a
   * mensagem do erro são lidos depois, do próprio objeto. Chame antes de filtrar `consoleErrors`.
   */
  settled: () => Promise<void>;
}

const IGNORED_PROTOCOLS = new Set(["data:", "blob:", "about:"]);

/**
 * No WebKit, toda captura de tela do Playwright insere um `<style>` na página, e a CSP o recusa: uma violação e uma
 * mensagem no console que não são do aplicativo. `imageOfScene` marca a página enquanto captura, e só as violações
 * desse intervalo, com o mesmo número de mensagens, ficam de fora. Qualquer outra continua reprovando o teste.
 */
export const CAPTURE_FLAG = "__capturingScene";
const CAPTURE_PREFIX = "captura: ";
const REFUSED_STYLE = "Refused to apply a stylesheet because";

/**
 * Fixture automática usada por todos os specs E2E (SC-008, SC-012, SC-013).
 * Coleta `console.error`, `pageerror`, requisições a outra origem e violações de CSP.
 */
export const test = base.extend<{ problems: PageProblems }>({
  problems: [
    async ({ page, baseURL }, use) => {
      const pending = new Set<Promise<void>>();
      const problems: PageProblems = {
        consoleErrors: [],
        pageErrors: [],
        crossOriginRequests: [],
        cspViolations: [],
        settled: async () => {
          await Promise.all(pending);
        },
      };
      const appOrigin = new URL(baseURL ?? "http://localhost:3000").origin;

      // A ponte do Playwright não passa pela CSP da página, então continua valendo entre navegações.
      await page.exposeFunction("__reportCspViolation", (violation: string) => {
        problems.cspViolations.push(violation);
      });
      await page.addInitScript(() => {
        document.addEventListener("securitypolicyviolation", (event) => {
          const page = window as unknown as {
            __reportCspViolation?: (v: string) => void;
            __capturingScene?: boolean;
          };
          const prefix = page.__capturingScene === true ? "captura: " : "";
          page.__reportCspViolation?.(
            `${prefix}${event.violatedDirective} ${event.blockedURI}`,
          );
        });
      });

      page.on("console", (message) => {
        if (message.type() !== "error") return;
        const text = message.text();
        const list = problems.consoleErrors;
        const index = list.push(text) - 1;
        const detail = Promise.all(
          message
            .args()
            .map((arg) =>
              arg
                .evaluate((value) =>
                  value instanceof Error
                    ? `${value.name}: ${value.message}`
                    : "",
                )
                .catch(() => ""),
            ),
        ).then((errors) => {
          const missing = errors.filter(
            (error) => error !== "" && !text.includes(error),
          );
          if (missing.length > 0 && list[index] === text)
            list[index] = `${text} (${missing.join("; ")})`;
          pending.delete(detail);
        });
        pending.add(detail);
      });
      page.on("pageerror", (error) => {
        problems.pageErrors.push(error.message);
      });
      page.on("request", (request) => {
        const url = new URL(request.url());
        if (IGNORED_PROTOCOLS.has(url.protocol)) return;
        if (url.origin !== appOrigin)
          problems.crossOriginRequests.push(request.url());
      });

      await use(problems);
      await problems.settled();

      const fromCapture = problems.cspViolations.filter((violation) =>
        violation.startsWith(CAPTURE_PREFIX),
      ).length;
      problems.cspViolations = problems.cspViolations.filter(
        (violation) => !violation.startsWith(CAPTURE_PREFIX),
      );
      let toSkip = fromCapture;
      problems.consoleErrors = problems.consoleErrors.filter((message) => {
        if (toSkip === 0 || !message.startsWith(REFUSED_STYLE)) return true;
        toSkip -= 1;
        return false;
      });

      expect.soft(problems.consoleErrors, "console.error").toEqual([]);
      expect.soft(problems.pageErrors, "pageerror").toEqual([]);
      expect
        .soft(problems.crossOriginRequests, "requisições a outra origem")
        .toEqual([]);
      expect.soft(problems.cspViolations, "violações de CSP").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
