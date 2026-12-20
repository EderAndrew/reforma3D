import { CATALOG } from "@repo/furniture/catalog";
import { describe, expect, it } from "vitest";

import { normalizedForSearch, searchCatalog } from "./catalog-search";

const namesIn = (query: string) =>
  searchCatalog(query).flatMap(({ types }) => types.map(({ name }) => name));

describe("busca do catálogo", () => {
  it("sem texto traz os 20 tipos em cinco grupos, na ordem da tabela", () => {
    const groups = searchCatalog("");
    expect(groups.map(({ title }) => title)).toEqual([
      "Sala",
      "Quarto",
      "Cozinha",
      "Banheiro e lavanderia",
      "Decoração",
    ]);
    expect(groups.flatMap(({ types }) => types)).toHaveLength(CATALOG.length);
  });

  it("ignora maiúsculas, acentos e espaços nas pontas", () => {
    expect(namesIn("  GELADEIRA ")).toEqual(["Geladeira"]);
    expect(namesIn("sofa")).toEqual(["Sofá"]);
    expect(namesIn("SOFÁ")).toEqual(["Sofá"]);
    expect(namesIn("poltrona")).toEqual(["Poltrona"]);
  });

  it("acha por parte do nome e só mostra os grupos com resultado", () => {
    const groups = searchCatalog("mesa");
    expect(groups.length).toBeGreaterThan(0);
    for (const { types } of groups)
      for (const { name } of types)
        expect(normalizedForSearch(name)).toContain("mesa");
  });

  it("sem resultado devolve nenhum grupo", () => {
    expect(searchCatalog("xyzzy")).toEqual([]);
  });

  it("só espaços é texto vazio", () => {
    expect(namesIn("   ")).toHaveLength(CATALOG.length);
  });
});
