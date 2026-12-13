# Evidência: etapa 003.0 — Geometry Core Extension (PR 0)

**Status**: implementada e verificada localmente em 2026-12-13. PR #10 aberto, com CI verde. Teto de `innermostPoint` e desvio em `analyze.test.ts` aprovados pelo responsável. Aprovado pelo responsável e integrado na `main` em 2026-12-13 (merge `3325b01`).

**Ambiente**: MacBook Air, Apple M4, macOS (Darwin 27.2.0), Node.js 26.15.0, pnpm 11.29.1.

## Análise antes da implementação

`/speckit-analyze` foi repetido sobre os artefatos ajustados. Nenhum achado crítico ou alto. Dois foram corrigidos antes do código:

- T001 e T008 gravavam a evidência em `stage-1.md`, e não em `stage-0.md`.
- A spec ainda falava em "nove etapas", sem a 003.0.

## Linha de base (T001)

Antes de qualquer mudança: **1.011 testes** em `@repo/geometry`, todos aprovados. Medianas do `bench` em `performance.md` da SPEC-002 e na tabela abaixo.

## O que mudou

| Contrato | Onde                                                           | O que                                                                                                             |
| -------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| E1       | `src/geometry/wall-bodies.ts`, `src/geometry/contours.ts`      | Corpo de cada parede em planta, com o tipo de cada lado, montado com os mesmos nós e cantos do percurso das faces |
| E1       | `src/measurement/wall-bodies.ts`, `src/measurement/analyze.ts` | `Analysis.wallBodies`: cada lado ligado a uma superfície existente ou ao contato com outra parede                 |
| E2       | `src/measurement/surfaces.ts`                                  | `start` e `end` em cada `openings[].deductions[]`                                                                 |
| E3       | `src/math/primitives.ts`                                       | `innermostPoint(polygon)` em `/primitives`                                                                        |

Nenhum resultado anterior mudou: os cálculos novos só leem o que já era calculado. `fixtures.md`, `errors.md`, `project-schema.md`, `package.json`,
lockfile, `packages/config`, `apps/`, `turbo.json` e a CI não têm diferença.

## Decisões tomadas na implementação

1. **Ponto de passagem reta.** Onde uma parede só segue reto por um encontro, o ponto da face naquele nó não entra no contorno. Os testes de
   propriedades acharam uma planta válida em que outra parede invade a face perto do nó, e o ponto ficava além do fim real da face.
2. **Contato conhecido na construção.** Cada lado do corpo já nasce com a parede vizinha, tirada do nó. A primeira versão buscava o vizinho por
   geometria e deixava a grade do `bench` 22 vezes mais lenta. A busca geométrica ficou só como reserva, entre paredes da mesma junção, e não é
   usada em nenhuma planta testada.
3. **Teto de trabalho em `innermostPoint`**, **aprovado pelo responsável em 2026-12-13**: até 10.000 células por chamada. Um polígono em pente de 798 vértices levava 7,8 s.
   Agora leva cerca de 80 ms e devolve um ponto dentro, com a distância exata, mas a 422 mm dos lados em vez dos 516 mm do ótimo. Ambientes comuns
   usam menos de 1.000 células e não são afetados. Detalhes no [contrato](../contracts/geometry-extension.md).

## Testes (T002 a T007)

| Arquivo                                       | Novos | O que prova                                                                                                                |
| --------------------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------- |
| `src/geometry/wall-bodies.test.ts`            | 28    | Áreas feitas à mão: B 3,37, C 2,79, D 3,08625, J 2,99 e F 6,30 m². Cruz, T, L, degrau, três paredes. Forma e pares         |
| `src/geometry/wall-bodies.properties.test.ts` | 3     | 1.500 plantas por propriedade: soma igual à região, cada superfície uma vez, ordem, sentido, translação e rotação          |
| `src/measurement/analyze.test.ts`             | 5     | Superfícies em um só lado, pontas iguais, resto da análise igual, vazio com erro de parede e em rascunho                   |
| `src/measurement/surfaces.test.ts`            | 5     | Pontas do vão nas Fixtures E, K e F, diante de limite virtual (EC-41) e a 1 mm da junção                                   |
| `src/math/primitives.test.ts`                 | 8     | Retângulo, L (r = 1.535,9 mm), U com centroide fora, divisória, vértice inicial e sentido, 1.000 vértices, pente e recusas |

As contas de cada valor estão nos comentários dos testes. Nenhum foi copiado da saída do código.

**Conferência avulsa, fora da suíte**: 25.230 plantas válidas geradas ao acaso, com semente fixa. Zero falhas e zero exceções, com diferença máxima
de 6 × 10⁻⁹ mm² entre a soma dos corpos e a região das paredes.

## Regressão (T008, T009)

- **1.011 testes antigos aprovados.** Dois arquivos de teste antigos mudaram, só com acréscimos:
  - `tests/public-contract.test.ts` ganhou `innermostPoint` na lista exata de `/primitives`, como previa o contrato.
  - `src/measurement/analyze.test.ts` ganhou `wallBodies: []` na expectativa do projeto vazio, que confere a análise inteira com igualdade exata.
    **É um desvio do contrato**, que previa só o primeiro. Nenhuma expectativa foi retirada. Aprovado pelo responsável em 2026-12-13.
- `tests/boundaries.test.ts` aprovado: o pacote continua sem React, Three.js, APIs do navegador ou do Node, rede, relógio e acaso.
- README do pacote e `specs/002-geometry-core/contracts/public-api.md` atualizados.

## Desempenho (V2)

Mesma máquina e método da SPEC-002 (`pnpm --filter @repo/geometry bench`), medianas:

| Operação                       | Antes    | Depois   | Variação  |
| ------------------------------ | -------- | -------- | --------- |
| Análise, Fixture F             | 0,11 ms  | 0,13 ms  | +18%      |
| **Análise, projeto no limite** | 19,21 ms | 20,50 ms | **+6,7%** |
| Análise, sem cotas             | 20,06 ms | 21,29 ms | +6,1%     |
| Análise, grade de 992 junções  | 21,81 ms | 26,56 ms | +21,8%    |
| Validação, projeto no limite   | 25,02 ms | 25,28 ms | +1,0%     |
| Leitura, projeto no limite     | 25,95 ms | 26,38 ms | +1,7%     |

O critério da Definition of Done é a análise do projeto no limite: +6,7%, abaixo dos 25%. A primeira versão passava de 25% (30 ms no limite e 474 ms na
grade) e foi corrigida antes do registro.

## Segurança

O roteiro de entrada hostil da SPEC-002 foi repetido: 40.000 documentos estragados, sem exceção, número não finito, texto longo ou protótipo alterado.
Os casos feitos para ser lentos deram os mesmos tempos, com 161 ms no pior. `innermostPoint` passou a ter teto de trabalho (decisão 3).

## Verificações da raiz (V1, V13)

| Comando               | Resultado                                |
| --------------------- | ---------------------------------------- |
| `pnpm format:check`   | Aprovado                                 |
| `pnpm lint`           | Aprovado, sem avisos                     |
| `pnpm check-types`    | Aprovado                                 |
| `pnpm test`           | 1.060 no pacote e 69 em `web`, sem cache |
| `pnpm build`          | Aprovado, sem cache                      |
| `pnpm run audit`      | Nenhuma vulnerabilidade conhecida        |
| `pnpm licenses:check` | Aprovado                                 |

`pnpm test:e2e` não foi executado localmente: a aplicação não mudou nesta etapa. A CI o executou no PR.

## CI (T011)

PR #10, execução 49068585233 no commit `06efb2c`, em 2026-12-13: `quality`, `e2e` e `security` aprovados. A execução anterior, 49068454837, foi interrompida pelo push seguinte; o `security` dela tinha passado.

## Definition of Done do PR 0

| Item                                                            | Situação                                         |
| --------------------------------------------------------------- | ------------------------------------------------ |
| Só E1, E2 e E3 mudam em `packages/geometry`, com a documentação | Atendido. E3 com teto de trabalho, aprovado      |
| Testes da SPEC-002 sem alteração, exceto a lista de símbolos    | Desvio aprovado: `analyze.test.ts`, só acréscimo |
| Propriedades novas com plantas geradas                          | Atendido                                         |
| Pacote sem dependência gráfica, de navegador ou de Node         | Atendido                                         |
| `bench` repetido, aumento até 25% no projeto no limite          | Atendido: +6,7%                                  |
| `fixtures.md`, `errors.md` e `project-schema.md` sem mudança    | Atendido                                         |
| V1 e V13 aprovados                                              | Atendido                                         |
| CI verde, aprovação e merge antes de qualquer outro PR          | Atendido: CI verde, aprovado, merge `3325b01`    |
