# Validação: etapa 006.2 (PR 3)

Etapa encerrada em 2026-12-25, com a T073 fechada a pedido do responsável. As Phases 8, 9 e 10 já estão na `main` (PRs 75, 76 e
77). A Phase 11 entra pelo PR seguinte, com o merge autorizado pelo responsável quando a CI passar.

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

## Phase 10: móveis fora da casa (T064 a T067, e T081)

- **Portões**, em 2026-12-23: formatação, lint, tipos, testes de unidade e build passam.
- **E2E completa** (Chromium, local): 371 de 382, com a máquina muito carregada (carga média de até 33). As 11 falhas são
  de tempo esgotado. Em rodadas menores, todas passaram, mas nenhuma rodada completa ficou verde nesta máquina.
- **É carga, e não a mudança**: cinco desses testes de cena e histórico, um por vez e alternando as versões, passam nas
  duas com durações parecidas (os cinco somados: 2,9 e 2,6 min aqui, 2,7 e 2,0 min na `main`).
- **Custo da análise** (K1, 200 móveis, máquina carregada): mediana de 21 a 23 ms aqui e de 15 a 18 ms na `main`. O K2 não
  mudou. A mesma máquina dá no K2 da `main` o triplo do tempo registrado em performance.md, então estes números não
  servem para o SC-014: a medição oficial é da T072.
- **Benchmark**: o K2 falhava desde a Phase 8, por esperar 19.900 resultados. São 20.100, com um K-04 por sofá. Corrigido.
- **Ordem do trabalho**: os testes de `bounds.test.ts` e os das frases foram escritos antes do código. O E2E, depois.
- **Tabelas G e H**: os quatro casos dão o esperado. Um caso meu, o do tapete em parte fora, estava errado (cruzava
  também a divisória) e foi trocado de lugar. Os valores das tabelas não mudaram.
- **Testes antigos**: os que põem móveis fora da casa de propósito (par em -5 m, limite de 100 m) passaram a ignorar o
  K-09 na conferência dos pares.
- **Decisão**: sem a forma do móvel, só se afirma o que o volume prova. Todo fora, K-09. Saindo em parte, o móvel entra
  em `unanalyzed`, sem K-08. O mesmo vale se faltar um ambiente ou uma parede na área.
- **Texto do K-08**: "… está em parte fora …" no lugar de "Parte do …", porque o nome do tipo pode ser feminino.
- **T081**: completa. A ressalva do G-02 saiu do resumo.
- **Não coberto**: os cenários 3 (painel com os ambientes ocupados, FR-073) e 4 da US-004 não têm E2E. O 4 é coberto pelo
  teste de unidade da casa em L, e o 3 depende do painel do objeto, de outra fase.
- **Falta**: as três verificações de design dos textos novos e o desempenho (T072, T073).

## Phase 11: altura e falta de contato (T068 a T073, e T078)

- **Portões**, em 2026-12-25: formatação, lint, tipos, testes de unidade e build passam.
- **E2E completa** (Chromium, local): 384 de 384, em 8,1 min. Inclui `spatial-height.spec.ts`, que não estava nas tarefas.
- **Ordem do trabalho**: os testes de `height.test.ts` e o código foram escritos juntos, sem rodar antes sem o código. O
  mesmo vale para as frases. O E2E veio depois da tela.
- **Tabelas D, F, I e J**: os casos de K-10 e K-11 dão os valores feitos à mão. Na casa mobiliada, zero conflitos, zero
  atenções e o K-11 do quadro. Nenhum valor de tabela mudou.
- **Testes antigos**: os de pares em `pairs.test.ts` e `vertical.test.ts` passaram a ignorar K-10 e K-11, que são de um
  objeto só.
- **Decisões**: o K-11 não é afirmado se algum elemento não pôde ser representado, e o objeto vai para `unanalyzed`. Sem a
  forma do móvel, vale o volume, que é maior. Uma sobreposição só de volumes, sem partes que se cruzem, não conta como
  sobreposição no K-11.
- **FR-104**: o aviso de medida não revisada vale para as paredes e os vãos citados, para todas as paredes no K-08 e no
  K-09 e para as paredes dos ambientes no K-10.
- **Hostis (T071)**: o pior caso é contado: 19.900 pares e um K-04 por objeto, sem repetição. O corpo não convexo continua
  em `house-solid.test.ts`, e a falha da análise inteira, em `check-state.test.ts`.
- **Desempenho (T072)**: SC-013 e SC-014 atingidos, com uma otimização no K4. Veja [performance.md](./performance.md).
- **Design (T073)**: veja [design-pr3.md](./design-pr3.md). O `docs/design-system.md` não mudou, porque não há componente,
  token nem estado novo.
