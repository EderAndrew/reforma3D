# Etapa 003.9 — Convergência

**Status**: em andamento. Concluída a Phase 15 (T094 e T095). A Phase 16 não começou.

## Phase 15 — Consumo extensível (US-012)

- `packages/renderer/tests/public-contract.test.ts` (T094): 64 testes, que só importam os pacotes pelo nome.
- `packages/renderer/README.md` (T095): todos os itens do FR-180. O exemplo é o arquivo `tests/readme-example.test.ts`, executado pelo Vitest e conferido pelos tipos e pelo lint.
  `tests/readme.test.ts` falha se o texto e o arquivo ficarem diferentes. Para ler o README, só esse teste pode usar `node:fs`, por regra em `packages/config/eslint/renderer.js`.

| Cenário da US-012                   | Resultado                                                                                                                                     |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Origem de cada trecho (SC-013)   | Em 15 plantas (A a F, H, J, K e M a Q), todo trecho aponta para parede, ambiente ou abertura que existe. Nenhuma face ou piso repete a origem |
| 2. Cena refeita (FR-072)            | Trechos iguais depois de ler o projeto de novo, a partir de uma cópia em JSON                                                                 |
| 3. Geometry Core sem dependência 3D | Já conferido em `tests/boundaries.test.ts`                                                                                                    |
| 4. Troca de cor (FR-081)            | Mudar a face do quarto em `middle`, ou o piso do banheiro, altera só os vértices daquele trecho. Posições e normais não mudam                 |
| Interface pública                   | Os 8 subcaminhos e seus símbolos, sem nenhum a mais. A raiz e os módulos internos não podem ser importados                                    |
| Teste independente: Fixture A       | O exemplo do README gera a sala, com 4,30 × 5,30 × 2,70 m por fora e 20 m² de piso, sem navegador nem GPU                                     |

Os testes passaram logo na primeira execução, porque o comportamento já existia. Para provar que detectam falhas, o código foi alterado de propósito e restaurado: um símbolo a
mais, um identificador aleatório na origem, trechos deslocados e a origem de outra parede. Os quatro foram reprovados.

**Não verificado**: uma pessoa de fora não seguiu o README. O E2E não foi repetido, porque nenhum arquivo do app nem código de produção do pacote mudou.
