# Evidência: etapa 004.1 — Foundation, Selection & Inspector (PR 1)

**Status**: em andamento. Parte 1a, o pacote de edição (T013 a T019), concluída em 2026-12-13. Faltam a base da tela (1b) e a seleção com o painel (1c).

**Ambiente**: MacBook Air, Apple M4, macOS (Darwin 27.2.0), Node.js 26.15.0, pnpm 11.29.1.

## Parte 1a — `packages/editor`

| Módulo              | O que faz                                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------ |
| `src/appearance.ts` | Cores por parede, lado e ambiente, e por piso. Formato fechado, referências conferidas e ordem fixa          |
| `src/house.ts`      | `openHouse`: única entrada de dados de qualquer origem. Projeto, análise e aparência válidos em conjunto     |
| `src/edits.ts`      | `proposeEdit`, por enquanto só com altura e espessura de parede. Cada história acrescenta as suas alterações |
| `src/intent.ts`     | Interno. Compara o projeto antes e depois, campo a campo, com o que a operação declarou                      |
| `src/history.ts`    | Desfazer e refazer por cópias, com limite de passos e de caracteres                                          |
| `src/assemble.ts`   | Interno. A marca de uma casa conferida                                                                       |

- **Barreiras**: o lint reprova React, `three`, `@repo/renderer`, Node, navegador, `Date`, `Math.random`, console e ciclo. `geometry` e `renderer` não podem importar o pacote (V4).
- **Dependências**: nenhuma nova. O lockfile só ganhou o pacote do workspace.
- **Testes**: 121 no pacote. Os valores são os de [fixtures.md](../contracts/fixtures.md), E5, E6 e E11.
- **Os testes detectam defeitos?** Dezenove defeitos foram postos no código, um por vez, e desfeitos. Na primeira vez, três passaram. Dois eram falhas dos testes e foram cobertos: a conferência da intenção desligada e a cota não confirmada que
  passa a divergir. O terceiro, aceitar ponta livre como lado, não muda nenhum resultado possível.

**Decisão de implementação**: o total do histórico inclui o estado atual, e por isso desfazer e refazer nunca o aumentam. O [modelo de dados](../data-model.md) foi atualizado.

| Comando               | Resultado                                                             |
| --------------------- | --------------------------------------------------------------------- |
| `pnpm format:check`   | Aprovado                                                              |
| `pnpm lint`           | Aprovado, sem avisos                                                  |
| `pnpm check-types`    | Aprovado                                                              |
| `pnpm test`           | 121 em `editor`, 1.160 em `geometry`, 681 em `renderer`, 147 em `web` |
| `pnpm run audit`      | Nenhuma vulnerabilidade conhecida                                     |
| `pnpm licenses:check` | Aprovado                                                              |

`pnpm build` e `pnpm test:e2e` não foram executados nesta parte: a aplicação ainda não usa o pacote.
