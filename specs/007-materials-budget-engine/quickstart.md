# Quickstart: conferir a SPEC-007

Só funciona depois da implementação. Valores em [fixtures.md](contracts/fixtures.md), textos em [ui-budget.md](contracts/ui-budget.md).

## Pré-requisitos

Node 26 (`.nvmrc`), `pnpm install`, porta 3000 livre e `pnpm --filter web exec playwright install chromium`.

## Automático

```sh
pnpm exec turbo test --filter=@repo/materials-budget --filter=@repo/editor
pnpm --filter @repo/materials-budget bench
pnpm format:check && pnpm lint && pnpm check-types && pnpm test && pnpm build
pnpm --filter web exec playwright test budget
pnpm test:e2e
```

Esperado: tudo aprovado. Nas specs anteriores, só muda o número da versão do arquivo.

## Na tela, em `/visualizacao`

| #   | Passos                                                               | Esperado                                                | História       |
| --- | -------------------------------------------------------------------- | ------------------------------------------------------- | -------------- |
| 1   | Abrir "Orçamento" numa casa sem materiais                            | "Nada no orçamento ainda". Seleção e câmera iguais      | US-007         |
| 2   | Cadastrar uma tinta só com nome                                      | Aceita, com a lista do que falta. Nenhum valor sugerido | US-001         |
| 3   | Completar: 10 m² por litro por demão, 2 demãos, 10%, 3,6 L, R$ 95,00 | Um passo no histórico                                   | US-001         |
| 4   | Aplicar às paredes da sala                                           | 3 latas, R$ 285,00                                      | US-002         |
| 5   | Aplicar também à cozinha                                             | 4 latas, R$ 380,00: 225,73 e 154,27                     | US-006, US-007 |
| 6   | Abrir "Como foi calculado" e refazer a conta                         | Mesmo resultado                                         | US-009         |
| 7   | Todas as paredes a 2,90 m; desfazer                                  | 5 latas, R$ 475,00; volta a 4                           | US-010         |
| 8   | Piso de 2,2 m² por caixa, 10%, R$ 85,00, no quarto                   | 7 caixas, R$ 595,00                                     | US-003         |
| 9   | Inserir um sofá; seguir a pendência; informar R$ 2.500,00            | Foco no campo; o total sobe 2.500,00                    | US-005, US-008 |
| 10  | Duplicar o sofá, mudar a largura da cópia, remover, inserir outro    | Copia; "Confira o preço"; o novo vem sem preço          | US-005         |
| 11  | Escrever "1.234" e depois "1.234,56" no preço                        | Recusado com explicação; aceito                         | US-005         |
| 12  | Exportar, apagar, importar                                           | Tudo igual                                              | US-011         |
| 13  | Abrir gravações das versões 1 e 2 e consultar o orçamento            | Armazenamento igual, byte a byte                        | US-011         |
| 14  | Remover a tinta em uso; desfazer                                     | Pergunta com as quantidades; tudo volta                 | US-001         |
| 15  | Rodapé e argamassa no quarto (PR 6)                                  | 7 peças; 4 sacos                                        | US-004         |
| 16  | Repetir 2 a 9 só com teclado, e a 360 px                             | Tudo alcançável, sem rolagem lateral                    | Todas          |

## Limpeza

Apagar `~/Library/Caches/ms-playwright`, `apps/web/test-results` e `apps/web/playwright-report`.
