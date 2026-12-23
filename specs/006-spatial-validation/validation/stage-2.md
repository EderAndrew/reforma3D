# Validação: etapa 006.2 (PR 3)

Em andamento. A T073 encerra a etapa e completa este arquivo.

## Phase 8: conflitos com paredes (T056 a T059)

- **Portões**, em 2026-12-23: formatação, lint, tipos, testes de unidade e build passam.
- **E2E completa** (Chromium, local): 372 de 375. Falharam `editor-history.spec.ts:61` e as duas de "100 inserções e
  remoções" (`visualization-lifecycle.spec.ts:164`), as mesmas de [stage-0.md](./stage-0.md). Repetidas duas vezes cada em
  paralelo, falharam de novo. Só os três testes, sem repetição em paralelo, passam nas duas versões: 3,3 e 3,7 min com esta
  fase, 3,2 e 3,3 min na `main`.
- **Ordem do trabalho**: os testes de `walls.test.ts` foram vistos falhando antes, por falta do módulo. Os textos e os
  testes deles foram escritos juntos, e o E2E, depois da tela.
- **Textos do resumo**: "Paredes e portas ainda não são conferidas" ficou falso com esta fase. Parte da T081 foi
  adiantada: a ressalva cita portas, janelas e limites, e a lista do que não é conferido perdeu as paredes.
- **Móveis de testes antigos**: alguns ficavam em cima de paredes da Casa F, em `pairs.test.ts` e
  `spatial-results.spec.ts`, e foram movidos. Nenhum valor esperado das tabelas mudou.
- **Falta**: as três verificações de design dos textos novos e o desempenho com paredes (T072, T073).

## Phase 9: vãos ocupados, parte 1 (T060 a T063)

- **Portões**, em 2026-12-23: formatação, lint, tipos, testes de unidade e build passam.
- **E2E completa** (Chromium, local): 380 de 380, em 11,1 min. As três que falharam na Phase 8 passaram.
- **Ordem do trabalho**: os testes de `openings.test.ts` e os das frases foram vistos falhando antes do código. O E2E foi
  escrito depois da tela.
- **Tabela F**: as sete linhas desta parte dão os valores feitos à mão. O K-11 do tapete a 200 mm do chão ainda não é
  conferido, porque a categoria chega em outra fase. As duas linhas da frente da porta também ficam para depois.
- **Casos além da tabela**: verga (EC-28), móvel que atravessa a porta (EC-29), partes que não podem ser comparadas e
  porta movida sobre um móvel (EC-41).
- **Textos do resumo**: outra parte da T081 foi adiantada. A ressalva agora cita só os limites da casa, e a lista do que
  não é conferido perdeu portas, passagens e janelas. "Abertura de portas e janelas" continua nela (FR-064).
- **Falta**: as três verificações de design dos textos novos e o desempenho com vãos (T072, T073).
