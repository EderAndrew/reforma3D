# Evidência da etapa 006.0 — domínio e móveis (PR 1)

**Data**: 2026-12-22 · **Tarefas**: T001 a T025 · **Ambiente**: Apple M4, macOS 27.2.1, Node 26.15.0, Chromium do Playwright.

Nada muda na tela: `git diff origin/main` não tem nenhuma linha em `apps/`, `packages/geometry`, `packages/furniture`, `packages/editor` ou `packages/renderer`. Por isso as três verificações de design não se aplicam a este PR.

## Portões

| Verificação                     | Resultado                                                                                                       |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `pnpm format:check`             | passou                                                                                                          |
| `pnpm lint`                     | passou, sem avisos                                                                                              |
| `pnpm check-types`              | passou                                                                                                          |
| `pnpm test`                     | 4.225 testes passaram: geometry 1.160, furniture 877, renderer 721, web 691, editor 533, spatial-validation 243 |
| `pnpm build`                    | passou                                                                                                          |
| `pnpm run audit`                | passou no nível exigido; 2 avisos moderados                                                                     |
| `pnpm licenses:check`           | passou                                                                                                          |
| `pnpm test:e2e`, suíte completa | **350 passaram e 4 falharam**; os quatro passaram na repetição, veja abaixo                                     |

A primeira execução de `pnpm test` falhou: um teste de propriedades novo estourou os 5 s com a máquina carregada, porque montava o objeto inteiro em cada uma de 720 direções. Ele passou a deslocar só o volume, com as mesmas asserções, direções, execuções e tempo limite.

## As quatro falhas do E2E

A suíte completa rodou com cinco workers, junto com outros programas da máquina, e a carga chegou a 30 em 10 núcleos.

| Teste                                                 | Falha                             | Causa                                                                                                                                                            |
| ----------------------------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `editor-history.spec.ts:61`                           | A segunda medida não foi aplicada | O teste digita a segunda medida sem esperar a primeira terminar. O app a recusou com "A casa mudou enquanto isso. Digite o valor de novo.", como o rastro mostra |
| `visualization-lifecycle.spec.ts:164`, Visão 3D       | Passou de 4 minutos               | Tempo esgotado sob carga                                                                                                                                         |
| `visualization-lifecycle.spec.ts:164`, Vista superior | Passou de 4 minutos               | Tempo esgotado sob carga                                                                                                                                         |
| `visualization-lifecycle.spec.ts:293`                 | Passou de 1,5 minuto              | Tempo esgotado sob carga                                                                                                                                         |

Os dois arquivos foram repetidos inteiros, com dois workers e carga inicial de 3,8: **18 de 18 passaram**, e o `:293` levou 43 s. Nenhum teste, asserção ou tempo limite do E2E mudou. A suíte completa não foi repetida nesta máquina.

A fragilidade do `editor-history.spec.ts:61` já existe na `main`. Corrigi-la, esperando o primeiro passo antes do segundo, fica fora deste PR.

## Valores esperados

As fixtures foram escritas a partir das tabelas A a D e I de [fixtures.md](../contracts/fixtures.md) e da "Regra do tapete" da spec, antes do código. Os testes falharam primeiro, por falta dos módulos. **Nenhum valor esperado foi mudado.**

Cinco erros foram plantados no código, um por vez, para conferir os testes. Quatro foram pegos. O quinto, tirar a condição "o outro não é tapete", passou despercebido: faltava o caso de dois tapetes de espessuras diferentes, que o FR-037 já define como conflito. O caso foi acrescentado e agora pega o erro.

A fixture "objeto com o topo na altura do topo do tapete" usa uma mesa mais baixa que o mínimo do catálogo: com as faixas atuais, o tapete tem até 50 mm, e nenhum outro tipo tem menos de 100 mm.

## Desempenho

[performance.md](./performance.md): K1 com p95 de 3,20 ms (meta de 16) e K2 com 24,29 ms (meta de 100). As duas ainda sem paredes, vãos e limites da casa.

## Fica para as próximas etapas

- A tela, a validade do resultado e a origem da casa analisada (SEC-001): etapa 006.1.
- Paredes, vãos, limites da casa e altura: etapa 006.2.
- Quem mostrar o relatório precisa dizer o que ainda não é conferido (G-02).
