import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

/**
 * O exemplo do README é um teste de verdade (SPEC-006, T023): `readme-example.test.ts` o executa, e `check-types` e o lint o
 * conferem. Aqui só se garante que o texto publicado é o mesmo.
 */
it("o exemplo do README é o arquivo testado", () => {
  const read = (path: string) =>
    readFileSync(new URL(path, import.meta.url), "utf8");
  const blocks = [...read("../README.md").matchAll(/```ts\n([\s\S]*?)```/g)];

  expect(blocks.map(([, code]) => code)).toContain(
    read("./readme-example.test.ts"),
  );
});
