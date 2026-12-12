import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import ts from "typescript";
import { beforeAll, describe, expect, it } from "vitest";

/**
 * As barreiras do pacote reprovam o que é proibido (SC-001, SEC-005, SEC-007).
 * As amostras usam a mesma configuração de lint e de tipos do código real.
 */
const packageDir = fileURLToPath(new URL("../", import.meta.url));
const samplesDir = fileURLToPath(new URL("./samples/", import.meta.url));

const rulesByFile = new Map<string, string[]>();

beforeAll(async () => {
  const eslint = new ESLint({
    cwd: samplesDir,
    overrideConfigFile: `${packageDir}eslint.config.js`,
  });
  for (const { filePath, messages } of await eslint.lintFiles(["src"])) {
    rulesByFile.set(
      filePath.slice(`${samplesDir}src/`.length),
      messages.map(({ ruleId, message }) => ruleId ?? message),
    );
  }
}, 60_000);

describe("lint", () => {
  it.each([
    ["math/uses-react.ts", "no-restricted-imports"],
    ["math/uses-three.ts", "no-restricted-imports"],
    ["math/uses-node-fs.ts", "no-restricted-imports"],
    ["math/uses-zod.ts", "no-restricted-imports"],
    ["math/inverted-layer.ts", "no-restricted-imports"],
    ["math/leaves-package.ts", "no-restricted-imports"],
    ["unknown-layer/any.ts", "no-restricted-imports"],
    ["math/dynamic-import.ts", "no-restricted-syntax"],
    ["math/cycle-a.ts", "import-x/no-cycle"],
    ["math/cycle-b.ts", "import-x/no-cycle"],
    ["math/uses-random.ts", "no-restricted-properties"],
    ["math/uses-date.ts", "no-restricted-globals"],
    ["math/uses-eval.ts", "no-eval"],
  ])("reprova %s com %s", (file, rule) => {
    expect(rulesByFile.get(file)).toContain(rule);
  });

  it.each([
    "base.ts",
    "math/valid.ts",
    "math/acyclic.ts",
    "geometry/target.ts",
    "project/uses-zod.ts",
  ])("aceita %s", (file) => {
    expect(rulesByFile.get(file)).toEqual([]);
  });
});

describe("tipos", () => {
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
      [`${samplesDir}src/math/uses-environment.ts`],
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
