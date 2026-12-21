# Evidência da etapa 005.0 — `@repo/furniture`

Estado: **em andamento**. As tarefas T001 a T022 estão feitas e verdes. A T001 foi completada em 2026-12-22. Fica aberta
a T023 (triângulos reais), pelo motivo abaixo.

## T001 — Linha de base

Máquina: Apple M4 (arm64), Node 26.15.0, pnpm 11.29.1, commit `83a6103` (branch `005-parametric-furniture-decoration`),
antes de qualquer mudança de código do PR 0.

| Pacote               | Testes (Vitest) |
| -------------------- | --------------- |
| `@repo/geometry`     | 1.160           |
| `@repo/renderer`     | 688             |
| `@repo/editor`       | 355             |
| `apps/web` (unidade) | 539             |

- **Não ex- **`bench` de `@repo/editor`**: medido na T038 contra a `main` antes do PR 0 (`30a7b20`). Está em `stage-1.md` e cobre
  a parte do editor.
- **Completado em 2026-12-22**: o `bench` de `@repo/renderer` e a abertura de `/visualizacao`. A base não foi medida
  antes do PR 0, e por isso foi montada depois, como na T112 da SPEC-004: um `git worktree` em `eb22c1a` (a `main` antes
  da SPEC-005), no mesmo disco, com `pnpm install --frozen-lockfile` e build de produção. A comparação é a `main` atual
  (`9579591`, depois do PR #52, fim da Phase 10). As duas versões foram medidas na mesma sessão, na mesma máquina.

### Abertura de `/visualizacao` (base do SC-012)

Método da T112 da SPEC-004, com o mesmo script
([run-open.mjs](../../004-interactive-residential-editor/validation/measurement-page/run-open.mjs)): da navegação ao fim
do primeiro quadro desenhado (`readPixels` espera a GPU), no Chrome do computador, em 1440 × 900 com densidade 2. A base
ficou em :3001 e a atual em :3000. Foram duas séries de quatro rodadas por versão, intercaladas, a segunda na ordem
invertida, com sete navegadores novos por rodada.

| Série (carga da máquina) | Base, mediana de cada rodada | Atual, mediana de cada rodada |
| ------------------------ | ---------------------------- | ----------------------------- |
| 1 (2,95 a 3,87)          | 492,2, 484,1, 492,6 e 488,4  | 497,3, 495,2, 490,5 e 489,3   |
| 2 (3,33 a 4,58)          | 492,9, 491,3, 491,5 e 489,6  | 490,4, 497,9, 489,5 e 489,8   |

| Todas as 56 aberturas | Base     | Atual    |
| --------------------- | -------- | -------- |
| Com o código baixado  | 490,0 ms | 493,1 ms |
| Pior                  | 515,4 ms | 513,2 ms |
| Sem cache             | 536,9 ms | 537,4 ms |
| Acima de 510 ms       | 1 de 56  | 3 de 56  |

**SC-012 atendido**: com toda a SPEC-005 até a Phase 10, a abertura ficou **3,1 ms acima** da base pela mediana, e o
limite é 15 ms. A variação entre rodadas da mesma versão foi de até 8,5 ms. A carga da máquina foi registrada, mas não
controlada.

### `bench` de `@repo/renderer`

`vitest bench` de `bench/house-scene.bench.ts`, nas duas árvores, uma depois da outra. Mediana / p99, em ms. Os
triângulos são os mesmos nas duas versões (720, 13.645, 28.780 e 6.026).

| Operação          | Casa F      | Projeto no limite | Grade de 1.000 junções | Sala de 1.000 vértices |
| ----------------- | ----------- | ----------------- | ---------------------- | ---------------------- |
| `buildHouseScene` | 0,69 / 0,94 | 15,61 / 19,14     | 43,09 / 54,43          | 8,02 / 12,00           |
| (atual)           | 0,70 / 1,03 | 16,03 / 19,60     | 43,06 / 51,63          | 8,06 / 11,37           |
| `analyzeProject`  | 0,13 / 0,22 | 23,09 / 23,61     | 206,72 / 224,83        | 10,88 / 11,45          |
| (atual)           | 0,13 / 0,21 | 23,10 / 29,69     | 207,92 / 226,27        | 10,85 / 11,41          |
| Da entrada à cena | 1,03 / 1,39 | 65,61 / 75,69     | 688,73 / 717,35        | 29,52 / 37,44          |
| (atual)           | 1,06 / 1,56 | 64,82 / 76,27     | 458,48 / 559,26        | 33,60 / 37,74          |

A cena da casa não mudou com a SPEC-005: os objetos ficam numa camada à parte (R-08). As diferenças estão dentro da
variação entre rodadas. A linha "da entrada à cena" da grade varia muito entre execuções (688 contra 458 ms), embora
cada uma das etapas dê o mesmo valor nas duas versões. É efeito da ordem e do motor JavaScript, como já se viu na T038.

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

| Tarefa    | Arquivo                                        | Resultado                                     |
| --------- | ---------------------------------------------- | --------------------------------------------- |
| T006/T012 | `catalog.ts`, `catalog.test.ts`                | 20 tipos conferidos valor a valor             |
| T007/T013 | `object.ts`, `object.test.ts`                  | O3 inteira, ordem das recusas, nomes, rotação |
| T008/T014 | `frame.ts`, `frame.test.ts`                    | O1 inteira, tolerância 0 nos ângulos retos    |
| T009/T015 | `parts.ts`, `shapes.ts`, `shapes/*.ts`         | O5 (partes, adaptações por limiar, tons)      |
| T010      | `dimension-cases.ts`, `tests/fidelity.test.ts` | 712 casos, fidelidade exata sem exceção       |
| T011      | `limits.ts`                                    | Constantes de data-model.md § Limites         |
| T016-T019 | `shapes/*.ts`                                  | Formas dos 20 tipos                           |
| T020      | `fixtures.ts`                                  | Objetos e ambientes esperados das fixtures    |
| T021      | `README.md`, `tests/readme-example.test.ts`    | Exemplo executado, texto igual ao do README   |
| T022      | `tests/public-contract.test.ts`                | Lista exata de símbolos por subcaminho        |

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
