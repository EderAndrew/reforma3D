# Evidência da etapa 005.0 — `@repo/furniture`

Estado: **em andamento**. As tarefas T002 a T022 estão feitas e verdes. Ficam abertas a T001 (parte da linha de base) e a
T023 (triângulos reais), pelos motivos abaixo.

## T001 — Linha de base (parcial)

Máquina: Apple M4 (arm64), Node 26.15.0, pnpm 11.29.1, commit `83a6103` (branch `005-parametric-furniture-decoration`),
antes de qualquer mudança de código do PR 0.

| Pacote               | Testes (Vitest) |
| -------------------- | --------------- |
| `@repo/geometry`     | 1.160           |
| `@repo/renderer`     | 688             |
| `@repo/editor`       | 355             |
| `apps/web` (unidade) | 539             |

- **Não executado**: o `bench` de `@repo/editor` e de `@repo/renderer`, e a abertura de `/visualizacao` na `main` pelo
  método da T112 da SPEC-004 (base do SC-012). Precisam de uma sessão de medição sem outras cargas e, a abertura, do
  navegador. Seguem como pendência da T001, e sem elas o SC-012 não tem base.

## T002 a T005 — Pacote e barreiras

- `packages/furniture` criado com os seis subcaminhos do contrato. `pnpm install` só ligou o pacote novo: o lockfile ganhou
  34 linhas, nenhuma de versão existente (R-19).
- Lint de permissão em `packages/config/eslint/furniture.js`: só `@repo/geometry/limits`, `zod` e o próprio pacote (com a
  pasta `src/shapes`). Sem `Date`, `Math.random`, `console`, `window`, `eval`, Node e importação dinâmica.
- `tests/boundaries.test.ts`: 23 casos (18 recusas, 4 aceitas, 1 de tipos), incluindo `react`, `three`, `@repo/editor`,
  `@repo/renderer`, `zustand`, `Date` e `Math.random`.
- `@repo/furniture/*` liberado no lint do editor e do renderer, e como dependência dos dois. As amostras `valid.ts` dos dois
  agora importam o pacote novo e continuam aceitas.

## T006 a T022 — Resultado

| Tarefa    | Arquivo                                          | Resultado                                         |
| --------- | ------------------------------------------------ | ------------------------------------------------- |
| T006/T012 | `catalog.ts`, `catalog.test.ts`                  | 20 tipos conferidos valor a valor                 |
| T007/T013 | `object.ts`, `object.test.ts`                    | O3 inteira, ordem das recusas, nomes, rotação     |
| T008/T014 | `frame.ts`, `frame.test.ts`                      | O1 inteira, tolerância 0 nos ângulos retos        |
| T009/T015 | `parts.ts`, `shapes.ts`, `shapes/*.ts`           | O5 (partes, adaptações por limiar, tons)          |
| T010      | `dimension-cases.ts`, `tests/fidelity.test.ts`   | 712 casos, fidelidade exata sem exceção           |
| T011      | `limits.ts`                                      | Constantes de data-model.md § Limites             |
| T016-T019 | `shapes/*.ts`                                    | Formas dos 20 tipos                               |
| T020      | `fixtures.ts`                                    | Objetos e ambientes esperados das fixtures        |
| T021      | `README.md`, `tests/readme-example.test.ts`      | Exemplo executado, texto igual ao do README       |
| T022      | `tests/public-contract.test.ts`                  | Lista exata de símbolos por subcaminho            |

Os testes foram escritos antes do código e falharam por falta de módulo antes de passarem. Total do pacote: 876 testes.
`pnpm lint`, `check-types` e `test` verdes em `@repo/furniture`, `@repo/editor`, `@repo/renderer`, `@repo/geometry` e
`@repo/config`; `format:check` verde.

### Fidelidade (V-03, V-10)

Para as 712 medidas de `dimensionCases` (27 combinações por tipo mais 1 mm antes, no ponto e 1 mm depois de cada corte):
`extentsOf(shapeOf(o))` é exatamente `[−L/2, L/2] × [−P/2, P/2] × [0, A]`, toda primitiva tem as três medidas positivas e
nenhuma sai do volume, e as medidas guardadas do objeto não mudam. A mesa mais funda que larga mantém a frente em
`(0, −1)` e a cópia à direita (EC-59, SC-029).

### Triângulos (T023, pendente)

Os triângulos reais saem do renderer (`buildFurnitureMesh`, T037), que só existe na etapa 005.1. Estimativa já feita, sem
valor de aceitação: 12 triângulos por caixa e 60 por prisma de 16 lados dão, no pior caso por tipo, 360 (fogão) contra o
teto de 500 do R-07, e 200 × 360 = 72.000 contra 100.000. A T098 mede o valor real e o registra na evidência da etapa 005.1.

## Decisões e desvios do contrato

- **Duas camadas na recusa**: `checkObject` recebe a saída do `furnitureObjectSchema` e devolve só o significado. Falha de
  estrutura (chave a mais, `NaN`, `1e999`, fração) fica com o chamador, que a reporta como `"structure"`, como pede
  `house-file-v2.md`. O contrato não diz isso por extenso para `checkObject`; vale conferir na T031.
- **`frame.ts` sem ciclo**: as funções de orientação aceitam um tipo estrutural (`Placed`) em vez de importar
  `FurnitureObject`, porque `object.ts` já importa `frameOf` para o envelope.
- **`/limits`** não reexporta `MAX_COORDINATE_MM` nem `MAX_NAME_LENGTH`: a lista exata do contrato tem nove símbolos.
- **Tamanho do nome** conta unidades de texto UTF-16, como `z.string().max` do Geometry Core.
- **Posições das fixtures** `sameType`, `againstWalls`, `overlapping`, `stacked` e `outsideRooms` não estão todas dadas no
  `fixtures.md`; as coordenadas usadas foram escolhidas e conferidas à mão contra os polígonos internos, e precisam de
  aprovação do responsável antes de valerem como fixtures de aceitação.
- **`frontLabel`** segue a tabela "Frente, aparência inicial e restrições" da spec.
