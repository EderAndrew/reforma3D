# Evidência: etapa 003.3 — Walls & junctions (PR 2)

**Status**: T031 a T036 concluídas em 2026-12-13. O PR 2 só é aberto ao fim da etapa 003.5 (T053).

**Ambiente**: MacBook Air, Apple M4, macOS 27.2.1, Node.js 26.15.0, pnpm 11.29.1. Sem navegador nem GPU.

## O que foi feito

- `src/mesh/wall-face.ts` (T031, T032): face por faixas verticais, que já recebe a lista de vãos. Faixas vizinhas com o mesmo intervalo livre viram um só retângulo. Assim, 200 vãos em pirâmide geram menos de 2.000 triângulos, em vez de crescer com o quadrado.
- `src/mesh/wall-solid.ts` (T033, T035): `WallMesh.solid`, `WallMesh.contacts` e `WallMesh.footprint`, só com `wallBodies` e as superfícies da análise. O total de triângulos é contado antes de montar qualquer malha.
- `src/mesh/polygon.ts`: triangulação com a área conferida (R-05), usada pelos topos e, na 003.4, pelos pisos.
- **Ainda não ligado**: os vãos da análise, que são da T045. Até lá, as paredes saem inteiras. Por isso, o volume da Fixture O abaixo é 0,45 m³, e não os 0,414 m³ do contrato, que já desconta a janela.

## Volumes e áreas por fixture

Valores esperados feitos à mão nos testes: área em planta × altura. Medidos nas malhas, em precisão simples.

| Fixture           | Paredes | Volume esperado (m³)      | Volume medido (m³) | Faces e pontas (m²) | Topo (m²) | Parte exposta (m²) | Baixo (m²) | Triângulos |
| ----------------- | ------- | ------------------------- | ------------------ | ------------------- | --------- | ------------------ | ---------- | ---------- |
| A                 | 4       | 2,79 × 2,70 = 7,533       | 7,53301            | 100,4400            | 2,7900    | 0                  | 0          | 24         |
| B                 | 5       | 3,37 × 2,70 = 9,099       | 9,09901            | 127,9800            | 3,3700    | 0                  | 0          | 38         |
| C                 | 6       | 2,79 × 2,70 = 7,533       | 7,53300            | 100,4400            | 2,7900    | 0                  | 0          | 36         |
| D                 | 5       | 3,08625 × 2,70 = 8,332875 | 8,33288            | 111,1050            | 3,0863    | 0                  | 0          | 30         |
| H                 | 4       | 3,09 × 2,70 = 8,343       | 8,34301            | 111,2400            | 3,0900    | 0                  | 0          | 30         |
| J                 | 5       | 2,99 × 2,70 = 8,073       | 8,07301            | 111,2400            | 2,9900    | 0                  | 0          | 36         |
| M                 | 2       | 2,6595                    | 2,65950            | 43,2000             | 0,9850    | 0                  | 0          | 34         |
| N, passante baixa | 2       | 1,11975                   | 1,11975            | 18,8650             | 0,7925    | 0,1700             | 0          | 24         |
| N, passante alta  | 2       | 1,8125                    | 1,81250            | 26,0900             | 0,7925    | 0,1700             | 0          | 24         |
| O, sem o vão      | 1       | 0,45 × 1,00 = 0,45        | 0,45000            | 6,3000              | 0,4500    | 0                  | 0,4500     | 12         |

Em todas: uma malha por parede, nenhum triângulo sobreposto no mesmo plano, e cada superfície com a área bruta e os cantos da análise, a até 0,1 mm. A superfície de baixo não é desenhada quando a parede toca o piso.

## Plantas geradas (T034)

`tests/walls.properties.test.ts`, com semente fixa e 400 plantas por propriedade: volume igual ao da conta, encontros fechados, nenhuma superfície repetida, cada parede fechada com os seus contatos, cena igual em outra ordem e entrada não alterada. Alturas de 0,80 a 2,70 m e bases de 0 a 1,00 m.

Repetido uma vez fora da suíte com 10.000 plantas e outra semente, tudo aprovado: 5.161 com contatos, 5.223 com parte exposta, 5.013 com parede dividida em mais de um corpo e 7.933 com base elevada.

As plantas geradas acharam dois defeitos, corrigidos e com teste fixo:

1. Um vértice quase alinhado em parede diagonal gerava um triângulo de 10⁻¹¹ mm², sem normal, e a geração falhava. Triângulos abaixo de 10⁻³ mm² passaram a ser descartados. A conferência da área total continua valendo.
2. O corpo de uma parede válida pode ter um lado menor que 1 mm, que `polygonArea` recusa. Aconteceu em 1 de 2.655 plantas. A triangulação passou a ser comparada com a área do próprio contorno. Nada mudou no Geometry Core.

## Encerramento (T036)

| Verificação                                               | Resultado                                                                            |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| V1: `pnpm format:check`                                   | Aprovado                                                                             |
| V1: `turbo lint lint:root check-types test build --force` | 13 tarefas aprovadas. Testes: `@repo/geometry` 1.060, `@repo/renderer` 204, `web` 69 |
| V4                                                        | Incluída acima                                                                       |
| V13: `pnpm run audit` e `pnpm licenses:check`             | Aprovados                                                                            |
| V5: `pnpm test:e2e`                                       | Não executado: nada mudou em `apps/web`. Será executado ao fim da 003.5              |
| Verificação de design                                     | Não executada: nada visual mudou. A página continua só com o piso                    |

Controles: SEC-002 (limite antes de montar, testado no valor exato e logo abaixo), SEC-003 (trabalho proporcional) e SEC-004 (falha inteira). O tempo com o projeto no limite é medido na T051.
