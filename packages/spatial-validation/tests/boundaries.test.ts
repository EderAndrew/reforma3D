import { fileURLToPath } from "node:url";
import { join, relative } from "node:path";
import { ESLint } from "eslint";
import ts from "typescript";
import { beforeAll, describe, expect, it } from "vitest";

/**
 * As barreiras do pacote de validação espacial reprovam o que é proibido (SPEC-006: R-01, FR-005). As amostras usam a mesma
 * configuração de lint e de tipos do código real.
 */
const packageDir = fileURLToPath(new URL("../", import.meta.url));
const samplesDir = fileURLToPath(new URL("./samples/", import.meta.url));

async function lintRules(): Promise<Map<string, string[]>> {
  const eslint = new ESLint({
    cwd: samplesDir,
    overrideConfigFile: `${packageDir}eslint.config.js`,
  });
  const rulesByFile = new Map<string, string[]>();
  for (const { filePath, messages } of await eslint.lintFiles(["src"])) {
    rulesByFile.set(
      relative(join(samplesDir, "src"), filePath),
      messages.map(({ ruleId, message }) => ruleId ?? message),
    );
  }
  return rulesByFile;
}

describe("lint do pacote de validação espacial", () => {
  let rulesByFile = new Map<string, string[]>();

  beforeAll(async () => {
    rulesByFile = await lintRules();
  }, 60_000);

  it.each([
    ["uses-react.ts", "no-restricted-imports"],
    ["uses-three.ts", "no-restricted-imports"],
    ["uses-editor.ts", "no-restricted-imports"],
    ["uses-renderer.ts", "no-restricted-imports"],
    ["uses-zustand.ts", "no-restricted-imports"],
    ["uses-node-fs.ts", "no-restricted-imports"],
    ["uses-furniture-fixtures.ts", "no-restricted-imports"],
    ["uses-geometry-fixtures.ts", "no-restricted-imports"],
    ["furniture-limits.ts", "no-restricted-imports"],
    ["leaves-package.ts", "no-restricted-imports"],
    ["unknown-folder/any.ts", "no-restricted-imports"],
    ["checks/uses-react.ts", "no-restricted-imports"],
    ["dynamic-import.ts", "no-restricted-syntax"],
    ["cycle-a.ts", "import-x/no-cycle"],
    ["cycle-b.ts", "import-x/no-cycle"],
    ["uses-random.ts", "no-restricted-properties"],
    ["uses-date.ts", "no-restricted-globals"],
    ["uses-window.ts", "no-restricted-globals"],
    ["uses-console.ts", "no-restricted-globals"],
    ["uses-eval.ts", "no-eval"],
  ])("reprova %s com %s", (file, rule) => {
    expect(rulesByFile.get(file)).toContain(rule);
  });

  it.each([
    "base.ts",
    "valid.ts",
    "fixtures.ts",
    "planar/inner.ts",
    "checks/valid-parent.ts",
  ])("aceita %s", (file) => {
    expect(rulesByFile.get(file)).toEqual([]);
  });
});

describe("tipos do pacote de validação espacial", () => {
  it("não conhece APIs do navegador nem do Node", () => {
    const configPath = `${samplesDir}src/tsconfig.json`;
    const { options } = ts.parseJsonConfigFileContent(
      ts.readConfigFile(configPath, (path) => ts.sys.readFile(path)).config,
      ts.sys,
      `${samplesDir}src`,
      undefined,
      configPath,
    );
    const program = ts.createProgram(
      [`${samplesDir}src/uses-environment.ts`],
      options,
    );
    const messages = ts
      .getPreEmitDiagnostics(program)
      .map(({ messageText }) =>
        ts.flattenDiagnosticMessageText(messageText, "\n"),
      );

    for (const name of ["console", "window", "document", "process", "fetch"]) {
      expect(messages).toContainEqual(
        expect.stringContaining(`Cannot find name '${name}'`),
      );
    }
  });
});
