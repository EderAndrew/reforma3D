import {
  CATALOG,
  CATEGORIES,
  type Category,
  type FurnitureType,
} from "@repo/furniture/catalog";

/**
 * A busca do catálogo (SPEC-005, FR-013, EC-02): sem diferenciar maiúsculas, acentos e espaços nas pontas. `NFD`
 * separa a letra do acento, e o acento solto sai.
 */
export const normalizedForSearch = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .trim()
    .toLocaleLowerCase("pt-BR");

export interface CatalogGroup {
  readonly category: Category;
  readonly title: string;
  readonly types: readonly FurnitureType[];
}

/** A ordem dos grupos da tabela do catálogo. */
const ORDER: readonly Category[] = [
  "living",
  "bedroom",
  "kitchen",
  "bath-laundry",
  "decoration",
];

/** Os tipos cujo nome contém o texto, agrupados por categoria. Texto vazio traz o catálogo inteiro; grupo vazio some. */
export function searchCatalog(
  query: string,
  catalog: readonly FurnitureType[] = CATALOG,
): readonly CatalogGroup[] {
  const wanted = normalizedForSearch(query);
  return ORDER.flatMap((category) => {
    const types = catalog.filter(
      (type) =>
        type.category === category &&
        normalizedForSearch(type.name).includes(wanted),
    );
    return types.length > 0
      ? [{ category, title: CATEGORIES[category], types }]
      : [];
  });
}
