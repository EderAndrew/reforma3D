# Contract: `@repo/materials-budget`

Funções puras, sem `Date`, acaso, console, React, `three` ou navegador. Um teste fixa os símbolos exportados. Regras e campos em [data-model.md](../data-model.md).

## `/budget`

```ts
type MaterialType = "paint" | "floor" | "covering" | "baseboard" | "auxiliary";
type Material = Paint | Floor | Covering | Baseboard | Auxiliary; // união por `type`
interface Budget {
  readonly materials: readonly Material[];
  readonly walls: readonly WallApplication[];
  readonly rooms: readonly RoomApplication[];
  readonly links: readonly AuxiliaryLink[];
  readonly objectPrices: readonly ObjectPrice[];
}
const EMPTY_BUDGET: Budget;

/** O que existe na casa. Quem chama é o editor. */
interface BudgetRefs {
  readonly hasStretch: (stretch: StretchRef) => boolean;
  readonly roomIds: ReadonlySet<string>;
  readonly objectIds: ReadonlySet<string>;
}
function checkBudget(input: unknown, refs: BudgetRefs): BudgetResult;
function checkMaterial(input: unknown): MaterialResult;
function nextMaterialId(materials: readonly { readonly id: string }[]): string;
```

`checkBudget` confere, nesta ordem, e para na primeira falha: contagens, estrutura, faixas, repetições, tipos de cada aplicação e ligação, referências. Devolve as listas na ordem do modelo.

```ts
type BudgetProblem =
  | { kind: "malformed" }
  | { kind: "too-many"; part: BudgetPart }
  | { kind: "repeated"; part: BudgetPart; index: number }
  | { kind: "invalid"; part: BudgetPart; index: number }
  | { kind: "unknown-reference"; part: BudgetPart; index: number };
```

Nunca traz nome, observação nem preço (SEC-009).

## `/calculate`

```ts
interface BudgetInput {
  readonly project: Project;
  readonly analysis: Analysis;
  readonly budget: Budget;
  /** Com o ambiente do ponto de referência, já resolvido. `null` é fora dos ambientes. */
  readonly objects: readonly {
    readonly id: string;
    readonly type: FurnitureTypeId;
    readonly roomId: string | null;
  }[];
}
function calculateBudget(input: BudgetInput): BudgetReport;
```

| Parte do `BudgetReport` | Conteúdo                                                                                                                |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `state`                 | `empty`, `pending`, `priced`                                                                                            |
| `knownTotalCents`       | Soma do que tem custo. `null` quando nada tem custo conhecido (EC-40, EC-41)                                            |
| `materials`             | Por material: situação, o que falta, bases, consumo, necessário, embalagens, comprado, sobra, custo e divisão por lugar |
| `objects`               | Por objeto: grupo, lugar, preço, "a conferir" e "não vou comprar"                                                       |
| `categories`            | Tipos de material e os quatro grupos do P-15, com custo e pendências                                                    |
| `places`                | Ambientes, "Lado de fora" e "Fora dos ambientes", com custo e pendências                                                |
| `pending`               | Item, motivo e o que falta, em ordem fixa                                                                               |
| `withoutMaterial`       | Quantos trechos internos sem tinta nem revestimento, e quantos pisos sem piso                                           |
| `notBuyingCount`        | Objetos marcados "Não vou comprar"                                                                                      |

- **Base**: referência da superfície, medida, bruta e aberturas quando é parede, `isReviewed`, cotas divergentes com os dois valores, e o que ficou fora, como a ponta livre.
- **Sem textos prontos**: a tela escreve as frases.
- **Garantias**: categorias, lugares e total somam igual; ordem de entrada indiferente; entrada não alterada. Se a conferência das somas falhar, a função lança erro, e a tela mostra "indisponível" (EC-57).

## `/input`

```ts
type NumberResult =
  | { ok: true; value: number }
  | { ok: false; reason: "not-a-number" | "ambiguous" | "too-many-decimals" };
/** `unitsPerWhole`: 1000 para três casas de litro em mL. */
function parseDecimal(
  text: string,
  unitsPerWhole: 1 | 10 | 100 | 1000,
): NumberResult;
function parsePrice(text: string): NumberResult; // centavos
/** Preço por m² → preço da caixa (FR-076). Entradas inteiras, já conferidas. */
function boxPriceCents(
  pricePerM2Cents: number,
  coverageMm2: number,
):
  | { ok: true; value: number }
  | { ok: false; reason: "below-one-cent" | "above-limit" };
```

A faixa é conferida depois, por `checkMaterial`. Regras do preço em R-09.

## `/limits`

Justificativa, pior projeto e comportamento em [limits.md](limits.md). Precisão em [precision.md](precision.md).

`MAX_MATERIALS` 100 · `MAX_APPLICATIONS` 3.000 · `MAX_LINKS` 200 · `MAX_PACKAGES` 100.000 · `MAX_PRICE_CENTS` 99.999.999 · `MAX_NOTE_LENGTH` 200 · faixas por campo · `BASE_RESIDUE_MM2` 1 · `BASE_RESIDUE_MM` 0,001.

## `/fixtures`

Casos de [fixtures.md](fixtures.md), com os valores feitos à mão.
