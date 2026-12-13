import { expect, it, vi } from "vitest";
import { parseProjectDocument } from "./schema.ts";

/**
 * A CSP proíbe gerar código, e o Zod tenta fazê-lo por padrão (SEC-005, R-11). Este arquivo é separado
 * porque o Zod decide uma só vez por processo: a espia precisa existir antes do primeiro import.
 */
const calls = vi.hoisted(() => {
  const count = { value: 0 };
  vi.stubGlobal(
    "Function",
    new Proxy(Function, {
      construct(target, args: string[]) {
        count.value += 1;
        return Reflect.construct(target, args);
      },
      apply(target, self, args: string[]) {
        count.value += 1;
        return Reflect.apply(target, self, args) as unknown;
      },
    }),
  );
  return count;
});

it("o schema não gera código dinamicamente", () => {
  const input = {
    schemaVersion: 1,
    kind: "project",
    id: "p",
    name: "p",
    unit: "mm",
    walls: [],
    rooms: [],
    openings: [],
    virtualBoundaries: [],
    dimensions: [],
  };
  expect(parseProjectDocument(input).ok).toBe(true);
  expect(parseProjectDocument({ ...input, extra: 1 }).ok).toBe(false);
  expect(calls.value).toBe(0);
});
