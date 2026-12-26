---
description: "Task list for SPEC-007 — Materials & Budget Engine"
---

# Tasks: SPEC-007 — Materials & Budget Engine

**Input**: Design documents from `specs/007-materials-budget-engine/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [delivery-stages.md](./delivery-stages.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: **obrigatórios** (Estratégia de Testes da spec e Constitution, Princípio IX). Em cada fase vêm **antes** do código e precisam falhar primeiro. Os valores são os de [contracts/fixtures.md](./contracts/fixtures.md), congelados em 2026-12-26: nunca mudam para acompanhar o código.

**Organization**: as fases seguem as etapas 007.0 a 007.6 e os sete pull requests de [delivery-stages.md](./delivery-stages.md). O teste curto vem depois do PR 3. US2, US3, US5, US6 e US7 têm mais de uma fase: o cálculo e a gravação vêm antes da tela, e o revestimento é P2.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: história atendida (US1 a US13 = US-001 a US-013; US-012 está na US6)
- `PKG` = `packages/materials-budget` · `ED` = `packages/editor` · `HV` = `apps/web/features/house-viewer` · `BUD` = `apps/web/features/house-viewer/editor/budget` · `E2E` = `apps/web/e2e` · `PERF` = `apps/web/perf` · `VAL` = `specs/007-materials-budget-engine/validation`
- `data-model.md` é a fonte das regras de cada campo, citadas como `Entidade.campo`. "R-NN" é uma decisão de `research.md`

## Regras para todas as tarefas

- **Estado do plano**: aprovado em 2026-12-26, com A-01 a A-11 e G-01 a G-27 de [plan.md](./plan.md). Cada PR é funcional, com CI verde (FR-190), começa com a própria autorização e para antes do merge (G-12).
- `packages/geometry`, `packages/furniture`, `packages/spatial-validation` e `packages/renderer` **não mudam**. `ED` muda só no que está em [editor-budget.md](./contracts/editor-budget.md) e [house-file-v3.md](./contracts/house-file-v3.md). Precisou de mais: parar e pedir aprovação (FR-191).
- Nenhuma dependência nova, cache, worker ou atualização parcial (G-01). `pnpm install` só para ligar o pacote ao workspace.
- Limites anteriores não mudam. Meta não cumprida: registrar, achar a causa, propor e pedir aprovação.
- Valor esperado divergente: refazer a conta à mão, corrigir o código ou pedir aprovação (G-10). Não se desliga teste, afrouxa asserção nem aumenta tempo limite.
- Teste anterior só muda no número da versão do arquivo, na T040 (G-03).
- Áreas e comprimentos vêm sempre da análise do Geometry Core. Nada é medido no orçamento, no editor ou na tela (FR-001).
- Nenhum nome, preço ou total vai para console, rede, endereço ou mensagem de falha (SEC-009).
- Testes com pessoas: só resumo anônimo no repositório, que é público (G-27).
- A tela só fala do que aquele PR calcula, e "O que não está incluído" cita o resto.
- Mudança visual passa pelas três ferramentas de design do `CLAUDE.md`, com registro em `VAL`. O que não for conferido é registrado como não conferido.
- Depois dos E2E de uma tarefa, apagar `~/Library/Caches/ms-playwright`, `apps/web/test-results` e `apps/web/playwright-report`.

---

## Phase 1: Setup (etapa 007.0, PR 1)

- [ ] T001 Criar `PKG/package.json`, `PKG/tsconfig.json`, `PKG/src/tsconfig.json`, `PKG/vitest.config.ts` e `PKG/eslint.config.js` no molde de `packages/spatial-validation`, com os subcaminhos de [materials-budget-api.md](./contracts/materials-budget-api.md) e os scripts `lint`, `check-types`, `test` e `bench`; ligar com `pnpm install`
- [ ] T002 Criar as barreiras em `packages/config/eslint/materials-budget.js` e exportá-las em `packages/config/package.json`: só `@repo/geometry`, `@repo/furniture/catalog`, `zod` e o próprio pacote; sem `Date`, `Math.random`, `console` ou globais de navegador e Node (R-01)
- [ ] T003 [P] Escrever `PKG/tests/boundaries.test.ts` com amostras reprovadas em `PKG/tests/samples/`: React, `three`, `@repo/editor`, `@repo/renderer`, `@repo/spatial-validation`, Zustand e `node:fs`
- [ ] T004 [P] Escrever `docs/adr/0014-dinheiro-e-quantidades-exatas.md` a partir de R-02 a R-04 e [precision.md](./contracts/precision.md): inteiros, `BigInt`, grade, resíduo, mínimo de uma embalagem, maior resto e desempate (V-05)
- [ ] T005 [P] Medir a abertura de `/visualizacao` e as operações da SPEC-006 na `main`, pelo método de [delivery-stages.md](./delivery-stages.md), e registrar a base em `VAL/performance.md` (SC-017)

---

## Phase 2: Foundational: formato, conta exata e entrada (etapa 007.0, PR 1)

**Purpose**: o que todas as histórias usam. Bloqueia todas as outras fases.

### Tests

- [ ] T006 [P] Escrever `PKG/src/budget.test.ts`: cada faixa, o múltiplo exigido e a obrigatoriedade dos campos de `data-model.md`, nos dois lados da fronteira; ordem das conferências; cada `BudgetProblem`; listas devolvidas na ordem do modelo; entrada não alterada; problema sem nome nem preço; nome com controle ou direção de texto recusado (EC-55; SEC-001 a SEC-005, SEC-009, SEC-011)
- [ ] T007 [P] Escrever `PKG/src/limits.test.ts`: 2.999, 3.000 e 3.001 aplicações, somando `walls` e `rooms`; 199, 200 e 201 ligações; 100 e 101 materiais; contagem recusada antes de ler os itens ([limits.md](./contracts/limits.md), SEC-002, SEC-012)
- [ ] T008 [P] Escrever `PKG/src/exact.test.ts`: J1 a J3, J6 e J8 a J12 para embalagens; E3, J13, J14 e J16 para centavos, com restos iguais, ordem invertida e consumo todo zero; ruído de 0,000000002 mm² dá 0 embalagens ([precision.md](./contracts/precision.md))
- [ ] T009 [P] Escrever `PKG/src/input.test.ts`: J7, com "R$", espaços, vírgula e ponto, casas demais e valores não finitos (R-09, UN-06)

### Implementation

- [ ] T010 Escrever `PKG/src/limits.ts` com as constantes de [materials-budget-api.md](./contracts/materials-budget-api.md) § `/limits`
- [ ] T011 Escrever o esquema e `checkMaterial` em `PKG/src/budget.ts`, com `z.config({ jitless: true })`, chaves exatas e as regras de `data-model.md`: `Material.id`, `Material.type`, `Material.name`, `Material.note`, `Material.marginPerMille`, `Material.priceCents`; na tinta, `Material.yieldMm2`, `Material.yieldPer`, `Material.yieldBasis`, `Material.coats`, `Material.contentMl`; e `Material.coverageMm2`, `Material.pieceMm`, `Material.gramsPerM2`, `Material.contentG`
- [ ] T012 Escrever `EMPTY_BUDGET`, `checkBudget(input, refs, limits?)` e `nextMaterialId` em `PKG/src/budget.ts`, com os limites reais por padrão (G-15) e as regras de `data-model.md`: `Budget.materials`, `Budget.walls`, `Budget.rooms`, `Budget.links`, `Budget.objectPrices`; `WallApplication.wallId`, `WallApplication.side`, `WallApplication.roomId`, `WallApplication.materialId`, `WallApplication.areaMm2`; `RoomApplication.roomId`, `RoomApplication.materialId`; `AuxiliaryLink.auxiliaryId`, `AuxiliaryLink.materialId`; `ObjectPrice.objectId`, `ObjectPrice.priceCents`, `ObjectPrice.needsReview`, `ObjectPrice.notBuying`
- [ ] T013 Escrever `PKG/src/exact.ts`: grade, embalagens em uma só divisão e divisão dos centavos com o desempate, sempre na ordem de identidade ([precision.md](./contracts/precision.md))
- [ ] T014 Escrever `PKG/src/input.ts`: `parseDecimal` e `parsePrice` (R-09)

**Checkpoint**: formato e conta prontos, sem medir nada da casa.

---

## Phase 3: User Story 2: Tinta, no domínio (P1) (etapa 007.0, PR 1)

**Goal**: da casa e de uma tinta aplicada, a quantidade, as latas e o custo.

**Independent Test**: os grupos A e B de [fixtures.md](./contracts/fixtures.md), sem tela.

### Tests

- [ ] T015 [US2] Escrever `PKG/src/fixtures.ts` com os materiais, as medidas da Casa F e os casos A, B, E e J, com os valores copiados do contrato e nunca do código
- [ ] T016 [P] [US2] Escrever `PKG/src/bases.test.ts`: B1 a B11, com pontas livres (FR-027), trecho de vários pedaços, lado de fora, área zero (EC-01), superfície sem medida que deixa o material `partial` e fora do total (FR-034), cada lado da parede compartilhada contado uma vez, e medidas iguais às da análise do Geometry Core, sem novo desconto (FR-001, FR-030, FR-031, EC-06, EC-07, SC-001)
- [ ] T017 [P] [US2] Escrever `PKG/src/calculate.test.ts`: A1 a A6, com por demão e acabada, por litro e por embalagem, sem volume só embalagens (FR-040 a FR-042), e `missing` com o que falta (RC-01, RC-02, RC-06, RC-07, NFR-001, SC-002)

### Implementation

- [ ] T018 [US2] Escrever `PKG/src/bases.ts`: base de cada trecho com bruta, aberturas, `isReviewed`, cotas divergentes e o que ficou fora (R-06, R-07, R-11)
- [ ] T019 [US2] Escrever `calculateBudget` em `PKG/src/calculate.ts` para tinta, com as situações `unused`, `missing`, `partial`, `too-many` e `calculated` de `data-model.md` § Resultado. Um material de tipo ainda não calculado é listado como tal, e nunca como custo zero. Objetos ainda não são somados: isso é da T090

---

## Phase 4: User Story 6: Consolidação, no domínio (P1) (etapa 007.0, PR 1)

**Goal**: uma compra por material, dividida por lugar, com somas iguais.

**Independent Test**: E1 a E5, J4, J5 e J15.

### Tests

- [ ] T020 [P] [US6] Escrever `PKG/src/consolidate.test.ts`: E1 a E5, J4, J5 e J15; os exemplos M-01 a M-11 da spec que são de tinta (SC-002); nomes iguais não se juntam (EC-21); lado de fora por último
- [ ] T021 [P] [US6] Escrever `PKG/tests/properties.test.ts` com `fast-check`: 10.000 combinações iguais à conta em frações exatas com o resíduo e o mínimo do FR-062 (SC-003), mesmo resultado em qualquer ordem e idioma (NFR-002), as cinco garantias de [precision.md](./contracts/precision.md), entrada não alterada (FR-002), soma máxima exata (SEC-006) e total nunca mostrado se as partes não somam (EC-57)

### Implementation

- [ ] T022 [US6] Somar as bases antes da margem, dividir o custo e montar `categories`, `places`, `pending`, `knownTotalCents` e `state` em `PKG/src/calculate.ts`, conferindo as somas (RC-08 a RC-10, UN-01 a UN-04, FR-060 a FR-063, FR-070 a FR-072, FR-074, FR-075)

---

## Fechamento do PR 1 (etapa 007.0)

- [ ] T023 [P] Escrever `PKG/tests/public-contract.test.ts`, `PKG/tests/readme-example.test.ts` e `PKG/README.md`
- [ ] T024 [P] Escrever `PKG/bench/calculate.bench.ts` com K1, K2 e K3 e registrar em `VAL/performance.md` (SC-016)
- [ ] T025 Atualizar `docs/architecture.md` e `CLAUDE.md` com o pacote e as barreiras, e registrar comandos, resultados e o que não foi conferido em `VAL/stage-0.md`

**Checkpoint PR 1**: 007.0 conclui pelos critérios de [delivery-stages.md](./delivery-stages.md). Nada visível. **Parar antes do merge.**

---

## Phase 5: User Story 11: Guardar as informações (P1) (etapa 007.1, PR 2)

**Goal**: o orçamento é parte da casa, com o mesmo histórico, a mesma gravação e a versão 3 do arquivo.

**Independent Test**: grupo I; abrir as versões 1 e 2 deixa o armazenamento igual, byte a byte.

### Tests

- [ ] T026 [P] [US11] Escrever `docs/adr/0015-orcamento-na-casa-e-versao-3.md` a partir de R-05 e R-10, com a A-10 (V-05)
- [ ] T027 [P] [US11] Escrever em `ED/src/house.test.ts`: `openHouse` com três argumentos dá orçamento vazio; com quatro, confere referências; `invalid-budget` com cada `BudgetProblem`
- [ ] T028 [P] [US11] Escrever em `ED/src/house-file.test.ts` e `ED/tests/hostile-house.test.ts`: ida e volta da versão 3, com E1 e F2; versões 1 e 2 com orçamento vazio; um arquivo hostil por linha de `BudgetProblem` e por campo; `budget` em versão antiga é `damaged` ([house-file-v3.md](./contracts/house-file-v3.md) § Testes obrigatórios, SC-013, SC-014)
- [ ] T029 [P] [US11] Escrever `ED/src/budget-edits.test.ts`: cada operação de [editor-budget.md](./contracts/editor-budget.md), com `unchanged`, recusas sem mudar nada, várias superfícies num passo só, tudo ou nada (FR-020 a FR-022, FR-026), cores intactas (FR-025), G4, troca do mesmo tipo, remoção com aplicações e ligações, e as outras partes da casa com a **mesma referência** (FR-150, FR-152); aplicar a um ambiente em que parte já tem o material muda só o que falta (EC-25)
- [ ] T030 [P] [US11] Escrever `ED/src/budget-size.test.ts`: as cinco situações da A-10, com aspas, controle e ideogramas; desfazer e refazer nos dois sentidos; recuperação em vários passos; recusa inteira por contagem com limite reduzido, pela função da produção (EC-58, G-13, G-15)
- [ ] T031 [P] [US11] Escrever `ED/tests/house-with-budget.properties.test.ts` com `fast-check`: as mesmas edições, com orçamento vazio e cheio, são aceitas e recusadas igual, e a casa resultante é a mesma (FR-003, FR-192, SC-012)
- [ ] T032 [P] [US11] Escrever em `ED/src/history.test.ts`: passo só de orçamento, custo da parte nova, G2, e recusa que mantém o que havia para refazer

### Implementation

- [ ] T033 [US11] Permitir `@repo/materials-budget/budget` e `/limits` em `packages/config/eslint/editor.js`, e ampliar `ED/tests/boundaries.test.ts`: `/calculate` continua proibido
- [ ] T034 [US11] Acrescentar `budget` em `ED/src/house.ts` e `ED/src/assemble.ts`, com o conjunto de trechos compartilhado com `ED/src/appearance.ts` (R-05)
- [ ] T035 [US11] Acrescentar `budget` à cópia e ao custo em `ED/src/history.ts`
- [ ] T036 [US11] Escrever a versão 3 em `ED/src/house-file.ts`, com o passo 9 da leitura e a montagem do texto numa função interna, usada também pela A-10
- [ ] T037 [US11] Escrever `ED/src/budget-edits.ts` e ligá-lo a `proposeEdit` em `ED/src/edits.ts`: as onze operações, `effects.budget`, a intenção em `ED/src/intent.ts` e os motivos de recusa
- [ ] T038 [US11] Aplicar a A-10 em `ED/src/budget-edits.ts`: aceita se cabe ou se diminui; o texto atual só é montado quando o novo não cabe ([limits.md](./contracts/limits.md) § A-10)
- [ ] T039 [US11] Retirar, em `ED/src/edits.ts`, a aplicação cujo trecho deixou de existir, dizendo quantas em `effects.budget`; testar a função com um trecho retirado de propósito, em `ED/src/edits.test.ts` (FR-028, G-05)
- [ ] T040 [US11] Trocar a versão desconhecida de 3 para 4 nos oito pontos dos seis arquivos de [house-file-v3.md](./contracts/house-file-v3.md), e a gravada de 2 para 3 onde o teste a fixa; listar cada arquivo em `VAL/stage-1.md`, sem tocar em outra asserção
- [ ] T041 [US11] Levar o orçamento por `HV/editor/open-saved-house.tsx` e `HV/editor/replace-house.ts`, e mostrar em `HV/editor/save-status.tsx` e `HV/editor/storage/save-texts.ts` a causa "grande demais", com os textos de [limits.md](./contracts/limits.md); recusas em `HV/editor/rejection-texts.ts`
- [ ] T042 [US11] Escrever `E2E/budget-storage.spec.ts`: abrir as versões 1 e 2 não grava; a primeira alteração grava a 3; importação inválida e falha em cada ponto da troca mantêm casa, histórico e registro; casa acima do máximo não aparece como salva, e o registro anterior fica intacto (FR-160 a FR-165, SEC-010); voltar ao exemplo ou trocar de casa não leva materiais nem preços (EC-48). Para passar do máximo, o teste grava antes uma casa válida quase cheia, com identidades longas, e faz uma edição da casa que a ultrapassa

---

## Phase 6: User Story 5: Preço que acompanha o objeto, no editor (P1) (etapa 007.1, PR 2)

**Goal**: inserir, duplicar, medir e remover um objeto cuidam do preço no mesmo passo.

**Independent Test**: a tabela "Ciclo do preço" de `data-model.md`, sem tela.

- [ ] T043 [US5] Escrever em `ED/src/object-edits.test.ts`: duplicar copia preço e marcas; inserir nunca herda, nem com identidade reutilizada (EC-34); medida diferente marca `ObjectPrice.needsReview` de `data-model.md`, e medida igual não; mover, girar, elevar, renomear e colorir mantêm a mesma referência; remover tira o item; desfazer e refazer (G-11, G-16)
- [ ] T044 [US5] Ajustar o preço numa só função em `ED/src/object-edits.ts`, chamada pelas operações de objeto, e estender `checkObjectIntent` em `ED/src/objects.ts` (R-05)

---

## Fechamento do PR 2 (etapa 007.1)

- [ ] T045 Atualizar `ED/README.md`, `ED/tests/public-contract.test.ts`, `SECURITY.md` (arquivo hostil, migração, limites e a limitação herdada de tamanho), `docs/architecture.md` e `CLAUDE.md`
- [ ] T046 Medir abertura contra a `main`, gravar e ler a versão 3, custo da A-10 com um e dois textos, e as quatro casas no limite com o formato real (V-04), em `VAL/performance.md`; fechar `VAL/stage-1.md`. Conferir o texto novo da gravação com as três ferramentas de design em `VAL/design-pr2.md`

**Checkpoint PR 2**: nada visível além do texto de tamanho. **Parar antes do merge.**

---

## Phase 7: User Story 7: Consultar o orçamento, parte 1 (P1) (etapa 007.2, PR 3)

**Goal**: "Casa" e "Orçamento" no painel que já existe, com o total conhecido.

**Independent Test**: alternar sem mudar seleção, câmera nem histórico; casa vazia diz "Nada no orçamento ainda".

### Tests

- [ ] T047 [P] [US7] Escrever `BUD/budget-state.test.ts`: entrada do cálculo com o ambiente de cada objeto; carregando, vazio, sem custo conhecido, em arraste, indisponível e "Tentar de novo", sem afetar edição nem gravação (FR-120 a FR-125, FR-170, EC-53)
- [ ] T048 [P] [US7] Escrever `BUD/budget-texts.test.ts`: valores e unidades em português, nomes delimitados com o tipo (EC-56), nunca "R$ 0,00" sem custo conhecido (FR-072, EC-41), aviso de que os móveis ainda não entram, marcação no nome mostrada como texto (EC-55), termos do NFR-007 só com explicação, "menos de 0,01" (UN-05), não informado, inválido, não calculado, zero e parcial com textos distintos (FR-171), nenhuma promessa de total completo (SC-020, SEC-007, SEC-008, NFR-012); ajuda em todo campo, sem nenhum algarismo além do 0 da margem (FR-019)
- [ ] T049 [P] [US7] Escrever `E2E/budget-panel.spec.ts`: a alternância; clicar na cena leva a "Casa" com a nova seleção e a mesma câmera; o foco definido; valor não salvo pergunta antes, e cancelar mantém tudo; consultar não cria passo nem usa a rede (A-06, FR-006, FR-130, FR-132, FR-151)

### Implementation

- [ ] T050 [US7] Escrever `BUD/budget-state.ts` e `BUD/use-budget.ts`: cálculo síncrono derivado, com o código carregado depois da primeira imagem só se há dados de orçamento ou "Orçamento" foi aberto (R-08)
- [ ] T051 [US7] Escrever `BUD/budget-texts.ts` com os textos de [ui-budget.md](./contracts/ui-budget.md) e P-22
- [ ] T052 [US7] Escrever `BUD/panel-choice.tsx`, `BUD/budget-panel.tsx` e `BUD/budget-total.tsx` e ligá-los em `HV/editor/house-editor.tsx`, sem coluna nova

---

## Phase 8: User Story 1: Cadastrar materiais (P1) (etapa 007.2, PR 3)

**Goal**: cadastrar, editar e remover uma tinta, sem nenhum valor sugerido.

**Independent Test**: passos 2, 3 e 14 do [quickstart.md](./quickstart.md).

### Tests

- [ ] T053 [P] [US1] Escrever `BUD/material-form-state.test.ts`: campo vazio aceito e dito, erro por campo com o texto mantido, valores guardados nas unidades de `data-model.md` § Material, e zero valores preenchidos (FR-005, FR-073, SC-008); margem zero dita como "sem margem", diferente de não informada (EC-17)
- [ ] T054 [P] [US1] Escrever `E2E/budget-materials.spec.ts`: criar, editar em um passo, remover em uso com as quantidades, desfazer, homônimos numerados, limite de materiais, por teclado e a 360 px

### Implementation

- [ ] T055 [US1] Escrever `BUD/material-form-state.ts` e `BUD/material-form.tsx`, para tinta, e incluir o formulário em `HV/editor/pending-value.ts` (FR-010 a FR-019, NFR-011)
- [ ] T056 [US1] Escrever `BUD/material-list.tsx` e `BUD/remove-material.ts`, com `HV/editor/confirm-dialog.tsx` (P-17)

---

## Phase 9: User Story 2: Aplicar tinta e ver as latas (P1) (etapa 007.2, PR 3)

**Goal**: aplicar a um lado ou a todas as paredes de um ambiente, e ver latas e custo.

**Independent Test**: passos 4 e 5 do quickstart: 3 latas, R$ 285,00; depois 4 latas, R$ 380,00.

- [ ] T057 [US2] Escrever `E2E/budget-paint.spec.ts`: B1, E1 e G4 na tela, pela lista de elementos e sem a cena (FR-133), trocar dizendo o que saiu, retirar, e a cor da cena igual
- [ ] T058 [US2] Escrever `BUD/wall-materials.tsx`, `BUD/room-materials.tsx` e `BUD/apply-material.ts` e ligá-los em `HV/editor/selection-panel.tsx` (FR-131)
- [ ] T059 [US2] Escrever `BUD/material-result.tsx`: consumo, necessário, latas, sobra e custo, distintos (FR-064), com o preço ausente dito como ausente (FR-072)

---

## Phase 10: User Stories 9 e 13: Explicação e limitações (P1) (etapa 007.2, PR 3)

**Goal**: refazer a conta à mão, e saber de que medidas ela depende.

**Independent Test**: passo 6 do quickstart; H1 e H2.

- [ ] T060 [P] [US9] Escrever `BUD/explanation.test.ts`: para cada caso de A, B e E, a explicação traz todos os números da conta (SC-009)
- [ ] T061 [P] [US13] Escrever `BUD/measure-notes.test.ts`: altura não revisada avisa só na tinta (H2), cota divergente mostra os dois valores, e zero avisos sem motivo (SC-021); espaço sem ambiente (EC-09) e, até o PR 5, móveis ditos como não incluídos
- [ ] T062 [US9] Escrever `BUD/explanation.ts` e `BUD/calculation-details.tsx`, com "Selecionar na casa" mantendo "Orçamento" (FR-100 a FR-102)
- [ ] T063 [US13] Escrever `BUD/measure-notes.ts`, `BUD/estimate-notice.tsx` e `BUD/not-included.tsx`, com o aviso sempre aberto e o que ainda não é calculado (FR-033, FR-094, FR-096, FR-110 a FR-114, FR-180, FR-181)

---

## Phase 11: User Story 10: Orçamento que acompanha a edição (P1) (etapa 007.2, PR 3)

**Goal**: o total segue a casa, e mudar um preço não mexe na casa.

**Independent Test**: G1 a G3.

- [ ] T064 [P] [US10] Escrever `BUD/budget-announcer.test.ts`: 1 s depois da última mudança, só se total ou pendências mudaram, só em uso ou aberto; erro de operação pedida sempre anunciado, sem tirar o foco (A-05, NFR-014, NFR-015); aplicação retirada por uma edição da casa dita no anúncio da edição (FR-028)
- [ ] T065 [P] [US10] Escrever `BUD/sequences.test.ts` com `fast-check`: em sequências de edição, desfazer e refazer, o orçamento mostrado é igual ao cálculo completo do estado atual (SC-010)
- [ ] T066 [P] [US10] Escrever `E2E/budget-edits.spec.ts`: G1 a G3 na tela; numa mudança de preço, zero cenas novas, zero análises da casa e do espaço e mesma câmera (SC-011); conflito espacial não muda o total (FR-004); arraste cancelado
- [ ] T067 [US10] Escrever `BUD/budget-announcer.tsx` e ligá-lo em `HV/editor/house-editor.tsx`; dizer em `HV/editor/edit-summary.ts` quantas aplicações saíram (FR-028)
- [ ] T068 [US10] Trocar o aviso de exportação em `HV/editor/storage/save-texts.ts`, com o texto de [ui-budget.md](./contracts/ui-budget.md) § Exportar, à vista antes de exportar (SEC-009, G-22)

---

## Fechamento do PR 3 (etapa 007.2)

- [ ] T069 Escrever `VAL/early-test.md` ao abrir o PR 3, com o roteiro por objetivos e a ficha em branco de [delivery-stages.md](./delivery-stages.md) § Teste curto
- [ ] T070 Escrever `PERF/budget-performance.spec.ts` e medir abertura, alteração financeira, alteração geométrica, operações da SPEC-006 e tarefas longas (NFR-003), com a "Conferência do espaço" ligada, em `VAL/performance.md` (SC-015, SC-017). Fora da meta: parar e propor a saída do R-08
- [ ] T071 Conferir as telas com as três ferramentas em `VAL/design-pr3.md`, atualizar `docs/design-system.md` e `SECURITY.md` (nome que imita aviso) e fechar `VAL/stage-2.md`

**Checkpoint PR 3**: primeira entrega visível. **Parar antes do merge.**

- [ ] T072 Registrar em `VAL/early-test.md` só o que o responsável relatar do teste curto, em resumo anônimo, e propor correções se houver problema relevante pelos três critérios da G-26. **Bloqueia a T078**: sem participante, registrar a pendência e pedir a decisão do responsável (G-19)

---

## Phase 12: User Story 3: Pisos (P1) (etapa 007.3, PR 4)

**Goal**: caixas de piso por ambiente.

**Independent Test**: C1 a C5; passo 8 do quickstart.

- [ ] T073 [P] [US3] Escrever em `PKG/src/calculate.test.ts` C1 a C5, C9 e H1, acrescentando os casos C, G e H a `PKG/src/fixtures.ts` (RC-03, EC-06)
- [ ] T074 [P] [US3] Escrever `E2E/budget-floors.spec.ts`: cadastrar, aplicar, trocar e retirar piso, e móvel que não muda a área (C5); preço por m² com J17 e J23, um passo no histórico, desfazer e refazer, e recarregar mostrando o preço da caixa
- [ ] T075 [P] [US3] Escrever `PKG/src/box-price.test.ts`: J17 a J23, um só arredondamento, e nunca zero a partir de preço positivo (FR-076, EC-60)
- [ ] T076 [US3] Escrever `boxPriceCents` em `PKG/src/box-price.ts`, exportá-la em `/input` e ampliar `PKG/tests/public-contract.test.ts`
- [ ] T077 [US3] Calcular piso pela área útil da análise, sem descontar móveis (FR-032), em `PKG/src/bases.ts` e `PKG/src/calculate.ts`
- [ ] T078 [US3] Acrescentar piso a `BUD/material-form.tsx`, `BUD/room-materials.tsx` e `BUD/explanation.ts`, com preço por caixa ou por m² e a conta antes de salvar (FR-076, EC-59 a EC-61), e sem piso em "O que não está incluído"

---

## Phase 13: User Story 8: Ver o que falta (P1) (etapa 007.3, PR 4)

**Goal**: cada pendência leva ao campo que a resolve.

**Independent Test**: passo 9 do quickstart.

- [ ] T079 [P] [US8] Escrever `BUD/pending-items.test.ts`: ordem fixa, texto do que falta, e "Preços a conferir" fora da contagem (FR-091 a FR-095)
- [ ] T080 [P] [US8] Escrever `E2E/budget-pending.spec.ts`: seguir cada tipo de pendência leva o foco ao campo, por teclado (SC-007)
- [ ] T081 [US8] Escrever `BUD/pending-items.ts` e `BUD/pending-list.tsx`

---

## Phase 14: User Stories 6 e 7: Lista de compras e divisões (P1) (etapa 007.3, PR 4)

**Goal**: uma lista única, por categoria e por ambiente, com somas iguais.

**Independent Test**: E1, E2 e E6 na tela.

- [ ] T082 [P] [US6] Escrever `BUD/shopping-list.test.ts` e o caso E6 em `PKG/src/consolidate.test.ts`: materiais iguais em linhas separadas, lugares, sobra, textos longos
- [ ] T083 [P] [US7] Escrever `E2E/budget-lists.spec.ts`: lista e tabelas com cabeçalhos associados, somas iguais até o centavo (SC-005), por palavras e não só por cor (NFR-013, NFR-016), a 360 px sem rolagem lateral; ambiente vazio dito como "nada informado" (EC-42)
- [ ] T084 [US6] Escrever `BUD/shopping-list.ts` e `BUD/shopping-list.tsx`, só para consulta (FR-134)
- [ ] T085 [US7] Escrever `BUD/budget-tables.tsx`, por categoria e por ambiente, com "A compra é uma só" e a situação do orçamento (FR-090 a FR-092)

---

## Fechamento do PR 4 (etapa 007.3)

- [ ] T086 Rodar K1 com piso, conferir as telas em `VAL/design-pr4.md`, atualizar `docs/design-system.md` e fechar `VAL/stage-3.md`

**Checkpoint PR 4. Parar antes do merge.**

---

## Phase 15: User Story 5: Preços de objetos (P1) (etapa 007.4, PR 5)

**Goal**: móveis, eletros e decoração entram no total.

**Independent Test**: F1 a F8, na ordem, no domínio e na tela.

### Tests

- [ ] T087 [P] [US5] Escrever `PKG/src/objects.test.ts` com F1 a F8 (SC-006, SC-007), os quatro grupos do P-15 para todos os tipos do catálogo, e "Fora dos ambientes"
- [ ] T088 [P] [US5] Escrever `BUD/object-price-state.test.ts`: informar, zero explícito, retirar, "Não vou comprar", "O preço continua certo", valor ambíguo mantido no campo
- [ ] T089 [P] [US5] Escrever `E2E/budget-objects.spec.ts`: F1 a F8 e o passo 11 do quickstart; mover, girar, elevar, renomear e colorir não pedem conferência; recarregar mantém a marca (G-11); informar o preço por toque a 360 px, sem rolagem lateral (NFR-006)

### Implementation

- [ ] T090 [US5] Escrever `PKG/src/object-groups.ts` e somar os objetos em `PKG/src/calculate.ts` (FR-080 a FR-088)
- [ ] T091 [US5] Escrever `BUD/object-price-state.ts` e `BUD/object-price.tsx` e ligá-los em `HV/editor/furniture/object-panel.tsx` e `HV/editor/pending-value.ts`; "com o mesmo preço" no anúncio de `HV/editor/furniture/duplicate-object.ts`
- [ ] T092 [US5] Acrescentar objetos a `BUD/shopping-list.ts`, `BUD/pending-items.ts` e `BUD/budget-tables.tsx`, e retirar o aviso de que os móveis não entram de `BUD/not-included.tsx` e `BUD/budget-texts.ts`

---

## Fechamento do PR 5 (etapa 007.4)

- [ ] T093 Medir K1 e as operações com 200 objetos com preço em `VAL/performance.md` (SC-015, SC-016)
- [ ] T094 Escrever `VAL/session.md` ao abrir o PR 5: roteiro, tarefas do SC-022, critérios e ficha em branco, junto das sessões pendentes das SPECs 004 a 006 (P-23); perguntar a data ao responsável
- [ ] T095 Conferir as telas em `VAL/design-pr5.md`, atualizar `SECURITY.md` (objeto inserido nunca herda preço, valores extremos) e fechar `VAL/stage-4.md`

**Checkpoint PR 5**: P1 completa. **Parar antes do merge.**

- [ ] T096 Registrar em `VAL/session.md` só o que o responsável relatar da sessão, em resumo anônimo (SC-022). Sem participante até o merge do PR 5, o PR 6 segue e a pendência fica à vista

---

## Phase 16: User Story 3: Revestimentos (P2) (etapa 007.5, PR 6)

**Goal**: revestimento no trecho inteiro ou em parte dele, descontado da tinta.

**Independent Test**: C6 a C8.

- [ ] T097 [P] [US3] Escrever C6 a C8 em `PKG/src/bases.test.ts` e `PKG/src/fixtures.ts`: desconto na tinta, área maior que o trecho e nenhum ruído virando lata
- [ ] T098 [P] [US3] Escrever `E2E/budget-coverings.spec.ts`: "Parede inteira" e "Só uma parte", e a parede que encolhe abaixo da área informada (EC-14); J17 num revestimento
- [ ] T099 [US3] Calcular revestimento e o desconto na tinta em `PKG/src/bases.ts` e `PKG/src/calculate.ts` (RC-01, FR-023, FR-024, FR-045)
- [ ] T100 [US3] Acrescentar revestimento a `BUD/material-form.tsx`, `BUD/wall-materials.tsx` e `BUD/explanation.ts`, com `WallApplication.areaMm2` de `data-model.md`; reutilizar o preço por m² da T078

---

## Phase 17: User Story 4: Rodapés e auxiliares (P2) (etapa 007.5, PR 6)

**Goal**: peças de rodapé e sacos de argamassa ou rejunte.

**Independent Test**: D1 a D10; passo 15 do quickstart.

- [ ] T101 [P] [US4] Escrever `PKG/src/baseboard.test.ts` e `PKG/src/auxiliary.test.ts` com D1 a D10, e estender `PKG/tests/properties.test.ts` com 10.000 combinações de rodapé e auxiliar contra a fração exata, que a sondagem não cobriu
- [ ] T102 [P] [US4] Escrever `E2E/budget-baseboards.spec.ts`: rodapé num ambiente, ligar e desligar auxiliar, limite de ligações dito com clareza
- [ ] T103 [US4] Calcular rodapé em `PKG/src/bases.ts`, com vãos no piso, limites virtuais e base elevada (RC-04, FR-050 a FR-052, SC-004)
- [ ] T104 [US4] Calcular auxiliares pela base dos materiais ligados em `PKG/src/calculate.ts` (RC-05, FR-055 a FR-057)
- [ ] T105 [US4] Acrescentar rodapé e auxiliar a `BUD/material-form.tsx`, `BUD/room-materials.tsx` e `BUD/explanation.ts`, escrever `BUD/auxiliary-links.tsx` e retirar os tipos de `BUD/not-included.tsx`

---

## Fechamento do PR 6 (etapa 007.5)

- [ ] T106 Rodar K1 a K3 com todos os tipos, conferir as telas em `VAL/design-pr6.md`, atualizar `PKG/README.md` e fechar `VAL/stage-5.md`

**Checkpoint PR 6**: P2 completa. **Parar antes do merge.**

---

## Phase 18: Polish & convergência (etapa 007.6, PR 7)

- [ ] T107 [P] Conferir teclado, 360 px, toque emulado, contraste e nomes acessíveis de todas as telas novas, sem exceção nova na CSP (NFR-010, SEC-013), em `E2E/budget-a11y.spec.ts`; registrar como não conferido o que exigir aparelho ou leitor de tela real (SC-019)
- [ ] T108 [P] Medir memória e recursos gráficos depois de 100 alterações em `PERF/heap-growth.spec.ts` (NFR-004, SC-018)
- [ ] T109 Fazer a rodada final de todas as medidas de [delivery-stages.md](./delivery-stages.md), com a casa no limite, em `VAL/performance.md`
- [ ] T110 Percorrer o [quickstart.md](./quickstart.md) inteiro e registrar em `VAL/quickstart.md`
- [ ] T111 Rever a análise de ameaças da spec contra `SECURITY.md`, com o teste de cada controle (SEC-014, V-06)
- [ ] T112 Escrever `VAL/traceability.md`: cada FR, NFR, SEC, SC, EC, RC e UN com o teste ou a evidência
- [ ] T113 Rever `docs/architecture.md`, `docs/design-system.md`, `CLAUDE.md` e os READMEs de `PKG` e `ED`
- [ ] T114 Rodar formatação, lint, tipos, testes, build, E2E, auditoria e licenças, conferir que o lockfile não ganhou dependência externa (NFR-005), e registrar as saídas em `VAL/stage-6.md`
- [ ] T115 Rodar `/speckit-converge` e tratar os achados em `specs/007-materials-budget-engine/tasks.md`
- [ ] T116 Levar ao responsável a aprovação formal, com as pendências declaradas, e registrá-la em `specs/007-materials-budget-engine/plan.md`

---

## Dependencies & Execution Order

```text
Phases 1–2 ─► 3 (US2) ─► 4 (US6) ─► [PR 1] ─► 5 (US11) ─► 6 (US5) ─► [PR 2]
  ─► 7 (US7) ─► 8 (US1) ─► 9 (US2) ─► 10 (US9, US13) ─► 11 (US10) ─► [PR 3]
  ─► teste curto (T072) ─► 12 (US3) ─► 13 (US8) ─► 14 (US6, US7) ─► [PR 4] ─► 15 (US5) ─► [PR 5]
  ─► sessão (T096) ─► 16 (US3) ─► 17 (US4) ─► [PR 6] ─► 18 ─► [PR 7]
```

- **Phase 2** bloqueia tudo. **Phase 5** bloqueia as telas: sem ela, um material sumiria ao recarregar.
- A T015 vem antes da T016, da T017 e da T020. A T004 vem antes da T013, e a T026, antes da T034 (V-05).
- Na Phase 5: T033 → T034 → T035 e T036 → T037 → T038 e T039. A T041 vem depois da T036, e a T040, junto dela.
- `PKG/src/calculate.ts` é tocado por T019, T022, T077, T090, T099 e T104: uma de cada vez.
- Cada PR começa depois do merge do anterior e da própria autorização.
- A sessão não bloqueia o PR 6 se não houver participante.

## Parallel Opportunities

- **Phase 1**: T003 a T005. **Phase 2**: T006 a T009. **Phase 3**: T016 e T017. **Phase 4**: T020 e T021. **Fechamento do PR 1**: T023 e T024.
- **Phase 5**: T026 a T032. **Phases 7, 8, 10 e 11**: os testes marcados [P]. **Phases 12 a 17**: idem, dentro de cada fase. **Phase 18**: T107 e T108.

Exemplo, Phase 2:

```text
Juntas: T006 budget.test.ts · T007 limits.test.ts · T008 exact.test.ts · T009 input.test.ts
Depois: T010 → T011 → T012 · T013 · T014
```

## Implementation Strategy

- **MVP**: PRs 1 a 3, as Phases 1 a 11: saber quantas latas comprar e quanto custam. A US1 sozinha não dá resultado à pessoa.
- **PRs 4 e 5**: completam a P1. **PR 6**: P2. **PR 7**: medições e fechamento.
- Medir abertura no PR 2 e operações no PR 3, e não só no fim: a folga com 200 objetos é pequena.
