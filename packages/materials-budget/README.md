# @repo/materials-budget

Materiais e orçamento de uma casa (SPEC-007), por funções puras: quantas embalagens comprar e quanto custam. Nunca mão de obra. Só importa `@repo/geometry`, `@repo/furniture/catalog`, `zod` e ele mesmo, sem React, navegador, `Date`, `Math.random` ou `console`.

Contrato: [materials-budget-api.md](../../specs/007-materials-budget-engine/contracts/materials-budget-api.md). Dinheiro e quantidades: [ADR-0014](../../docs/adr/0014-dinheiro-e-quantidades-exatas.md).

## Subcaminhos

| Subcaminho    | O que dá                                                                                  |
| ------------- | ----------------------------------------------------------------------------------------- |
| `./budget`    | O formato do orçamento, `EMPTY_BUDGET`, `checkBudget`, `checkMaterial` e `nextMaterialId` |
| `./calculate` | `calculateBudget`: por material, por categoria, por lugar, pendências e situação          |
| `./input`     | `parseDecimal` e `parsePrice`: texto digitado → inteiro na menor unidade                  |
| `./limits`    | Contagens máximas, faixas dos campos e resíduos                                           |
| `./fixtures`  | Casas e casos calculados à mão, para os testes                                            |

## Exemplo

Este é o arquivo [`tests/readme-example.test.ts`](tests/readme-example.test.ts), que roda com os testes.

```ts
import { analyzeProject } from "@repo/geometry/analysis";
import {
  EMPTY_BUDGET,
  checkMaterial,
  nextMaterialId,
} from "@repo/materials-budget/budget";
import { calculateBudget } from "@repo/materials-budget/calculate";
import {
  HOUSES,
  KITCHEN_STRETCHES,
  LIVING_STRETCHES,
} from "@repo/materials-budget/fixtures";
import { parsePrice } from "@repo/materials-budget/input";
import { expect, it } from "vitest";

it("uma tinta na sala e na cozinha da Casa F", () => {
  // O preço digitado vira centavos inteiros.
  const price = parsePrice("R$ 95,00");
  if (!price.ok) throw new Error(price.reason);

  const checked = checkMaterial({
    id: nextMaterialId([]),
    type: "paint",
    name: "Tinta branca",
    yieldMm2: 10_000_000, // 10 m² por litro
    yieldPer: "liter",
    yieldBasis: "coat",
    coats: 2,
    contentMl: 3_600,
    marginPerMille: 100, // 10%
    priceCents: price.value,
  });
  if (!checked.ok) throw new Error(checked.problem.kind);
  const { material } = checked;

  const project = HOUSES.houseF;
  const report = calculateBudget({
    project,
    analysis: analyzeProject(project),
    budget: {
      ...EMPTY_BUDGET,
      materials: [material],
      walls: [...LIVING_STRETCHES, ...KITCHEN_STRETCHES].map((stretch) => ({
        ...stretch,
        materialId: material.id,
      })),
    },
    objects: [],
  });

  // Uma só compra para os dois ambientes, dividida na proporção das áreas.
  expect(report.materials[0]?.quantity?.packages).toBe(4);
  expect(report.knownTotalCents).toBe(38_000);
  expect(report.places.map((place) => [place.roomId, place.costCents])).toEqual(
    [
      ["kitchen", 15_427],
      ["living", 22_573],
    ],
  );
  expect(report.state).toBe("priced");
});
```

## Regras que quem usa precisa saber

- **Derivado**: o resultado sai da casa atual. Nada é gravado e a entrada não muda.
- **Unidades**: mm, mm², mL, gramas, centavos e margem em milésimos (100 é 10%). Os inteiros são exatos; os litros de `Quantity` são valores de exibição, e quem arredonda é a tela.
- **Desconhecido nunca é zero**: sem preço, sem parâmetro ou sem medida, o custo é `null` e há uma pendência. `knownTotalCents` é `null` quando nada tem custo conhecido.
- **Compra por material**: as áreas de todos os lugares são somadas antes da margem e do arredondamento para cima. O custo é depois dividido por lugar, pelo maior resto.
- **Somas**: se categorias, lugares e total não baterem no centavo, `calculateBudget` lança erro, e nenhum total sai.
- **Conferência**: `calculateBudget` supõe um orçamento que passou por `checkBudget`.

## O que ainda não é calculado

Só a tinta. Um material de outro tipo em uso sai como `not-yet`, sem custo. Os objetos da entrada ainda não são somados, e revestimentos ainda não são descontados da tinta. As partes `objects`, `withoutMaterial` e `notBuyingCount` do contrato ainda não existem no resultado.

## Comandos

```sh
pnpm --filter @repo/materials-budget test
pnpm --filter @repo/materials-budget bench   # K1 a K3, specs/007-materials-budget-engine/validation/performance.md
```
