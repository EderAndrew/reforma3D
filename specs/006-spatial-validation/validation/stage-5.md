# Validação: etapa 006.5 (PR 6)

Data: 2026-12-26. Este registro cobre a Phase 16 (T100 a T103 e T105 a T108) e a Phase 17 (T109 e T110), que o `/speckit-converge` acrescentou.

## Portões (T106)

Rodados no Node 26.15.0, depois da última mudança de código, sem cache do Turborepo.

| Portão                                 | Resultado                                                                                     |
| -------------------------------------- | --------------------------------------------------------------------------------------------- |
| `pnpm format:check`                    | Passa                                                                                         |
| `test`, `lint`, `check-types`, `build` | 21 de 21 tarefas                                                                              |
| Testes de unidade                      | 4476: geometry 1160, furniture 877, web 799, renderer 721, editor 533, spatial-validation 386 |
| E2E completa (Chromium, local)         | **403 de 403** numa só rodada, 11,1 min                                                       |
| `pnpm licenses:check`                  | Passa                                                                                         |
| `pnpm run audit`                       | Passa no limite do projeto (alta). Há 2 avisos moderados, abaixo                              |

Os 2 avisos moderados são de negação de serviço por expressão regular no `semver`. Ele chega por ferramentas de desenvolvimento (`typescript-eslint`) e pelo `styled-jsx` do Next.js. Esta spec não acrescentou nem mudou dependência.

O benchmark K1 a K5 do pacote não foi repetido nesta etapa: vale a medição da T072.

## Convergência (T108)

A leitura do código contra a spec, o plano e as tarefas achou duas partes por fazer, as duas de gravidade alta:

| Tarefa | Requisito                | O que faltava                                                                       | Correção                                                         |
| ------ | ------------------------ | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| T109   | FR-133, NFR-013          | O detalhe só deixava selecionar móveis, e não paredes, portas, passagens ou janelas | Um botão "Selecionar …" por elemento, com o nome dele            |
| T110   | FR-122, US-009 cenário 4 | Os resultados do móvel arrastado não apareciam como "em espera"                     | Uma linha "Em espera: o móvel está mudando de lugar." em cada um |

- **Origem da T109**: a falta vinha do PR 3, e um teste da `spatial-walls.spec.ts` a fixava como certa ("Só o móvel pode ser selecionado"). Nenhuma decisão registrada sustentava isso. O teste foi corrigido para o que a spec pede.
- **Ordem do trabalho**: o código foi escrito antes dos testes. Depois, com as duas correções desfeitas de propósito, os três testes de ponta a ponta que as cobrem falharam.
- **Sem segunda passada**: o `/speckit-converge` não foi rodado de novo depois das correções.
- **Design**: [design-pr6.md](design-pr6.md). **Desempenho repetido depois das correções**: [performance.md](performance.md).

## Outras evidências da etapa

- Medições na tela (T100) e memória (T101): [performance.md](performance.md).
- Quickstart (T105): [quickstart.md](quickstart.md). Foi rodado antes da T109 e da T110. Os testes dele rodaram de novo na E2E completa, no Chromium.
- Rastreabilidade, pendências, limitações e riscos (T107): [traceability.md](traceability.md).

## Aprovação

O responsável aprovou formalmente a SPEC-006 em 2026-12-26 (T108) e autorizou o PR 6, sabendo das pendências abaixo e de que o `/speckit-converge` não foi repetido.

## Em aberto

- **T104** (SC-024): sessão com uma pessoa de fora, sem data.
- **V-06**: Firefox, Safari, Edge e toque reais.
