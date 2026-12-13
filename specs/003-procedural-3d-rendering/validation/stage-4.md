# Evidência: etapa 003.4 — Floors & rooms (PR 2)

**Status**: T037 a T040 concluídas em 2026-12-13. O PR 2 só é aberto ao fim da etapa 003.5 (T053).

**Ambiente**: MacBook Air, Apple M4, macOS 27.2.1, Node.js 26.15.0, pnpm 11.29.1. Sem navegador nem GPU.

## O que foi feito

- `src/mesh/floor.ts` (T039): um trecho por ambiente, em ordem de identificador, com o polígono interno da análise, na elevação zero e sem espessura visual. Usa a triangulação de `polygon.ts`, feita na 003.3.
- `src/mesh/polygon.ts`: `triangulate` passou a aceitar a área esperada. Nos pisos, a soma dos triângulos é comparada com a área útil informada pela análise, com diferença de até 1 mm² (R-05).
- Se um ambiente não tiver medidas ou a área não conferir, a geração inteira falha. Nunca sai uma casa sem um dos pisos (EC-26).
- **Ainda não ligado**: a página continua com o piso provisório. A casa gerada entra na T050.

## Áreas por fixture

Valores esperados feitos à mão. Medidos nas malhas, em precisão simples.

| Fixture | Ambiente   | Esperado (m²) | Medido (m²) | Triângulos na fixture |
| ------- | ---------- | ------------- | ----------- | --------------------- |
| A       | `room`     | 20,00         | 20,000000   | 2                     |
| B       | `larger`   | 12,00         | 12,000000   | 4                     |
| B       | `smaller`  | 10,00         | 10,000000   |                       |
| C       | `room`     | 16,00         | 16,000000   | 4                     |
| D       | `room`     | 24,00         | 24,000000   | 3                     |
| H       | `living`   | 14,00         | 14,000000   | 4                     |
| H       | `kitchen`  | 10,00         | 10,000000   |                       |
| J       | `room`     | 19,80         | 19,800000   | 6                     |
| F       | `living`   | 22,30         | 22,300000   | 14                    |
| F       | `kitchen`  | 13,57         | 13,570000   |                       |
| F       | `bedroom`  | 14,00         | 14,000000   |                       |
| F       | `bathroom` | 5,00          | 5,000000    |                       |
| F       | `laundry`  | 4,75          | 4,750000    |                       |
| F       | **Total**  | **59,62**     | 59,619999   |                       |

Em todas: todos os cantos do polígono a até 0,1 mm, nenhum triângulo fora dele, nenhuma sobreposição entre pisos nem com a marca das paredes no chão, e piso igual com paredes e ambientes em outra ordem.

## Limites virtuais e casos de borda

| Caso                                                        | Resultado                                                                       |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------- |
| H, limite entre sala e cozinha                              | Pisos encostados em x = 3.500 mm. Nenhum objeto gerado                          |
| Limite que termina na ponta de uma divisória (EC-24)        | 9,90 m² de cada lado. A área das paredes é a mesma de antes do limite           |
| Parede com base elevada (EC-21)                             | O piso continua em zero                                                         |
| Espaço fechado sem ambiente (EC-11)                         | Sem piso, e o do vizinho não muda                                               |
| Vértices alinhados (EC-25)                                  | Área exata. O triangulador dispensa esses vértices, e o contorno continua igual |
| Área informada com diferença de 1 mm² e de 2 mm²            | Aceita e recusada                                                               |
| Polígono que se cruza, ou um ambiente sem medidas (EC-26)   | `generation-failed`, sem malha                                                  |
| Limite de triângulos no valor exato e logo abaixo (SEC-002) | Aceito e recusado com `too-complex`                                             |

## Polígonos gerados (T038)

`tests/floors.properties.test.ts`, com semente fixa e 400 casos por propriedade, a cerca de 72 m da origem:

- Polígonos côncavos de até 40 lados em todas as direções e polígonos em degraus, com vértices alinhados: área a menos de 0,001 m² (SC-006), sem sobreposição e sem sair do contorno.
- Dois ambientes com uma divisa quebrada qualquer: somam o retângulo inteiro, sem sobreposição.
- A análise não é alterada.

Repetido uma vez fora da suíte com 10.000 casos por propriedade e outra semente: tudo aprovado.

## Encerramento (T040)

| Verificação                                               | Resultado                                                                            |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| V1: `pnpm format:check`                                   | Aprovado                                                                             |
| V1: `turbo lint lint:root check-types test build --force` | 13 tarefas aprovadas. Testes: `@repo/geometry` 1.060, `@repo/renderer` 252, `web` 69 |
| V4                                                        | Incluída acima                                                                       |
| V13: `pnpm run audit` e `pnpm licenses:check`             | Aprovados                                                                            |
| V5: `pnpm test:e2e`                                       | Não executado: em `apps/web`, só mudou um comentário. Será executado ao fim da 003.5 |
| Verificação de design                                     | Não executada: nada visual mudou                                                     |

Controle: SEC-004 (nenhum número não finito e falha inteira). O tempo com o projeto no limite é medido na T051.

## Tamanho do PR 2

| Medida                                 | PR 1, já integrado | PR 2 até aqui |
| -------------------------------------- | ------------------ | ------------- |
| Linhas de código do produto            | 338                | 460           |
| Linhas de testes novos                 | 1.807              | 1.383         |
| Arquivos de código e teste no renderer | —                  | 10            |

**Avaliação**: revisável. São quatro módulos de função pura, cada um com seu teste, e o volume total é menor que o do PR 1. A divisão não é necessária agora. O que falta na 003.5 (vãos, esquadrias, casa completa e desenho na página) deve pelo menos dobrar o PR. Se o responsável preferir dividir, este é o ponto natural de corte: paredes e pisos num PR, aberturas e casa completa em outro.
