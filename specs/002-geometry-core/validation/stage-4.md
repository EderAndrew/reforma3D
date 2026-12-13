# Evidência: etapa 002.4

**Status**: T054 a T061 concluídas, no commit `301740c`. Executado em 2026-12-12, com Node.js 26.15.0 e pnpm 11.29.1, em macOS.

Os testes foram escritos antes e falharam por falta do schema e do módulo: 82 falhas no schema antes do campo `openings`. Ao final,
o pacote tem **484 de 484** aprovados, 76 a mais que no fim da etapa 002.3.

| Arquivo                              | Testes | Cobre                                                                    |
| ------------------------------------ | ------ | ------------------------------------------------------------------------ |
| `src/project/schema.test.ts`         | 88     | Forma da abertura, os três tipos, tipo desconhecido (EC-55) e limite 200 |
| `src/geometry/openings.test.ts`      | 46     | EC-23 a EC-27, EC-53, EC-54, EC-62, sobreposição, referência e cascata   |
| `src/geometry/openings-host.test.ts` | 7      | EC-40 nos três tipos, EC-41 e passagem que nunca vira porta              |
| `src/project/reverse-wall.test.ts`   | 12     | Posição das aberturas depois da inversão (EC-14, US-005 cenário 6)       |

## Checkpoint: Fixtures E e K

As duas usam o ambiente de 4,00 × 5,00 m da Fixture A, com as aberturas na parede `south`, cuja face interna mede 4,00 × 2,70 m. As
posições são escolha da fixture. Os valores esperados são os do FR-130, feitos à mão, e não foram alterados. As áreas ficam
guardadas na fixture para a etapa 002.5, que as calcula.

| Fixture | Abertura  | Tipo     | Posição | Largura × altura | Elevação | Área esperada | Resultado nesta etapa |
| ------- | --------- | -------- | ------- | ---------------- | -------- | ------------- | --------------------- |
| E       | `door`    | Porta    | 575     | 800 × 2.100      | 0        | 1,68 m²       | Aceita, sem erros     |
| E       | `window`  | Janela   | 2.275   | 1.200 × 1.000    | 1.000    | 1,20 m²       | Aceita, sem erros     |
| K       | `passage` | Passagem | 1.675   | 900 × 2.100      | 0        | 1,89 m²       | Aceita, sem erros     |

- Bruta 10,80 m² nas duas, líquida 7,92 m² (E) e 8,91 m² (K): conferidas só na 002.5.
- Com `south` invertida, as aberturas ocupam o mesmo trecho em x e continuam sem erros. Inverter duas vezes volta ao projeto
  original.
- Na K, nenhuma abertura é porta.

## Casos-limite conferidos (SC-007)

| Caso                                                               | Esperado                                       | Resultado |
| ------------------------------------------------------------------ | ---------------------------------------------- | --------- |
| EC-23: janela na base, no topo e de ponta a ponta                  | Válida                                         | Igual     |
| EC-24: lado a lado e uma sobre a outra                             | Válidas                                        | Igual     |
| EC-25: junção no início, no fim, a 0,5 mm e no meio                | Válida                                         | Igual     |
| EC-26: junção no início, no fim, nos dois, no meio e só de um lado | `opening.junction_conflict`                    | Igual     |
| EC-27: maior que a parede e além do fim                            | `opening.out_of_bounds` horizontal             | Igual     |
| Acima do topo                                                      | `opening.out_of_bounds` vertical               | Igual     |
| EC-40: porta, janela e passagem no limite virtual                  | `opening.virtual_boundary_host`                | Igual     |
| EC-41: vão que passa pelo ponto do limite                          | Válida                                         | Igual     |
| EC-53: ponta livre da divisória da Fixture J                       | Válida ao tocar, recusada 1 mm além            | Igual     |
| EC-54: passagem com a altura toda                                  | Válida                                         | Igual     |
| EC-55: `gate`, `Door`, vazio, número e `null`                      | `schema.invalid_value`                         | Igual     |
| EC-62: porta e passagem a 1.000, −10 e 0,001 mm                    | `opening.elevation_not_zero`, valor preservado | Igual     |
| EC-62: janela a 1.000 mm                                           | Válida                                         | Igual     |
| Sobreposição na horizontal e na vertical                           | `opening.overlap`, com os dois ids             | Igual     |
| Mesma faixa, alturas diferentes                                    | Válidas                                        | Igual     |
| Parede inexistente                                                 | `reference.not_found`                          | Igual     |
| 201 aberturas                                                      | `limit.exceeded` antes de comparar             | Igual     |

## Verificação além dos testes

- **Regras quebradas de propósito**: 19 em `openings.ts` na primeira rodada, e seis escaparam. Duas eram código redundante: a
  conferência de "cabe em um trecho" e a união de trechos encostados repetiam o filtro de partes de até 1 mm, e foram retiradas.
  Três testes foram acrescentados: largura igual ao máximo, geometria incompleta e parede com ângulo agudo. Na segunda rodada,
  das seis quebras no código novo, cinco foram percebidas.
- **Quebra que escapa**: retirar a guarda das paredes com erro de encontro. Com paredes sobrepostas, duplicadas, desalinhadas e em
  ângulo agudo, as faces de `south` continuaram cobrindo o vão, e nenhum erro falso apareceu. A guarda fica como defesa contra
  erro em cascata, e o teste da parede em ângulo agudo registra o comportamento.

## Decisões tomadas na implementação

- **Comparações**: limites da parede, elevação zero e toque entre aberturas usam `COMPUTATION_EPSILON_MM`. O encontro com a junção
  usa `COINCIDENCE_TOLERANCE_MM`, como na R-03.
- **Junções**: o vão é conferido contra as faces **antes** do corte pelos limites virtuais. Por isso, um limite que encosta no vão
  não o obstrui (EC-41).
- **Porta com elevação negativa**: só `opening.elevation_not_zero`, como pede o EC-62, e não também `opening.invalid_elevation`, que
  fica para janelas.
- **Detalhes dos erros**: `out_of_bounds` traz `direction`, `limitMm` e `reachedMm`. `junction_conflict` traz `wallIds`, as outras
  paredes do encontro invadido. `overlap` traz `openingIds`. `elevation_not_zero` traz `type`, para a passagem continuar passagem
  nos erros (FR-076).
- **Cascata**: uma abertura com medida inválida não passa pelas regras geométricas. As aberturas de uma parede com erro próprio
  não são conferidas contra ela. Aberturas válidas na mesma parede ainda são comparadas entre si.
- **Inversão**: `reverseWall` troca a posição por `comprimento − offset − largura` e mantém origem e confirmação da medida, porque
  o lugar físico é o mesmo.
- **Ainda não existe** `openings[]` na análise. O contrato pede nele as superfícies que cada abertura desconta, que são da etapa
  002.5. Nesta etapa, as aberturas aparecem só nos erros.

## Interface

- `/project`: tipos `Opening` e `OpeningType`.
- `/fixtures/openings`: Fixtures E e K.
- `analyzeProject` passa a conferir `openings`. O schema passa a exigir o campo `openings`.

## Comandos da raiz

`pnpm format:check`, `pnpm lint`, `pnpm check-types`, `pnpm test` (geometry 484 de 484, web 69 de 69), `pnpm build`,
`pnpm licenses:check` e `pnpm run audit` aprovados, sem vulnerabilidades conhecidas. `test:e2e`: 38 de 38. `apps/`, `turbo.json`, a
CI e as dependências não mudaram.

**Não executado**: a CI, porque não há pull request aberto. Ela roda em pull request e em push na `main`.
