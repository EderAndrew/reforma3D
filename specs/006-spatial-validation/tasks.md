---
description: "Task list for SPEC-006 — Spatial Validation"
---

# Tasks: SPEC-006 — Spatial Validation

**Input**: Design documents from `specs/006-spatial-validation/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [delivery-stages.md](./delivery-stages.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: **obrigatórios** (Estratégia de Testes da spec e Constitution, Princípio IX). Em cada fase vêm **antes** do código e precisam falhar primeiro. Os valores são os de [contracts/fixtures.md](./contracts/fixtures.md), feitos à mão: nunca mudam para acompanhar o código.

**Organization**: as fases seguem as etapas 006.0 a 006.5 e os seis pull requests de [delivery-stages.md](./delivery-stages.md). US3, US5 e US8 têm mais de uma fase, porque partes delas dependem das paredes ou são P2.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: história atendida (US1 a US11 = US-001 a US-011)
- `PKG` = `packages/spatial-validation` · `HV` = `apps/web/features/house-viewer` · `E2E` = `apps/web/e2e` · `VAL` = `specs/006-spatial-validation/validation`
- `data-model.md` é a fonte das regras de cada campo, citadas como `Entidade.campo`. "R-NN" é uma decisão de `research.md`

## Regras para todas as tarefas

- **Estado do plano**: aprovado em 2026-12-22, com A-01 a A-07 e G-01 a G-15 de [plan.md](./plan.md). Cada PR começa com a própria autorização (G-08).
- `packages/geometry`, `packages/furniture`, `packages/editor` e `packages/renderer` **não mudam** (R-02). Se uma tarefa precisar disso, ela para e pede aprovação (FR-191).
- Nenhuma dependência nova, Web Worker ou índice espacial (NFR-007). `pnpm install` só para ligar o pacote ao workspace, sem mudar versões no lockfile.
- `MAX_OBJECTS` não muda. Uma meta não cumprida segue a V-01: registrar, achar a causa, propor e pedir aprovação.
- Autonomia, divergência de valores e o que pede autorização: G-08 a G-10 de [plan.md](./plan.md).
- Medições pelo método de [delivery-stages.md](./delivery-stages.md) (G-11, G-12).
- Os números das tarefas são estáveis: T078, T081 e T104 são executadas onde aparecem.
- Segurança, testes e documentação entram em cada PR, com os critérios de [delivery-stages.md](./delivery-stages.md).
- Cada PR entrega uma parte funcional, com CI verde (FR-190). Os comportamentos das SPECs 001 a 005 não mudam (FR-192).
- Teste anterior não muda de valor esperado, salvo os do aviso trocado (C-01). Não se desliga teste, afrouxa asserção nem aumenta tempo limite para passar.
- Nada de resultado, nome ou posição vai para console, rede, endereço ou armazenamento (SEC-008).
- Nenhum texto afirma que algo cabe, passa ou está seguro (FR-162), nem usa os termos do NFR-008.
- Mudança visual passa pelas três ferramentas de design do `CLAUDE.md`, com registro em `VAL`. O que não for conferido é registrado como não conferido.
- Depois dos E2E de uma tarefa, apagar `~/Library/Caches/ms-playwright`, `apps/web/test-results` e `apps/web/playwright-report`.
- Commit, push, PR e merge só com autorização.

---

## Phase 1: Setup (etapa 006.0, PR 1)

- [x] T001 Criar `PKG/package.json`, `PKG/tsconfig.json`, `PKG/src/tsconfig.json`, `PKG/vitest.config.ts` e `PKG/eslint.config.js` no molde de `packages/furniture`, com os subcaminhos de [spatial-validation-api.md](./contracts/spatial-validation-api.md) que a etapa 006.0 entrega e os scripts `lint`, `check-types`, `test` e `bench`; ligar com `pnpm install`
- [x] T002 Criar as barreiras em `packages/config/eslint/spatial-validation.js` e exportá-las em `packages/config/package.json`: só `@repo/geometry`, os subcaminhos `frame`, `shapes`, `object` e `catalog` de `@repo/furniture` e o próprio pacote; `@repo/furniture/fixtures` só em `PKG/src/fixtures.ts`, nos testes e no benchmark; sem `Date`, `Math.random`, `console` ou globais de navegador e Node (FR-005, R-01)
- [x] T003 [P] Escrever `PKG/tests/boundaries.test.ts` com amostras reprovadas em `PKG/tests/samples/`: React, `three`, `@repo/editor`, `@repo/renderer`, Zustand e `node:fs`; e `@repo/furniture/fixtures` fora de `PKG/src/fixtures.ts`
- [x] T004 [P] Escrever `docs/adr/0013-analise-espacial-derivada.md`: pacote próprio, tolerância própria de 1 mm, duas etapas, certeza separada de gravidade, resultado que nunca recusa nem é gravado (R-17, D-10)
- [x] T005 [P] Medir a abertura de `/visualizacao` na `main`, pelo método da SPEC-005, e registrar a base em `VAL/performance.md` (SC-016, V-04)

---

## Phase 2: Foundational — domínio (etapa 006.0, PR 1)

**Bloqueia todas as histórias.**

### Tests

- [x] T006 [P] Testes de `PKG/src/planar/overlap.test.ts`: `h` e `v` com sinal, distância real quando separados, cantos, giros de 0°, 45°, 90° e 359°, folgas da tabela B, sem arredondar (FR-020, FR-022, NFR-001, SC-002)
- [x] T007 [P] Testes de `PKG/src/planar/pieces.test.ts`: polígono convexo vira uma peça, não convexo vira peças com a mesma área, contorno de 400 vértices, e falha explícita quando a área não confere (R-03, V-02)
- [x] T008 [P] Testes de `PKG/src/solids/object-solid.test.ts`: volume igual ao de `frameOf`, partes iguais às de `shapeOf` na posição da casa, cilindro de 16 lados, falha de `shapeOf` deixa só o volume (FR-010, FR-011, FR-012, FR-015)
- [x] T009 [P] Testes de `PKG/src/report.test.ts`: identidade estável, ordem, sem repetição, contagem, possível nunca é conflito, identidades iguais em coleções diferentes (FR-100 a FR-103, FR-110 a FR-114, EC-62)

### Implementation

- [x] T010 Criar `PKG/src/limits.ts` com `SPATIAL_TOLERANCE_MM`, comentando o uso único e por que não reaproveita a do Geometry Core (FR-021, C-04)
- [x] T011 Implementar `PKG/src/planar/overlap.ts`: sobreposição, separação e distância entre peças convexas, com descarte pela caixa (R-04)
- [x] T012 Implementar `PKG/src/planar/pieces.ts`: divisão em peças convexas com conferência de área (R-03); regras em data-model.md: `Peça.polygon`
- [x] T013 Implementar `PKG/src/solids/object-solid.ts` sobre `frameOf` e `shapeOf`, guardado em `WeakMap` por objeto (R-10); regras em data-model.md: `ObjetoRepresentado.volume`, `ObjetoRepresentado.parts`, `Peça.baseMm` e `Peça.topMm`
- [x] T014 Criar os tipos em `PKG/src/report.ts`, pelas regras de data-model.md: `Relatório.status`, `Relatório.findings`, `Relatório.counts`, `Relatório.unanalyzed`, `Resultado.key`, `Resultado.category`, `Resultado.severity`, `Resultado.certainty`, `Resultado.elements`, `Resultado.measures` e `Resultado.place`; e a ordenação sem idioma do navegador (NFR-002)

---

## Phase 3: User Story 1 — Conflitos entre móveis, no domínio (P1) (etapa 006.0, PR 1)

**Goal**: relação entre cada par de objetos, com altura e regra do tapete.

**Independent Test**: tabelas B, A/C e D/I de fixtures.md, sem navegador.

### Tests

- [x] T015 [US1] Criar `PKG/src/fixtures.ts` com os casos A, B, C, D e I de fixtures.md, sem K-10 nem K-11, e as doze linhas da "Regra do tapete" da spec, com os valores esperados
- [x] T016 [P] [US1] Testes de `PKG/src/checks/pairs.test.ts` contra T015: K-01, K-02 com falha simulada, K-03, contato, "sem colisão entre as partes" (FR-016, FR-030 a FR-037, SC-004, EC-01 a EC-16, EC-19, EC-70, EC-71, EC-74, EC-75, EC-77, EC-78)
- [x] T017 [P] [US5] Testes de `PKG/src/checks/vertical.test.ts`: televisão a 550 e a 400, armário a 1.500 sobre outro, planta na mesa (FR-040, EC-10)
- [x] T018 [P] [US1] Propriedades em `PKG/tests/properties.test.ts`: simetria, sem repetição, listas embaralhadas, casa movida e girada, partes nunca acusam o que os volumes descartam, entrada congelada intacta (NFR-002, NFR-003, SC-010); coordenadas extremas e 200 objetos coincidentes, com 19.900 pares contados (SEC-003, SEC-005)
- [x] T019 [P] [US9] Testes de `PKG/src/same-input.test.ts`: cor, nome, cota, origem e confirmação dão `true`; cada operação de objeto e de geometria dá `false` (FR-120, FR-121, C-07)

### Implementation

- [x] T020 [US1] Implementar `PKG/src/checks/pairs.ts`: volumes, partes, regra do tapete e medidas `separation` e `sharedHeight` (FR-031 a FR-037)
- [x] T021 [US1] Implementar `analyzeSpace` em `PKG/src/analyze.ts`, recebendo `Entrada.project`, `Entrada.analysis` e `Entrada.objects` de data-model.md, com falha isolada por elemento e nenhum valor não finito (FR-004, FR-006, FR-181, SEC-005)
- [x] T022 [US9] Implementar `sameSpatialInput` em `PKG/src/same-input.ts`: na dúvida, `false` (R-11); reexportar por `PKG/src/analyze.ts`, como pede o contrato
- [x] T023 [US1] Criar `PKG/README.md` com exemplo executado e os testes `PKG/tests/readme-example.test.ts` e `PKG/tests/public-contract.test.ts`
- [x] T024 [US1] Criar `PKG/bench/analyze.bench.ts` com K1 e K2 e registrar mediana, p95 e máximo em `VAL/performance.md` (SC-014); anotar que medem só a análise. K1 acima de 16 ms para a entrega (G-05)
- [x] T025 Encerrar a etapa 006.0: todos os portões e o E2E completo, para mostrar que o app não mudou, em `VAL/stage-0.md`; atualizar `SECURITY.md`, `docs/architecture.md`, `PKG/README.md` com o que o PR criou; pedir autorização para o **PR 1**

---

## Phase 4: User Story 9 — Resultados que acompanham a edição (P1) (etapa 006.1, PR 2)

**Goal**: o relatório certo para a casa atual, ou o aviso de que ele não está pronto. **Bloqueia as fases de tela.**

**Independent Test**: criar, resolver, desfazer e refazer um conflito, e conferir que o arraste não analisa.

### Tests

- [x] T026 [P] [US9] Testes de `HV/editor/spatial/check-state.test.ts`: transições da "Situação na tela" de data-model.md, relatório de entrada antiga nunca é `ready`, troca de casa, falha e nova tentativa (SEC-009, FR-123, FR-126, FR-180 a FR-183, EC-45, EC-46, EC-64, EC-65)
- [x] T027 [P] [US9] Testes de sequências geradas em `HV/editor/spatial/sequences.test.ts`: depois de cada operação, desfazer e refazer, o relatório é o de uma análise nova do estado atual (SC-011, FR-124)
- [x] T028 [P] [US9] E2E `E2E/spatial-lifecycle.spec.ts`: US-009, cenários 1, 4 e 5; zero análises em cor, nome, seleção, câmera, zoom, ocultação, arraste, cancelamento e recusa (SC-012, EC-42 a EC-44, EC-47, EC-50, EC-51)

### Implementation

- [x] T029 [US9] Acrescentar `@repo/spatial-validation` a `apps/web/package.json` e implementar a situação pura em `HV/editor/spatial/check-state.ts`: relatório guardado com a entrada que o gerou (R-11)
- [x] T030 [US9] Implementar o hook `HV/editor/spatial/use-spatial-check.ts`: pacote carregado depois da primeira pintura, tarefa própria depois de cada confirmação, nada durante arraste ou prévia, nada no console, só com a casa que saiu de `openHouse` ou `proposeEdit` (SEC-001, FR-122, FR-125)
- [x] T031 [US9] Implementar `HV/editor/spatial/spatial-announcer.tsx`: região própria, 1 s depois da última alteração, só se conflitos ou atenções mudaram, com teste ao lado (NFR-014, R-16)
- [x] T032 [US9] Implementar `HV/editor/spatial/spatial-summary.tsx` com todos os textos de situação de [ui-spatial.md](./contracts/ui-spatial.md) e os atributos `data-` para teste (EC-69, FR-131, FR-138, FR-163, SC-023); no PR 2, a ressalva do G-02 em todo resumo
- [x] T033 [US9] Encaixar o resumo em `HV/editor/house-editor.tsx`: topo da coluna da direita, fora da rolagem, em `wide`; abaixo da cena nas demais (A-04, R-12); ampliar `E2E/editor-layout.spec.ts` para conferir que ele está visível nos tamanhos já testados

---

## Phase 5: User Story 8 — Consultar resultados, parte 1 (P1) (etapa 006.1, PR 2)

**Goal**: ler cada resultado e chegar aos elementos sem olhar a cena.

**Independent Test**: com dois conflitos, abrir um e selecionar um móvel só com o teclado.

### Tests

- [x] T034 [P] [US8] Testes de `HV/editor/spatial/finding-texts.test.ts`: frases de K-01 a K-03, nome entre aspas com o tipo, nome longo cortado, medida padrão ou não revisada dita no detalhe (FR-017, FR-104, SEC-007, SEC-012, EC-68, EC-76)
- [x] T035 [P] [US8] Ampliar `HV/editor/furniture/no-fit-claims.test.ts` para os textos novos e os termos proibidos do NFR-008 (FR-091, FR-162, SC-018)
- [x] T036 [P] [US8] E2E `E2E/spatial-results.spec.ts`: US-008, cenários 1, 2, 4 e 6, e US-001, cenários 1, 3 e 4; teclado, 360 px, foco quando o resultado some (FR-133, NFR-004, NFR-010 a NFR-013, NFR-015, SC-017, SC-019)
- [x] T037 [P] [US8] E2E `E2E/spatial-many.spec.ts`: 200 objetos no mesmo ponto, total exato, 50 itens por vez e tela que responde (FR-136, SEC-004, SC-020, EC-60)

### Implementation

- [x] T038 [US8] Implementar `HV/editor/spatial/finding-texts.ts`, lendo nomes e origem das medidas da casa atual
- [x] T039 [US8] Implementar `HV/editor/spatial/finding-list.tsx`: título e quantidade por categoria, `EstadoDaTela.shownCount` de data-model.md, informações recolhidas (R-13)
- [x] T040 [US8] Implementar `HV/editor/spatial/finding-detail.tsx`: um aberto por vez, por `EstadoDaTela.openKey` de data-model.md, e um botão de seleção por elemento, pela seleção que já existe (FR-132, FR-133)
- [x] T041 [US8] Encaixar a seção "Conferência do espaço" no painel de `HV/editor/house-editor.tsx` e ligar "Ver a conferência" ao título dela (FR-130)

---

## Phase 6: User Stories 7, 10 e 11 — Limites do que é dito, liberdade e integridade (P1) (etapa 006.1, PR 2)

**Independent Test**: numa casa com conflitos, repetir as operações das SPECs 004 e 005 e comparar o armazenamento byte a byte.

### Tests

- [x] T042 [US7] Conferir em `E2E/spatial-results.spec.ts` que "O que não é conferido" está visível em casa com e sem conflitos, cita a circulação e, neste PR, também paredes, vãos e limites (FR-090, FR-161)
- [x] T043 [P] [US10] E2E `E2E/spatial-freedom.spec.ts`: posição com conflito aceita e gravada, recusas iguais às de hoje, nenhum passo novo no histórico (FR-001 a FR-003, SC-009, SC-021)
- [x] T044 [P] [US11] E2E `E2E/spatial-storage.spec.ts`: gravações e arquivos das versões 1 e 2 abertos e consultados com o armazenamento igual, importação com conflitos aceita, falha simulada sem afetar edição, gravação e exportação, nada em console, rede ou endereço, CSP sem exceção nova (FR-170, FR-171, FR-182, SEC-006, SEC-008, SEC-010, SC-022, SC-023)

### Implementation

- [x] T045 [US7] Implementar `HV/editor/spatial/not-checked.tsx` com a lista do que não é conferido em cada PR
- [x] T046 [US7] Trocar o aviso em `HV/editor/furniture/object-texts.ts` pela forma curta do FR-164 e atualizar só os testes do texto antigo em `HV/editor/furniture/object-texts.test.ts`, `HV/editor/furniture/no-fit-claims.test.ts`, `E2E/furniture-select.spec.ts` e `E2E/furniture-insert.spec.ts` (C-01)
- [x] T047 Fazer as três verificações de design do resumo e da lista e registrar em `VAL/design-pr2.md`
- [x] T048 Medir abertura e operação com 200 objetos e a análise ligada, comparar com T005 e registrar em `VAL/performance.md` (SC-013, SC-016); repetir com CPU 4×, à parte e com ambiente, versão do navegador, cenários e método (G-06)
- [x] T049 Encerrar a etapa 006.1: todos os portões e a suíte E2E completa em `VAL/stage-1.md`; atualizar `SECURITY.md`, `docs/architecture.md`, `docs/design-system.md` e `PKG/README.md` com o que o PR criou; pedir autorização para o **PR 2**

---

## Phase 7: Foundational — a casa em peças (etapa 006.2, PR 3)

**Bloqueia US2, US3, US4 e o resto da US5.**

- [x] T050 [P] Testes de `PKG/src/solids/house-solid.test.ts`: parede menos vãos, peitoril, verga, base elevada, parede compartilhada uma vez, divisória, diagonal, corpo não convexo, limite virtual ausente (FR-013, FR-014, EC-20 a EC-26, EC-31, EC-72)
- [x] T051 [P] Testes de `PKG/src/planar/escape.test.ts`: "quanto afastar" com e sem vão, corpo não convexo, e a propriedade de que a medida separa e 0,1 mm a menos não separa (R-05, D-03)
- [x] T052 [P] Testes de `PKG/src/planar/contact.test.ts`: vertical, lateral, canto, aresta, quadro na face da parede, giros da spec, e lados criados pela divisão que não contam (FR-023, FR-024, EC-17, EC-78, EC-84 a EC-87, R-07)
- [x] T053 Implementar `PKG/src/solids/house-solid.ts`: peças por parede, vãos e lados do contorno, guardados em `WeakMap` por análise (R-05, R-10); regras em data-model.md: `ParedeSólida.pieces`, `ParedeSólida.sides`, `Vão.pieces` e `Vão.widthMm`
- [x] T054 Implementar `PKG/src/planar/escape.ts`, juntando antes os trechos vizinhos sem folga (R-05)
- [x] T055 Implementar `PKG/src/planar/contact.ts` (R-07)

---

## Phase 8: User Story 2 — Conflitos com paredes (P1) (etapa 006.2, PR 3)

**Independent Test**: tabela E de fixtures.md.

- [x] T056 [US2] Acrescentar os casos E a `PKG/src/fixtures.ts`, com a casa de parede diagonal, a de base elevada e uma com corpo não convexo
- [x] T057 [P] [US2] Testes de `PKG/src/checks/walls.test.ts`: um K-04 por objeto, cada parede uma vez, K-02 com parede (FR-050, FR-051, SC-005); e um móvel que cruza a emenda de duas peças em mais que τ no total, mas não em cada uma (R-03)
- [x] T058 [US2] Implementar `PKG/src/checks/walls.ts` e ligar a `PKG/src/analyze.ts`; quando peças da mesma parede são tocadas e nenhuma passa de τ sozinha, decidir pelo deslocamento para fora da união, de `PKG/src/planar/escape.ts` (R-03); frases do K-04 e do K-02 com parede em `HV/editor/spatial/finding-texts.ts`, com teste
- [x] T059 [US2] E2E `E2E/spatial-walls.spec.ts`: US-002, cenários 1 a 5, e US-009, cenários 2 e 3; ocultar a parede não muda nada (FR-052, EC-40, EC-48)

---

## Phase 9: User Story 3 — Vãos ocupados, parte 1 (P1) (etapa 006.2, PR 3)

**Independent Test**: tabela F de fixtures.md, menos as linhas de frente da porta.

- [x] T060 [US3] Acrescentar os casos F a `PKG/src/fixtures.ts`
- [x] T061 [P] [US3] Testes de `PKG/src/checks/openings.test.ts`: K-05 em parte e por inteiro, um por vão, K-06, K-12, verga e peitoril (FR-060 a FR-064, EC-27 a EC-31, EC-34, SC-006)
- [x] T062 [US3] Implementar `PKG/src/checks/openings.ts` com a largura livre do R-08 e ligar a `PKG/src/analyze.ts`; frases de K-05, K-06 e K-12 em `HV/editor/spatial/finding-texts.ts`, com teste
- [x] T063 [US3] E2E `E2E/spatial-openings.spec.ts`: US-003, cenários 1 a 4, e mover uma porta sobre um móvel (EC-41)

---

## Phase 10: User Story 4 — Objetos fora da casa (P1) (etapa 006.2, PR 3)

**Independent Test**: tabela G/H de fixtures.md.

- [x] T064 [US4] Acrescentar os casos G e H a `PKG/src/fixtures.ts`, com a casa em L
- [x] T065 [P] [US4] Testes de `PKG/src/checks/bounds.test.ts`: dentro, parte fora, fora, casa em L com os cantos dentro, sem ambientes, emendas entre peças, espaço não declarado (FR-070 a FR-077, EC-32 a EC-37, EC-73, EC-82, SC-007)
- [x] T066 [US4] Implementar `PKG/src/planar/outside.ts` com a parada antecipada e `PKG/src/checks/bounds.ts` com K-08, K-09 e ambientes ocupados (R-06), e ligar a `PKG/src/analyze.ts`; criar `Relatório.limits` e seguir `ÁreaDaCasa.pieces`, as duas de data-model.md; frases de K-08 e K-09 em `HV/editor/spatial/finding-texts.ts`, com teste
- [x] T067 [US4] E2E `E2E/spatial-bounds.spec.ts`: US-004, cenários 1 e 2, com "Levar para o ambiente…" ainda disponível

---

## Phase 11: User Story 5 — Altura e falta de contato (P1) (etapa 006.2, PR 3)

**Independent Test**: guarda-roupa de 2.750 e quadro solto da tabela D/I.

- [x] T068 [P] [US5] Testes de `PKG/src/checks/height.test.ts`: K-10 pela parede mais alta dos ambientes ocupados, K-11 só sem contato com área e sem sobreposição (FR-042, FR-043, EC-18, EC-38)
- [x] T069 [US5] Implementar `PKG/src/checks/height.ts` e ligar a `PKG/src/analyze.ts`; frases de K-10 e K-11 em `HV/editor/spatial/finding-texts.ts`, com teste
- [x] T078 [US8] Conferir em `HV/editor/spatial/finding-texts.test.ts` que toda categoria até o K-12, menos o K-07, tem frase; incluir o aviso de medida da parede ou da abertura não revisada (FR-104) e passar as frases por `HV/editor/furniture/no-fit-claims.test.ts` (FR-162)
- [x] T081 [US8] Tirar paredes, vãos e limites da lista de não conferidos em `HV/editor/spatial/not-checked.tsx` e a ressalva do G-02 do resumo, em `HV/editor/spatial/spatial-summary.tsx`; atualizar junto o que a T042 confere, porque o requisito muda neste PR. As paredes já saíram na Phase 8, com a ressalva trocada por "Portas, janelas e limites da casa ainda não são conferidos." Os vãos saíram na Phase 9, com a ressalva trocada por "Os limites da casa ainda não são conferidos." Os limites saíram na Phase 10, e a ressalva deixou de existir: os textos ficam em `spatial-texts.ts`.
- [x] T070 [US5] Conferir a casa mobiliada (fixture J) em `PKG/tests/furnished-house.test.ts`: zero conflitos, zero atenções e um K-11 (SC-001, SC-003)
- [x] T071 [US11] Testes hostis em `PKG/tests/hostile.test.ts`: fixture L, coordenadas extremas, identidades iguais; e o teto do SEC-003 contado, e não cronometrado: até 19.900 pares e, no pior caso, resultados na quantidade que as identidades permitem (SEC-002, SEC-003, SEC-005, EC-37, EC-61 a EC-63, EC-66)
- [x] T072 Acrescentar K3, K4 e K5 a `PKG/bench/analyze.bench.ts` e registrar em `VAL/performance.md`; acima da meta, seguir a V-01 (SC-014, SEC-013); medir de novo na tela a operação com 200 objetos, sem e com CPU 4×. K1 acima de 16 ms para a entrega (G-05, G-06)
- [x] T073 Encerrar a etapa 006.2: as três verificações de design dos textos novos em `VAL/design-pr3.md`; portões e E2E completo em `VAL/stage-2.md`; atualizar `SECURITY.md`, `docs/architecture.md`, `docs/design-system.md` e `PKG/README.md` com o que o PR criou; pedir autorização para o **PR 3**; commits por paredes, vãos, limites e altura (G-14)

---

## Phase 12: User Story 8 — Painel e destaque, parte 2 (P1) (etapa 006.3, PR 4)

**Goal**: ver no painel e na cena o que envolve um elemento.

**Independent Test**: abrir um K-04 e conferir traço, seleção e câmera.

### Tests

- [x] T074 [P] [US8] Testes de `PKG/src/relations.test.ts`: encostados com o lado, volumes que se cruzam sem partes, ambientes ocupados (FR-032, FR-073, FR-083)
- [x] T075 [P] [US8] Testes de `HV/scene/finding-highlight-geometry.test.ts`: arestas de todos os elementos em uma geometria, parede oculta na marca do piso (R-15, FR-153)
- [x] T076 [P] [US8] E2E `E2E/spatial-highlight.spec.ts`: US-008, cenários 3 e 5; US-001, cenário 2; US-004, cenário 3; US-005, cenário 1, no painel, e cenário 4; traço junto com seleção, cor intacta, elemento em movimento sem traço, falha da cena sem afetar a lista (FR-122, FR-150 a FR-153, FR-184, EC-49, EC-67)

### Implementation

- [x] T077 [US8] Implementar `relationsOf` em `PKG/src/relations.ts`, exportar o subcaminho e atualizar `PKG/tests/public-contract.test.ts`
- [x] T079 [US8] Implementar `HV/editor/spatial/element-findings.tsx` e encaixá-lo em `HV/editor/selection-panel.tsx`: resultados do elemento, com o limite de 50, contatos ditos só como "encostado", ambientes ocupados e a abertura da folha não conferida (FR-041, FR-064, FR-134)
- [x] T080 [US8] Implementar `HV/scene/finding-highlight-geometry.ts` e `HV/scene/finding-highlight.tsx`: tracejado duplo com no máximo 2 chamadas de desenho e liberação de recursos, e ligá-lo em `HV/scene/house-model.tsx` (NFR-016, FR-152)
- [x] T082 Fazer as três verificações de design, com contraste do traço em navegador com GPU, e registrar em `VAL/design-pr4.md`; medir o quadro do arraste e as chamadas de desenho com o traço, sem e com CPU 4×, em `VAL/performance.md`
- [x] T083 Encerrar a etapa 006.3: portões e E2E completo em `VAL/stage-3.md`; atualizar `SECURITY.md`, `docs/architecture.md`, `docs/design-system.md` e `PKG/README.md` com o que o PR criou; pedir autorização para o **PR 4**; entregar com o PR o roteiro da sessão, as tarefas do participante, os critérios e o formulário, em `VAL/session.md`, e perguntar a data (G-15)

---

## Checkpoint de usabilidade (depois do PR 4, antes do PR 5)

- [ ] T104 Registrar em `VAL/session.md` só o que o responsável relatar da sessão que conduzir, com evidências separadas para as SPECs 005 e 006 (G-15). Sem participante, registrar como pendente (SC-024, P-21). O que ela revelar vira proposta para aprovação, sem mudar requisito nem prioridade (G-07)

---

## Phase 13: User Story 6 — Distâncias em volta do móvel (P2) (etapa 006.4, PR 5)

**Independent Test**: sofá em (3000, 1900): 1450, 3750, 1900 e 2000.

- [x] T084 [P] [US6] Testes de `PKG/src/distances.test.ts` contra a tabela "Distâncias" de fixtures.md: tapete, limite virtual e vão não contam, face cruzada dá zero, nada até o limite da casa, objeto fora sem distâncias (FR-080 a FR-085, EC-07, EC-81, SC-008)
- [x] T085 [US6] Implementar `distancesAround` em `PKG/src/distances.ts` e exportar o subcaminho (R-09)
- [x] T086 [US6] Implementar `HV/editor/spatial/space-around.tsx` no painel do objeto, com o sentido em palavras e metros pelas regras da SPEC-004 (FR-081, FR-082); passar os textos por `HV/editor/furniture/no-fit-claims.test.ts` (FR-162)
- [x] T087 [US6] E2E `E2E/spatial-distances.spec.ts`: US-006, cenários 1 a 3

---

## Phase 14: User Story 3 — Frente da porta, parte 2 (P2) (etapa 006.4, PR 5)

**Independent Test**: armário a 50 mm da porta do quarto, com e sem 0,60 m pedidos.

- [x] T088 [P] [US3] Acrescentar a `PKG/src/distances.test.ts` os dois lados da porta, a porta da rua, o corredor estreito e o K-07 (FR-065 a FR-067, EC-79, EC-80, A-05)
- [x] T089 [P] [US3] Testes de `HV/editor/spatial/requested-distance.test.ts`: `EstadoDaTela.requestedMm` de data-model.md, vazio, inválidos e valor anterior mantido (FR-068, EC-83)
- [x] T090 [US3] Implementar `distancesInFrontOf` e `doorFindings` em `PKG/src/distances.ts`, com `MIN_REQUESTED_MM` e `MAX_REQUESTED_MM` em `PKG/src/limits.ts`
- [x] T091 [US3] Implementar `HV/editor/spatial/requested-distance.tsx` com `parseMeters`, fora da store do editor, e juntar os K-07 ao relatório sem refazer a análise (FR-069, R-14); regras em data-model.md: `EstadoDaTela.requestedMm`
- [x] T092 [US3] Mostrar a distância de cada lado no painel da porta em `HV/editor/spatial/element-findings.tsx` e a frase do K-07 em `HV/editor/spatial/finding-texts.ts`; passar os textos por `HV/editor/furniture/no-fit-claims.test.ts` (FR-162)
- [x] T093 [US3] E2E `E2E/spatial-doors.spec.ts`: US-003, cenários 5 e 6; desfazer mantém o valor; recarregar e trocar de casa o descartam, sem gravação (EC-88, SC-022)

---

## Phase 15: User Story 8 — Filtros e navegação, parte 3 (P2) (etapa 006.4, PR 5)

**Independent Test**: filtrar por ambiente e percorrer com "Próximo" e "Anterior" só com o teclado.

- [x] T094 [P] [US8] Testes de `HV/editor/spatial/finding-filters.test.ts`: gravidade e ambiente, total sem filtro preservado, volta a 50 (FR-135, FR-137)
- [x] T095 [US8] Implementar `HV/editor/spatial/finding-filters.ts` e os controles em `HV/editor/spatial/finding-list.tsx`; regras em data-model.md: `EstadoDaTela.filters` e `EstadoDaTela.shownCount`
- [x] T096 [US8] Acrescentar a `E2E/spatial-results.spec.ts` o cenário 7 da US-008
- [x] T097 [US7] Trocar o aviso em `HV/editor/furniture/object-texts.ts` pelo texto completo do FR-160 e atualizar os testes dele
- [x] T098 Fazer as três verificações de design e registrar em `VAL/design-pr5.md`; medir a operação com distâncias ligadas, sem e com CPU 4×, em `VAL/performance.md`
- [x] T099 Encerrar a etapa 006.4: portões e E2E completo em `VAL/stage-4.md`; atualizar `SECURITY.md`, `docs/architecture.md`, `docs/design-system.md` e `PKG/README.md` com o que o PR criou; pedir autorização para o **PR 5**

---

## Phase 16: Polish & convergência (etapa 006.5, PR 6)

- [x] T100 Medir na tela, com 200 objetos: operação até desenho e resultados, quadro do arraste, abertura e tarefas longas, em `VAL/performance.md` (SC-013, SC-015, SC-016, NFR-005); repetir com CPU 4×, à parte (G-06)
- [x] T101 E2E `E2E/spatial-memory.spec.ts`: 100 alterações com um resultado aberto e recursos de volta ao início (NFR-006, SC-025)
- [x] T102 [P] Revisar em `SECURITY.md` se todas as ameaças do R-18 têm controle e teste, e registrar os riscos residuais (SEC-011, V-05)
- [x] T103 [P] Revisar `docs/architecture.md`, `docs/design-system.md` e `PKG/README.md` contra o que foi entregue, e atualizar `CLAUDE.md`
- [x] T105 Rodar o [quickstart.md](./quickstart.md) inteiro em navegador com GPU e registrar em `VAL/quickstart.md`, com as pendências do V-06: Firefox, Safari, Edge e toque reais
- [x] T106 Rodar format, lint, tipos, testes, build, E2E, `pnpm run audit` e `pnpm licenses:check`, com a saída em `VAL/stage-5.md`
- [x] T107 Escrever `VAL/traceability.md`: cada FR, SEC, NFR e SC com teste, evidência ou pendência; conferir também FR-190 a FR-192 e NFR-007, que valem para todas as tarefas; registrar em separado o que foi concluído, verificado, está pendente, é limitação e é risco (G-13)
- [x] T108 Rodar `/speckit-converge`, resolver os achados, pedir autorização para o **PR 6** e a aprovação formal do responsável

---

## Dependencies & Execution Order

```text
Phases 1–3 (domínio) ─► [PR 1] ─► 4 (US9) ─► 5 (US8) ─► 6 (US7, US10, US11) ─► [PR 2]
  ─► 7 (casa em peças) ─► 8 (US2) · 9 (US3) · 10 (US4) ─► 11 (US5) ─► [PR 3]
  ─► 12 (US8) ─► [PR 4] ─► sessão (T104) ─► 13 (US6) ─► 14 (US3) ─► 15 (US8) ─► [PR 5]
  ─► 16 ─► [PR 6]
```

- **Phase 4** bloqueia as telas: sem ela não há relatório atual.
- **Phases 8, 9 e 10** dependem só da 7. As implementações se ligam ao mesmo `analyze.ts`, e por isso entram uma de cada vez.
- **Phase 11** usa os ambientes ocupados da 10 (K-10) e o contato da 7 (K-11).
- **Phase 14** estende o arquivo de distâncias da 13.
- Cada PR começa depois do merge do anterior.
- A sessão (T104) não bloqueia o PR 5 se não houver participante.

## Parallel Opportunities

- **Phase 1**: T003 a T005. **Phase 2**: T006 a T009. **Phase 3**: T016 a T019, depois da T015.
- **Phase 4**: T026 a T028. **Phase 5**: T034 a T037. **Phase 6**: T043 e T044; T042 depois da T036, no mesmo arquivo.
- **Phase 7**: T050 a T052. **Phases 8 a 10**: os testes T057, T061 e T065; cada um depois da sua fixture (T056, T060, T064), que são o mesmo arquivo.
- **Phase 12**: T074 a T076. **Phase 14**: T088 e T089. **Phase 16**: T102 e T103.

Exemplo, Phase 2:

```text
Juntas: T006 overlap.test.ts · T007 pieces.test.ts · T008 object-solid.test.ts · T009 report.test.ts
Depois: T010 → T011 · T012 → T013 → T014
```

## Implementation Strategy

- **MVP**: PRs 1 e 2, as Phases 1 a 6. A US1 sozinha não chega à pessoa: o fluxo vertical mínimo da spec é US1, US5 entre móveis, US8 e US9.
- **PRs 3 e 4**: completam o que é P1. **PR 5**: P2. **PR 6**: medições e fechamento.
- Medir desde a T024, e não só no fim: o caso K4 tem pouca folga no protótipo.

---

## Phase 17: Convergence

- [x] T109 Dar, no detalhe do resultado, um controle de seleção a cada elemento envolvido, também a paredes, portas, passagens e janelas, com o nome do elemento per FR-133, NFR-013, contracts/ui-spatial.md § Lista e detalhe (partial)
- [x] T110 Mostrar como "em espera" os resultados do móvel que está sendo arrastado, na lista e no painel per FR-122, US-009/AC4, data-model.md § Situação na tela (partial)
