import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import ts from "typescript";
import { beforeAll, describe, expect, it } from "vitest";

/**
 * As barreiras do pacote de edição reprovam o que é proibido, e nem o Geometry Core nem o renderer podem importá-lo
 * (SPEC-004: FR-003, V4). As amostras usam a mesma configuração de lint e de tipos do código real.
 */
const packageDir = fileURLToPath(new URL("../", import.meta.url));
const samplesDir = fileURLToPath(new URL("./samples/", import.meta.url));
const siblingDir = (name: string): string =>
  fileURLToPath(new URL(`../../${name}/`, import.meta.url));

async function lintRules(
  configDir: string,
  cwd: string,
): Promise<Map<string, string[]>> {
  const eslint = new ESLint({
    cwd,
    overrideConfigFile: `${configDir}eslint.config.js`,
  });
  const rulesByFile = new Map<string, string[]>();
  for (const { filePath, messages } of await eslint.lintFiles(["src"])) {
    rulesByFile.set(
      relative(join(cwd, "src"), filePath),
      messages.map(({ ruleId, message }) => ruleId ?? message),
    );
  }
  return rulesByFile;
}

describe("lint do pacote de edição", () => {
  let rulesByFile = new Map<string, string[]>();

  beforeAll(async () => {
    rulesByFile = await lintRules(packageDir, samplesDir);
  }, 60_000);

  it.each([
    ["uses-react.ts", "no-restricted-imports"],
    ["uses-three.ts", "no-restricted-imports"],
    ["uses-renderer.ts", "no-restricted-imports"],
    ["uses-zustand.ts", "no-restricted-imports"],
    ["uses-materials-calculate.ts", "no-restricted-imports"],
    ["uses-node-fs.ts", "no-restricted-imports"],
    ["geometry-internal.ts", "no-restricted-imports"],
    ["leaves-package.ts", "no-restricted-imports"],
    ["unknown-folder/any.ts", "no-restricted-imports"],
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

  it.each(["base.ts", "valid.ts", "uses-materials-budget.ts"])(
    "aceita %s",
    (file) => {
      expect(rulesByFile.get(file)).toEqual([]);
    },
  );
});

describe("tipos do pacote de edição", () => {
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

describe("Geometry Core e renderer", () => {
  it.each([
    ["geometry", "math/uses-editor.ts"],
    ["renderer", "uses-editor.ts"],
  ])(
    "o lint de %s reprova importar o pacote de edição",
    async (name, file) => {
      const rulesByFile = await lintRules(
        siblingDir(name),
        `${samplesDir}${name}/`,
      );
      expect(rulesByFile.get(file)).toContain("no-restricted-imports");
    },
    60_000,
  );

  it.each(["geometry", "renderer"])(
    "%s não depende do pacote de edição nem o cita no código",
    (name) => {
      const directory = siblingDir(name);
      const manifest = readFileSync(`${directory}package.json`, "utf8");
      const citing = ["src", "tests", "bench"]
        .flatMap((folder) =>
          readdirSync(`${directory}${folder}`, {
            recursive: true,
            withFileTypes: true,
          }),
        )
        .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
        .map((entry) => join(entry.parentPath, entry.name))
        .filter((path) => readFileSync(path, "utf8").includes("@repo/editor"));

      expect(manifest).not.toContain("@repo/editor");
      expect(citing).toEqual([]);
    },
  );
});
