# Evidência: etapa 004.0 — Geometry Editing Extension (PR 0)

**Status**: implementada e verificada localmente em 2026-12-13. Os dois motivos de recusa acrescentados foram confirmados pelo responsável, que autorizou abrir o PR 0.

**Ambiente**: MacBook Air, Apple M4, 16 GB, macOS (Darwin 27.2.0), Node.js 26.15.0, pnpm 11.29.1.

## Linha de base (T001)

Antes de qualquer mudança, no commit `edfaaf8`: **1.060 testes** em `@repo/geometry` e **681** em `@repo/renderer`, todos aprovados. `bench` com `--reporter=default`, que mostra as medianas.

| Projeto, em `@repo/renderer` (média) | Validar  | Analisar | Gerar a cena | Da entrada à cena |
| ------------------------------------ | -------- | -------- | ------------ | ----------------- |
| No limite                            | 24,1 ms  | 23,4 ms  | 15,9 ms      | 66,7 ms           |
| Grade, 1.000 junções                 | 201,6 ms | 209,0 ms | 43,7 ms      | 457,7 ms          |

As medianas de `@repo/geometry` estão em "Desempenho".

## O que mudou

| Contrato | Onde                                   | O que                                               |
| -------- | -------------------------------------- | --------------------------------------------------- |
| —        | `src/geometry/attachments.ts`, interno | O que está ligado a uma parede. Usado por G1 e G4   |
| G1       | `src/geometry/move-wall.ts`            | `wallMoveOf` e `moveWall`, pelo retângulo varrido   |
| G2       | `src/measurement/opening-links.ts`     | `changedOpeningLinks`                               |
| G3       | `src/measurement/clearances.ts`        | `clearancesOf`                                      |
| G4       | `src/geometry/pending-positions.ts`    | `pendingPositionsOf`                                |
| G5       | `src/measurement/opening-position.ts`  | `openingGapOf` e `offsetForGap`                     |
| G1, G4   | `src/project/types.ts`                 | Tipos `EntityRef` e `MeasurementRef`, em `/project` |

Nenhum arquivo de produção anterior mudou, salvo os dois tipos acrescentados e cinco linhas em `exports`. `fixtures.md`, `errors.md`, `project-schema.md`, lockfile, `packages/config`, `packages/renderer`, `apps/`, `turbo.json` e a CI
não têm diferença.

## Testes (T002 a T009)

| Arquivo                                    | Testes | O que prova                                                                                                                   |
| ------------------------------------------ | ------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `src/geometry/attachments.test.ts`         | 7      | Ligações das Fixtures C, D, F, H, J e de uma cruz. Tolerância de 1 mm                                                         |
| `src/geometry/move-wall.test.ts`           | 36     | E1 a E5 e E7: coordenadas, áreas, perímetros, origem, confirmação, cada recusa com quem impede, encostar no vão               |
| `src/geometry/pending-positions.test.ts`   | 7      | E9, com uma e com duas paredes, ponta já confirmada, gravar e ler                                                             |
| `src/measurement/clearances.test.ts`       | 11     | E8 e E13, divisória que passa a ser a face vista, L, diagonal e empate                                                        |
| `src/measurement/opening-links.test.ts`    | 9      | Os quatro casos de E4, porta levada a outro trecho, lados trocados e limite virtual                                           |
| `src/measurement/opening-position.test.ts` | 17     | Os nove cantos de E8, limite virtual e ida e volta com cada parede invertida                                                  |
| `tests/move-wall.properties.test.ts`       | 4      | 600 casas geradas por propriedade: identidades, ligações, volta às coordenadas, sentido e ordem. Lista pendente = o que mudou |
| `tests/editing-contract.test.ts`           | 4      | Tipos públicos, entrada congelada, resultado só com dados, códigos de erro iguais                                             |

Os valores são os de [fixtures.md](../contracts/fixtures.md), feitos à mão antes do código. Nenhum foi alterado.

**V3**: os quatro casos de E4, escritos à mão sem as regras, são **aceitos** por `validateProject` e acusados por `changedOpeningLinks`. Os mesmos pedidos são **recusados** por `moveWall`, citando a abertura. É a prova de que a segunda conferência
é necessária.

**Os testes detectam defeitos?** 16 defeitos foram postos no código, um por vez, e desfeitos. Quinze foram reprovados logo. O que passou, ignorar o lado em `changedOpeningLinks`, mostrou um teste que não trocava os lados da mesma abertura.
Ele foi corrigido, e o defeito passou a ser detectado.

## Entradas hostis e piores casos

Maior tempo de uma chamada, em ms, com todas as paredes de cada planta:

| Planta                                  | Deslocar | Distâncias livres | Posições pendentes | Canto da abertura |
| --------------------------------------- | -------- | ----------------- | ------------------ | ----------------- |
| No limite, 200 paredes e 200 vãos       | 0,14     | 0,05              | 0,14               | 0,03              |
| Grade, 1.000 junções                    | 0,08     | 0,02              | 0,23               | —                 |
| Sala de 1.000 vértices                  | 0,16     | 3,87              | 0,12               | —                 |
| Sala com 196 divisórias na mesma parede | 0,32     | 2,39              | 0,22               | —                 |

Distância não finita, zero, negativa e enorme, e parede inexistente, são recusadas sem exceção.

## Desempenho (V2)

`pnpm --filter @repo/geometry bench --reporter=default`, medianas:

| Operação                       | Antes    | Depois   | Variação  |
| ------------------------------ | -------- | -------- | --------- |
| Análise, Fixture F             | 0,13 ms  | 0,13 ms  | 0%        |
| **Análise, projeto no limite** | 20,43 ms | 21,00 ms | **+2,8%** |
| Análise, sem cotas             | 21,14 ms | 21,57 ms | +2,0%     |
| Análise, grade de 992 junções  | 26,20 ms | 26,25 ms | +0,2%     |
| Validação, projeto no limite   | 25,29 ms | 25,66 ms | +1,5%     |
| Leitura, projeto no limite     | 28,07 ms | 28,18 ms | +0,4%     |

O código da análise não mudou: a diferença é variação da medida, e fica longe dos 25%. `moveWall` leva cerca de 0,01 ms na Fixture F e 0,08 ms no limite, onde mede uma recusa. O custo de uma edição continua a ser a validação, a análise e a cena.

## Verificações da raiz (V1, V17)

| Comando               | Resultado                                             |
| --------------------- | ----------------------------------------------------- |
| `pnpm format:check`   | Aprovado                                              |
| `pnpm lint`           | Aprovado, sem avisos                                  |
| `pnpm check-types`    | Aprovado                                              |
| `pnpm test`           | 1.160 em `geometry`, 681 em `renderer` e 147 em `web` |
| `pnpm build`          | Aprovado                                              |
| `pnpm test:e2e`       | 137 aprovados. A aplicação não mudou                  |
| `pnpm run audit`      | Nenhuma vulnerabilidade conhecida                     |
| `pnpm licenses:check` | Aprovado                                              |

`tests/boundaries.test.ts` aprovado: o pacote continua sem React, Three.js, navegador, Node, rede, relógio e acaso.

## CI (T012)

[PR #17](https://github.com/EderAndrew/reforma3D/pull/17), [execução 49183011193](https://github.com/EderAndrew/reforma3D/actions/runs/49183011193) no commit `216e960`, em 2026-12-13: `quality`, `e2e` e `security` aprovados.

A execução 49183800077, no commit final `42f3201`, também passou. O merge foi feito a pedido do responsável, no commit `525f27b`, e a CI passou de novo na `main` ([execução 49184605179](https://github.com/EderAndrew/reforma3D/actions/runs/49184605179)).

## Desvios

**Confirmados pelo responsável em 2026-12-13.** O contrato aprovado não tinha motivo de recusa para dois casos, e G1 ganhou:

- `wall-not-found`: o contrato pedia o teste de parede inexistente, sem dizer a resposta.
- `support-lost`: a ponta da parede sairia da que a sustenta, quando essa termina em ponta solta (regra R-04 da spec). `linked-wall-consumed` diria que ela some, o que é falso.

Não houve outro desvio. O único teste anterior que mudou foi a lista exata de símbolos, como previsto.

## Definition of Done do PR 0

| Item                                                                     | Situação                                  |
| ------------------------------------------------------------------------ | ----------------------------------------- |
| Só G1 a G5 mudam em `packages/geometry`, com a documentação              | Atendido, com os dois motivos confirmados |
| Testes anteriores sem alteração, exceto a lista de símbolos              | Atendido                                  |
| E4 prova que a validação aceita os quatro casos e a operação os recusa   | Atendido                                  |
| Pacote sem dependência gráfica, de navegador ou de Node                  | Atendido                                  |
| `bench` repetido, aumento até 25% no projeto no limite                   | Atendido: +2,8%                           |
| `fixtures.md`, `errors.md` e `project-schema.md` da SPEC-002 sem mudança | Atendido                                  |
| V1 e V17 aprovados                                                       | Atendido                                  |
| CI verde, aprovação e merge antes de qualquer outro PR                   | Atendido: merge `525f27b` em 2026-12-13   |
