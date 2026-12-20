---
description: "Task list for SPEC-004 — Interactive Residential Editor"
---

# Tasks: SPEC-004 — Interactive Residential Editor

**Input**: Design documents from `specs/004-interactive-residential-editor/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [delivery-stages.md](./delivery-stages.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: **obrigatórios** (FR-150 a FR-155 e Constitution, Princípio IX). Em cada fase, os testes vêm **antes** do código e precisam falhar primeiro. Os valores esperados são os de [contracts/fixtures.md](./contracts/fixtures.md), E1 a E13, feitos à mão: nunca os copie da saída do código.

**Organization**: as fases seguem as etapas 004.0 a 004.7 e os seis pull requests aprovados. Cada história tem a sua fase. A ordem é a da dependência técnica: a US7 (P2) vem antes da US5 (P1) porque usa os mesmos campos da US3. A US9 tem duas fases, uma por etapa.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: história atendida (US1 a US11 = US-001 a US-011)
- Caminhos relativos à raiz. Testes unitários ficam ao lado do código (`*.test.ts`)
- `data-model.md` é a fonte das regras de cada campo, citadas como `Entidade.campo`
- "R-NN" é uma decisão de `research.md`. "Regra R-NN da spec" é uma regra de deslocamento

## Regras para todas as tarefas

- Encerrar uma etapa exige os critérios do `delivery-stages.md`, e cada PR exige os três jobs da CI verdes.
- Uma etapa só começa com a anterior encerrada. Nenhuma tarefa depois da Phase 1 começa antes do merge do PR 0.
- Em `packages/geometry`, só G1 a G5 estão aprovadas. Em `packages/renderer`, só S1 a S3. Qualquer outra mudança nesses pacotes para e pede aprovação.
- Nenhuma dependência nova no repositório (R-18).
- As tarefas foram renumeradas em 2026-12-13, antes de qualquer execução, para incluir os pontos P-29 a P-39. A numeração anterior só existe no commit `1ff3994`.
- FR-089 não gera tarefa: o limite por lado não é mostrado (R-02).
- Teste anterior só muda quando um requisito novo o contraria, com o registro do FR-154 na evidência da etapa.
- Toda tela nova nasce com teclado, foco, rótulo e texto do [contrato da página](./contracts/ui-editor.md). Nada da casa vai para o console, a rede ou a URL (SEC-008).
- Mudança visual passa pelas três ferramentas de design de `CLAUDE.md`, com registro em `validation/`.
- Uma verificação não executada é registrada como não executada.
- Commit, push, abertura e merge de pull request dependem de autorização do responsável.

---

# PR 0 — Geometry Core

## Phase 1: Geometry Editing Extension (etapa 004.0, PR 0)

**Purpose**: entregar sozinhas as extensões G1 a G5 de `specs/004-interactive-residential-editor/contracts/geometry-extension.md`, com a Definition of Done do PR 0. Nada mais muda em `packages/geometry`.

- [x] T001 Registrar a linha de base em `specs/004-interactive-residential-editor/validation/stage-0.md`: quantidade de testes e `bench` de `@repo/geometry` e `@repo/renderer` antes de qualquer mudança, com máquina, Node 26 e método
- [x] T002 Escrever testes em `packages/geometry/src/geometry/attachments.test.ts` e implementar o módulo interno `packages/geometry/src/geometry/attachments.ts`: pontas de paredes e de limites virtuais apoiadas em uma parede, pontas dela apoiadas em outras e cruzamentos, com a tolerância de coincidência existente e o desvio preservado. Fixtures C, D, F, H, J e M
- [x] T003 Escrever testes em `packages/geometry/src/geometry/move-wall.test.ts` para G1, com E1 a E5 e E7 de `specs/004-interactive-residential-editor/contracts/fixtures.md`: coordenadas, `changed`, origem e confirmação de cada medida, posições recalculadas e preservadas, encostar em 0,50 e recusar em 0,501, cada motivo com `by`, o primeiro obstáculo em E4, parede inexistente, distância não finita, zero, negativa e enorme, e entrada não alterada (FR-061, FR-068, FR-070, FR-072, regras R-01 a R-09 da spec, EC-24 a EC-29, EC-56, EC-57)
- [x] T004 Implementar `wallMoveOf` e `moveWall` em `packages/geometry/src/geometry/move-wall.ts` pelo retângulo varrido da R-02, sem criar código de erro nem chamar a análise, e sem usar tolerância como folga para encaixar (FR-002, FR-066, FR-061, FR-062, FR-088)
- [x] T005 [P] Escrever testes em `packages/geometry/src/measurement/opening-links.test.ts` e implementar `changedOpeningLinks` em `packages/geometry/src/measurement/opening-links.ts` (G2): os quatro casos de E4 sem as regras, aceitos por `validateProject` e acusados aqui, abertura diante de limite virtual e `bedroom-door` levada a outro trecho (FR-053, FR-067, EC-55)
- [x] T006 [P] Escrever testes em `packages/geometry/src/measurement/clearances.test.ts` e implementar `clearancesOf` em `packages/geometry/src/measurement/clearances.ts` (G3): E8, as distâncias antes e depois de E13, com a parede oposta que muda, divisória no caminho, ambientes ligados por limite virtual, pedaços do mesmo lado somados, parede diagonal sem face oposta, empates e ordem das listas (FR-078, FR-106, R-03)
- [x] T007 [P] Escrever testes em `packages/geometry/src/measurement/opening-position.test.ts` e implementar `openingGapOf` e `offsetForGap` em `packages/geometry/src/measurement/opening-position.ts` (G5): os nove cantos de E8, canto que é limite virtual, ida e volta e parede invertida (FR-064)
- [x] T008 Escrever testes em `packages/geometry/src/geometry/pending-positions.test.ts` e implementar `pendingPositionsOf` em `packages/geometry/src/geometry/pending-positions.ts` (G4): as listas de E9 com uma e com duas paredes, `sharedWith`, `othersPending`, ponta já confirmada com a posição da abertura ainda pendente, ordem fixa, lista igual depois de gravar e ler, e nada confirmado na lista (FR-078, FR-086, FR-087)
- [x] T009 Escrever propriedades em `packages/geometry/tests/move-wall.properties.test.ts`, com plantas geradas e semente fixa: todo deslocamento aceito e válido mantém identidades e ligações, ida e volta devolve as coordenadas, e o resultado não depende do sentido da parede nem da ordem das listas (SC-004, SC-019, R-17)
- [x] T010 Acrescentar os cinco subcaminhos a `packages/geometry/package.json`, à lista de `packages/geometry/tests/public-contract.test.ts`, a `packages/geometry/README.md` e a `specs/002-geometry-core/contracts/public-api.md`. Acrescentar ao `packages/geometry/bench/analyze.bench.ts` o deslocamento na Fixture F e no projeto no limite
- [x] T011 Encerrar a etapa 004.0: rodar V1, V2, V3 e V17, `packages/geometry/tests/boundaries.test.ts` e o `bench`, conferir que `fixtures.md`, `errors.md` e `project-schema.md` da SPEC-002 não mudaram e cada item da Definition of Done do PR 0, e registrar em `specs/004-interactive-residential-editor/validation/stage-0.md`. Aumento acima de 25% na análise do projeto no limite para e vai ao responsável
- [x] T012 Com autorização, abrir o PR 0, registrar a CI em `specs/004-interactive-residential-editor/validation/stage-0.md` e só seguir depois da aprovação e do merge (FR-161)

**Checkpoint**: extensão integrada na `main`, com a regressão aprovada. Nada visível mudou.

---

# PR 1 — Selecionar e medir

---

## Phase 2: Setup (etapa 004.1, parte 1a)

**Purpose**: criar o pacote de edição com barreiras automáticas (R-01, ADR-0009).

- [x] T013 Criar `packages/editor/package.json` (`@repo/editor`, privado, `exports` por subcaminho sem `index.ts`, só `@repo/geometry` e `zod`), `packages/editor/tsconfig.json`, `packages/editor/src/tsconfig.json`, `packages/editor/vitest.config.ts` e `packages/editor/eslint.config.js`, no modelo de `packages/renderer`. Conferir que o lockfile só ganha o pacote do workspace (SEC-011)
- [x] T014 Criar `packages/config/eslint/editor.js`, expô-lo em `packages/config/package.json` e provar as barreiras em `packages/editor/tests/boundaries.test.ts`: reprova React, `three`, `@repo/renderer`, `node:*`, APIs do navegador, `Date`, `Math.random`, console e ciclo. `packages/geometry` e `packages/renderer` não importam `@repo/editor` (FR-003, V4)
- [x] T015 [P] Implementar `packages/editor/src/limits.ts` com `data-model.md` § Constantes: `MAX_HISTORY_STEPS`, `MAX_HISTORY_CHARACTERS`, `MAX_HOUSE_FILE_BYTES`, `MAX_HOUSE_CHARACTERS` e `MAX_COLORS`, com teste em `packages/editor/src/limits.test.ts` (SEC-004)

**Checkpoint**: pacote vazio de regras, com fronteira comprovada.

---

## Phase 3: Foundational (etapa 004.1, partes 1a e 1b)

**Purpose**: o que bloqueia todas as histórias: a casa, a alteração, o histórico, a cena estável e o estado da tela.

### Pacote de edição

- [x] T016 Escrever testes em `packages/editor/src/appearance.test.ts` e implementar `packages/editor/src/appearance.ts`, com as regras de cor e de referência de `specs/004-interactive-residential-editor/contracts/house-file.md` para `data-model.md` `House.appearance.walls` e `House.appearance.floors`: `parseColor`, repetição, referência inexistente, lado de fora sem trecho exterior, excesso de itens e ordem irrelevante (FR-095, FR-099, EC-50, SEC-005)
- [x] T017 Escrever testes em `packages/editor/src/house.test.ts` e implementar `openHouse` em `packages/editor/src/house.ts`, com `data-model.md` `House.project`, `House.appearance` e `House.analysis` e suas invariantes: entrada `unknown`, rascunho, projeto inválido, marca falsa, limites do Geometry Core no máximo e logo além, e entrada não alterada (FR-001, FR-004, SEC-002, SEC-003)
- [x] T018 Escrever testes em `packages/editor/src/edits.test.ts` e implementar o núcleo de `proposeEdit` em `packages/editor/src/edits.ts` com `wall-size`: candidato, validação, análise, conferência da intenção entidade por entidade, `unintended-change`, valor igual sem efeito, `effects` e `rejection` com `issues` completas. Altura e espessura de E5 e E6, parede vizinha mais baixa e valor incomum aceito sem aviso (EC-20, EC-21, EC-23, FR-050 a FR-054, FR-057, FR-060, FR-070, FR-072, EC-19, EC-22, EC-30, SC-007)
- [x] T019 Escrever testes em `packages/editor/src/history.test.ts` e implementar `packages/editor/src/history.ts` com `data-model.md` § Passo do histórico, `Passo.label` e `Passo.cost`: E11, descarte ao registrar depois de desfazer, teto por caracteres com limite de teste menor, conteúdo comum contado uma vez e passo mais recente sempre presente (FR-111, FR-112, FR-115, FR-116, EC-42)

### Renderer, acréscimos aprovados

- [x] T020 Escrever testes em `packages/renderer/src/open-project.test.ts` e `packages/renderer/src/house-scene.test.ts` e implementar S1, `describeProject`, em `packages/renderer/src/open-project.ts`, e S2, a origem opcional, em `packages/renderer/src/house-scene.ts`. Sem o argumento, a cena é igual à de hoje. Com a mesma origem, uma parede que não mudou mantém os mesmos vértices (R-06, L-12)
- [x] T021 Escrever testes em `packages/renderer/src/viewpoint.test.ts` e implementar S3, `keepsViewpoint`, em `packages/renderer/src/viewpoint.ts`: 300 mm aceito, abaixo recusado, fora do polígono recusado (EC-72). Atualizar `packages/renderer/tests/public-contract.test.ts` e `packages/renderer/README.md`, que deixa de dizer que não há seleção e que cores nunca fazem parte do projeto (C-2)

### Aplicação

- [x] T022 Criar `apps/web/app/verificacao/page.tsx`, fora da indexação, com `apps/web/features/house-viewer/verification/verification-viewer.tsx`, e tirar a região de `apps/web/app/visualizacao/page.tsx`. Mudar só o endereço em `apps/web/e2e/verification.ts` e nos `apps/web/e2e/visualization*.spec.ts` que abrem casas de teste, e listar cada arquivo mudado em `specs/004-interactive-residential-editor/validation/stage-1.md` (FR-012, FR-013, FR-154)
- [x] T023 Escrever testes em `apps/web/features/house-viewer/editor/editor-store.test.ts` e implementar `apps/web/features/house-viewer/editor/editor-store.ts` e `apps/web/features/house-viewer/editor/editor-store-provider.tsx`, uma store Zustand por Provider, com os estados de `data-model.md` § Estados da aplicação: casa, casa aberta, histórico, seleção com `data-model.md` `Selection.kind` e visualização por `apps/web/features/house-viewer/view-state.ts`. A store só chama `@repo/editor`. Acrescentar o pacote a `apps/web/package.json` (FR-120, FR-121, R-15)
- [x] T024 Implementar em `apps/web/features/house-viewer/editor/apply-edit.ts`, com testes em `apps/web/features/house-viewer/editor/apply-edit.test.ts`, o caminho único de confirmação: `proposeEdit`, geração da cena só para `geometry`, com `@repo/renderer/house-scene` carregado sob demanda e só na primeira alteração geométrica e sem exigir WebGL, e só então casa, histórico e descrição trocados juntos. Falha na cena rejeita tudo. Alterações `data` e `appearance` reaproveitam a cena (FR-080, FR-083, FR-085, EC-31)
- [x] T025 Fazer `apps/web/features/house-viewer/scene/house-canvas.tsx`, `apps/web/features/house-viewer/scene/house-context.ts` e `apps/web/features/house-viewer/scene/wall-hiding.tsx` receberem a cena pronta, com uma chave para o modelo e outra para a casa aberta, e o conjunto de paredes ocultas fora do modelo. `HouseViewer` sem edição continua igual (FR-081, FR-084, R-06)
- [x] T026 Fazer `apps/web/features/house-viewer/scene/overview-camera.tsx`, `apps/web/features/house-viewer/scene/top-camera.tsx` e `apps/web/features/house-viewer/scene/interior-camera.tsx` recalcularem alcance e limites sem mover a câmera quando só a casa muda, e calcularem "Restaurar" na hora. Na visão interna, usar `keepsViewpoint`. As contas ficam em `apps/web/features/house-viewer/scene/camera-keeping.ts`, com testes em `apps/web/features/house-viewer/scene/camera-keeping.test.ts`. A prova em navegador vem com a primeira edição, na US3: nenhum gancho de teste entra no produto (FR-081, FR-082, EC-32, EC-72, SC-009)

**Checkpoint**: uma alteração feita por código muda a casa, a cena e o histórico, com a câmera parada.

---

## Phase 4: User Story 1 — Selecionar um elemento da casa (Priority: P1, etapa 004.1, parte 1c)

**Goal**: escolher qualquer elemento pela cena ou pela lista.

**Independent Test**: na Fixture F, selecionar cada tipo pela cena e só pelo teclado, e conferir que nada mudou no projeto (V5, V6).

- [x] T027 [P] [US1] Escrever testes em `apps/web/features/house-viewer/editor/element-names.test.ts` e implementar `apps/web/features/house-viewer/editor/element-names.ts`, com os textos da R-09: paredes internas, externas e divisória, lados, aberturas, empates, ambientes com nome igual e espaço sem ambiente. Todas as descrições da Fixture F são únicas e iguais com as listas em outra ordem (FR-027, FR-088, EC-09 a EC-12)
- [x] T028 [P] [US1] Escrever testes em `apps/web/features/house-viewer/scene/element-at.test.ts` e implementar `apps/web/features/house-viewer/scene/element-at.ts`, de trecho atingido para `data-model.md` `Selection.kind`, com cada papel da tabela da R-07, inclusive a marca de vão da vista superior e o contato entre paredes (FR-022, EC-02 a EC-04)
- [x] T029 [US1] Implementar `apps/web/features/house-viewer/scene/element-picker.tsx`: um raio só contra objetos visíveis, com os pais, clique por distância e um ponteiro, passagem do ponteiro no máximo uma vez por quadro, que só pede novo desenho quando o elemento muda, e fora da store (FR-020, FR-023 a FR-026, FR-122, EC-01, EC-08)
- [x] T030 [US1] Implementar `apps/web/features/house-viewer/scene/element-highlight.tsx`, com contorno duplo, contorno fino para o ponteiro, marca no chão para parede oculta e recursos liberados (FR-030 a FR-032, EC-05, EC-06, R-08)
- [x] T031 [US1] Implementar `apps/web/features/house-viewer/editor/element-list.tsx`, lista por ambiente com lados, aberturas e paredes inteiras, operável só pelo teclado, e `apps/web/features/house-viewer/editor/announcer.tsx`, que anuncia uma vez e não move o foco (FR-020, FR-021, FR-023, NFR-003, EC-07)
- [x] T032 [US1] Montar `apps/web/features/house-viewer/editor/house-editor.tsx` e usá-lo em `apps/web/app/visualizacao/page.tsx`: barra com "Casa de exemplo" sempre visível, o nome do projeto e o aviso de que as mudanças se perdem ao fechar, cena como maior região, lista e painel, e projeto vazio ou não apresentável como na SPEC-003, sem edição (EC-52), conforme `specs/004-interactive-residential-editor/contracts/ui-editor.md` § Regiões (FR-010, FR-011, FR-014, FR-015)
- [x] T033 [US1] Escrever `apps/web/e2e/editor-selection.spec.ts`: todos os elementos pela lista só com o teclado, clique nos três modos, girar sobre uma parede, parede oculta, vidro, lado e parede, cancelar por clique fora, `Esc` e botão, zero gerações de cena e zero quadros em 5 s com a cena parada, com e sem seleção (ADR-0002, SC-001, SC-002, SC-022, US-001)

**Checkpoint**: US-001 demonstrável sem nenhum campo editável.

---

## Phase 5: User Story 2 — Entender as medidas do que selecionei (Priority: P1, etapa 004.1, parte 1c)

**Goal**: medidas do elemento, com unidade, origem e confirmação.

**Independent Test**: comparar cada valor do painel da Fixture F com a análise do Geometry Core.

- [x] T034 [US2] Escrever testes em `apps/web/features/house-viewer/editor/element-properties.test.ts` e implementar `apps/web/features/house-viewer/editor/element-properties.ts`, com as propriedades de cada elemento da tabela do FR-040, só a partir da análise: quarto com 14,00 m² e 15,00 m, valor não calculado, passagem nunca chamada de porta e medida não confirmada (FR-040, FR-043, FR-044, SC-003)
- [x] T035 [US2] Implementar `apps/web/features/house-viewer/editor/property-panel.tsx`, só leitura nesta fase, com `apps/web/features/house-viewer/house-summary.tsx` e `apps/web/features/house-viewer/measurement-panel.tsx` quando não há seleção, e ação entre lado e parede (FR-021, FR-041, FR-042, FR-047)
- [x] T036 [US2] Escrever testes em `apps/web/features/house-viewer/review-texts.test.ts` e implementar `apps/web/features/house-viewer/review-texts.ts`, com situação e origem de `specs/004-interactive-residential-editor/contracts/ui-editor.md` § Vocabulário da tela, e usá-lo em `apps/web/features/house-viewer/measurement-notices.ts`, `apps/web/features/house-viewer/measurement-panel.tsx` e `apps/web/features/house-viewer/house-summary.tsx`, com o texto de uma só versão. Registrar em `specs/004-interactive-residential-editor/validation/stage-1.md` cada teste da SPEC-003 cujo texto mudou (FR-016, FR-104, FR-154, C-11, EC-82, R-20)
- [x] T037 [US2] Escrever `apps/web/e2e/editor-inspector.spec.ts`: cada tipo de elemento, distinção entre editável e calculado pelo nome acessível, axe sem violação AA e nenhuma palavra proibida do vocabulário em texto visível, nome acessível ou anúncio, em cada estado (US-002, NFR-003, SC-030)
- [x] T038 [US2] Medir a abertura de `/visualizacao` e a seleção no método da SPEC-003 e registrar em `specs/004-interactive-residential-editor/validation/performance.md`, comparando com os 495 ms, e o tamanho do módulo de geração da cena baixado sem WebGL (R-06). Acima de 500 ms, parar e levar ao responsável (NFR-005, V15)
- [x] T039 [US2] Encerrar a etapa 004.1: verificação de design, V1, V4 a V6 e V17, captura em GPU do destaque sobre cores claras e escuras, e registro em `specs/004-interactive-residential-editor/validation/stage-1.md`. Atualizar `docs/architecture.md` com o pacote e a direção das dependências (FR-155, FR-156)
- [x] T040 [US2] Avaliar o tamanho do PR 1 e, se não for revisável, levar a divisão ao responsável. Com autorização, abrir o PR 1 e registrar a CI em `specs/004-interactive-residential-editor/validation/stage-1.md`

**Checkpoint**: a pessoa seleciona e mede. Nada é editável na tela.

---

# PR 2 — Mudar medidas e voltar atrás

---

## Phase 6: User Story 3 — Mudar uma medida com segurança (Priority: P1, etapa 004.2)

**Goal**: altura, espessura, largura, cota e confirmação individual.

**Independent Test**: as alterações de E6 pela tela, com valores, cena e câmera conferidos (V7).

- [x] T041 [P] [US3] Escrever testes em `packages/editor/src/length-input.test.ts` e implementar `parseMeters` em `packages/editor/src/length-input.ts`: `2,75`, `2.75`, `1.500`, `1.234,5`, quatro casas, sinal, expoente, `NaN`, vazio, texto e milhares de caracteres, sem conta binária (NFR-001, FR-045, EC-14 a EC-17, SEC-001)
- [x] T042 [US3] Escrever testes e implementar `opening-size` em `packages/editor/src/edits.ts`, com testes em `packages/editor/src/edits.test.ts`: E6, início parado com posição ainda confirmada, parede invertida, vão alargado diante de um limite virtual aceito e informado (FR-058, FR-067), e recusas sem mudar outra abertura (FR-060, FR-063, FR-069, EC-54)
- [x] T043 [US3] Escrever testes e implementar `dimension-value` e `confirm` em `packages/editor/src/edits.ts`, com testes em `packages/editor/src/edits.test.ts`: cota de E6, outra cota do mesmo trecho intacta, confirmação que só muda a situação, e lista com um valor diferente recusada inteira (FR-071, FR-073, FR-076, FR-077, FR-087, FR-102, EC-33 a EC-36, EC-66, EC-69)
- [x] T044 [US3] Escrever testes em `apps/web/features/house-viewer/measurement-notices.test.ts` e estender `apps/web/features/house-viewer/measurement-notices.ts` com o aviso neutro de cota que difere do desenho, revisada ou não, pela classificação, com trecho, valores, diferença e situação, e a lista de todas as cotas, conforme `data-model.md` § Avisos principais. Registrar os testes da SPEC-003 afetados em `specs/004-interactive-residential-editor/validation/stage-2.md` (FR-074, FR-075, FR-103, EC-70, EC-81, SC-026, C-10)
- [x] T045 [US3] Implementar `apps/web/features/house-viewer/editor/measure-field.tsx`: rótulo, metros, ajuda com a ponta fixa, origem e situação, `Enter`, "Aplicar", `Esc` e "Marcar como revisada", com um valor pendente por campo na store conforme `data-model.md` § Ciclo de uma alteração (FR-042, FR-045, FR-046, FR-055, FR-071, EC-18)
- [x] T046 [US3] Escrever testes em `apps/web/features/house-viewer/editor/pending-value.test.ts` e implementar `apps/web/features/house-viewer/editor/pending-value.ts` e `apps/web/features/house-viewer/editor/pending-dialog.tsx`, com cada linha da tabela de escolhas de `data-model.md` § Ciclo de uma alteração. Um valor por campo aberto, inclusive cotas e nome do projeto, e vários aplicados em ordem até o primeiro recusado. Passar a outro campo que continue na tela e mover a câmera não perguntam (FR-059, EC-13, EC-44, P-06)
- [x] T047 [US3] Ligar altura, espessura, largura e altura de abertura a `apps/web/features/house-viewer/editor/property-panel.tsx`, as cotas editáveis a `apps/web/features/house-viewer/measurement-panel.tsx` e, na cena, a ponta fixa e o sentido de crescimento em `apps/web/features/house-viewer/scene/edit-guide.tsx` (FR-060, FR-063, FR-102)
- [x] T048 [US3] Escrever testes e implementar `all-walls-height` em `packages/editor/src/edits.ts`, com testes em `packages/editor/src/edits.test.ts`: as quatro linhas de E12, alturas iguais com origem e confirmação intactas, recusa inteira com paredes e aberturas, e um só passo (FR-105, EC-74 a EC-76, SC-028)
- [x] T049 [US3] Escrever testes em `apps/web/features/house-viewer/editor/all-walls-height.test.ts` e implementar `apps/web/features/house-viewer/editor/all-walls-height.ts` e `apps/web/features/house-viewer/editor/all-walls-height-action.tsx`: resumo com destino, quantidade e intervalo, destaque para alturas diferentes, motivo quando indisponível, sem janela, e `Enter` ainda individual (FR-105, EC-75, EC-76)
- [x] T050 [US3] Escrever testes em `apps/web/features/house-viewer/editor/edit-summary.test.ts` e implementar `apps/web/features/house-viewer/editor/edit-summary.ts`, o texto anunciado depois de aplicar: ambientes que mudaram, revisões perdidas e cota que passou a divergir (FR-058, FR-074, FR-075)
- [x] T051 [US3] Escrever `apps/web/e2e/editor-measures.spec.ts`: alterações de E6, valor pendente em cada ação, marcar como revisada, altura em todas as paredes desfeita de uma vez, cota de V9, com 3,975 no desenho e o aviso principal, câmera e modo iguais, e nenhuma validação ou geração de cena ao digitar (US-003, SC-009, SC-022, SC-026, SC-028, V8, V9, V20)

**Checkpoint**: medidas simples mudam com segurança. O histórico já é registrado.

---

## Phase 7: User Story 4 — Entender por que uma mudança não foi aceita (Priority: P1, etapa 004.2)

**Goal**: recusa sem efeito e com motivo compreensível.

**Independent Test**: cada recusa de E5 pela tela, com casa, histórico e cena iguais.

- [x] T052 [US4] Escrever testes em `apps/web/features/house-viewer/editor/rejection-texts.test.ts` e implementar `apps/web/features/house-viewer/editor/rejection-texts.ts`, com todo motivo de `moveWall` e de `proposeEdit` e cada linha de `specs/004-interactive-residential-editor/contracts/ui-editor.md` § Motivos de recusa, a ordem da R-14, até três aberturas, limites em metros, e toda `ISSUE_CODES` com texto sem código nem identificador (FR-046, FR-056, FR-057, NFR-008, SEC-008)
- [x] T053 [US4] Mostrar a recusa junto ao campo em `apps/web/features/house-viewer/editor/measure-field.tsx`, ligada a ele, anunciada uma vez, com o valor digitado preservado (FR-056, US-004 cenários 3 e 5)
- [x] T054 [US4] Escrever `apps/web/e2e/editor-rejections.spec.ts`: altura de `south` para 2,00, porta larga demais, entradas inválidas, e projeto, histórico, cena e console iguais depois de cada uma (FR-051, SC-005, US-004)

**Checkpoint**: nenhuma recusa deixa rastro no projeto.

---

## Phase 8: User Story 6 — Desfazer e refazer (Priority: P1, etapa 004.2)

**Goal**: voltar e refazer qualquer alteração.

**Independent Test**: dez alterações misturadas, desfeitas e refeitas, com a casa comparada a cada passo.

- [x] T055 [US6] Escrever propriedades em `packages/editor/tests/history.properties.test.ts`, com sequências geradas e semente fixa, em dois grupos separados: até 100 alterações, e além de 100 ou do teto de caracteres (FR-153, SC-006, SC-023)
- [x] T056 [US6] Implementar `apps/web/features/house-viewer/editor/history-controls.tsx` e os atalhos em `apps/web/features/house-viewer/editor/use-history-shortcuts.ts`: descrição do passo no nome acessível, desabilitado sem passos, atalho do texto dentro de campos e seleção mantida. Na store, desfazer refaz a análise e só gera a cena se a geometria mudou (FR-028, FR-110, FR-113, FR-114, FR-117, EC-43, EC-45)
- [x] T057 [US6] Escrever `apps/web/e2e/editor-history.spec.ts`: ordem inversa, refazer, descarte depois de nova alteração, câmera e modo fora do histórico, confirmação desfeita sozinha e valor pendente com desfazer (US-006, EC-44, EC-59)

**Checkpoint**: toda alteração existente pode ser desfeita.

---

## Phase 9: User Story 7 — Ajustar portas, janelas, passagens e nomes (Priority: P2, etapa 004.2)

**Goal**: posição pelo canto, distância do chão e nome do ambiente.

**Independent Test**: mover uma janela, mudar a distância dela do chão e renomear um ambiente.

- [x] T058 [US7] Escrever testes e implementar `opening-gap`, elevação de janela, `room-name` e `project-name` em `packages/editor/src/edits.ts`, com testes em `packages/editor/src/edits.test.ts`: E5 e E8, ligação trocada recusada, porta sem elevação, nome vazio, só com espaços, com 100 e 101 caracteres e repetido (FR-064, FR-065, FR-067, FR-100, FR-101, FR-109, EC-12, EC-55)
- [x] T059 [US7] Ligar posição, distância do chão e nome a `apps/web/features/house-viewer/editor/property-panel.tsx`, com o canto citado na ajuda e sem campo de elevação em porta e passagem. Nome novo na cena, na lista e nos avisos, sem refazer a cena (FR-064, FR-065, FR-083, FR-100)
- [x] T060 [US7] Implementar `apps/web/features/house-viewer/editor/project-name.tsx` na barra: nome editável com as regras do ambiente, passo só quando muda, valor pendente como os demais e "Casa de exemplo" ao lado, sempre (FR-015, FR-109)
- [x] T061 [US7] Escrever `apps/web/e2e/editor-openings.spec.ts`, inclusive renomear e desfazer o nome do projeto, e um nome de ambiente e de projeto com marcação exibido só como texto em todas as regiões (US-007, FR-109, SEC-006)
- [x] T062 [US7] **Ponto de verificação obrigatório**: medir aplicar, desfazer, selecionar e abrir, na Fixture F, no projeto no limite e na grade, e provar 100 alterações sem crescimento (EC-53) com a sonda de `apps/web/e2e/webgl-probe.ts`, em `apps/web/e2e/editor-lifecycle.spec.ts`. Registrar em `specs/004-interactive-residential-editor/validation/performance.md`. Meta da R-13 não atingida para o trabalho até a decisão do responsável (SEC-004, NFR-005, NFR-006, SC-010 a SC-012, V15)
- [x] T063 [US7] Encerrar a etapa 004.2: verificação de design, V1, V7 a V9, V17 e V20, e registro em `specs/004-interactive-residential-editor/validation/stage-2.md`
- [x] T064 [US7] Avaliar o tamanho do PR 2 e, se não for revisável, levar a divisão ao responsável. Com autorização, abrir o PR 2 e registrar a CI em `specs/004-interactive-residential-editor/validation/stage-2.md`
- [x] T065 [US7] Com o PR 2 integrado e antes do PR 3, preparar o roteiro e pedir ao responsável a pessoa para a sessão de 15 minutos (V21). Registrar os quatro critérios do SC-031 e os obstáculos em `specs/004-interactive-residential-editor/validation/stage-2.md`. Falha: rever o fluxo e repetir quando possível. Sem participante: pendência explícita, sem declarar sucesso e sem bloquear (FR-163)

**Checkpoint**: edição simples completa, reversível e medida.

---

# PR 3 — Pintar e mover paredes

---

## Phase 10: User Story 5 — Pintar paredes e pisos (Priority: P1, etapa 004.3)

**Goal**: cor por trecho, por ambiente inteiro, do piso e do lado de fora.

**Independent Test**: E10 pela tela, sem nenhuma medida mudar (V10).

- [x] T066 [US5] Escrever testes e implementar `wall-color` e `floor-color` em `packages/editor/src/edits.ts`, com testes em `packages/editor/src/edits.test.ts`: E10, vários trechos em um passo, `null` restaurando o padrão, cor inválida e projeto e análise com a mesma referência (FR-090, FR-092, FR-093, FR-095, FR-096, SC-008)
- [x] T067 [US5] Escrever testes e implementar `reverseWallIn` em `packages/editor/src/appearance.ts`, com testes em `packages/editor/src/appearance.test.ts`: depois de `reverseWall`, cada cor continua voltada para o mesmo ambiente (FR-097, EC-60)
- [x] T068 [US5] Escrever testes em `apps/web/features/house-viewer/scene/palette.test.ts` e estender `apps/web/features/house-viewer/scene/palette.ts` com as doze cores da R-10, todas com 3:1 sobre o topo, e com a cor escolhida por trecho e por piso. Topos, pontas livres, vãos, molduras, soleiras e espaços sem ambiente ficam no padrão (FR-090, FR-091, FR-094, EC-10, EC-38)
- [x] T069 [US5] Fazer `apps/web/features/house-viewer/scene/house-model.tsx` atualizar só as cores do trecho mudado, com a prévia durante o arraste, sem tocar em posições nem criar material (FR-083, SC-022)
- [x] T070 [US5] Implementar `apps/web/features/house-viewer/editor/color-picker.tsx`, com amostras nomeadas, marca além da cor, campo nativo, código em texto, uma alteração no fim do arraste, "Restaurar a cor padrão" e "Pintar todas as paredes", e ligá-lo a `apps/web/features/house-viewer/editor/property-panel.tsx` e à amostra de piso de `apps/web/features/house-viewer/house-summary.tsx` (FR-091, FR-093, FR-098, FR-114, EC-39 a EC-41)
- [x] T071 [US5] Escrever `apps/web/e2e/editor-colors.spec.ts`: lados diferentes, ambiente inteiro em um passo, piso, lado de fora, restaurar, desfazer, medidas iguais e zero gerações de cena (US-005, SC-008, SC-021, SC-022)
- [x] T072 [US5] Encerrar a etapa 004.3: verificação de design, captura em GPU por modo com cores claras, escuras e destaque, V1, V10 e V17, e registro em `specs/004-interactive-residential-editor/validation/stage-3.md`. Atualizar `docs/design-system.md` com a paleta e o destaque

**Checkpoint**: a casa pode ser pintada sem mudar nenhuma medida.

---

## Phase 11: User Story 8 — Mudar a posição de uma parede (Priority: P2, etapa 004.4)

**Goal**: ver o resultado, deslocar, entender a recusa e revisar a posição.

**Independent Test**: E1, E2, E4, E9 e E13 pela tela (V11, V12, V19).

- [x] T073 [US8] Escrever testes e implementar `move-wall` em `packages/editor/src/edits.ts`, com testes em `packages/editor/src/edits.test.ts`: E1 a E5 e E7, intenção igual a `changed`, ligações, cotas intactas e um só passo no histórico. Com a regra do Geometry Core desligada no teste, as ligações ainda recusam os quatro casos de E4 (FR-053, FR-061, FR-067, FR-068, FR-073, SC-019)
- [x] T074 [US8] Escrever testes em `packages/editor/src/position-confirmation.test.ts` para E9, com uma e com duas paredes e gravação no meio: confirmar parte, inclusive só a ponta, com a posição da abertura ainda na lista, confirmar tudo, lista desatualizada, confirmação desfeita sozinha e deslocamento desfeito com as confirmações de volta (FR-076 a FR-079, FR-086, FR-087, EC-58, EC-59, EC-66, EC-67, SC-024)
- [x] T075 [US8] Escrever testes em `apps/web/features/house-viewer/editor/move-preview.test.ts`, com relógio falso, e implementar `apps/web/features/house-viewer/editor/move-preview.ts` com `data-model.md` `Prévia.combinação`, `Prévia.situação`, `Prévia.resultado` e `Prévia.modoLento`: E13, pausa e saída do campo, uma conta por combinação, textos diferentes com o mesmo valor, temporizador cancelado, modo lento ligado e desligado, recusa sem distância antiga, resultado aproveitado por aplicar, e sair do campo sem aplicar nem tocar em projeto, cena, histórico ou gravação (FR-106, FR-107, EC-77 a EC-80, SC-029, R-19)
- [x] T076 [US8] Implementar `apps/web/features/house-viewer/editor/move-wall-field.tsx`, com lado em termos da casa, distância, a prévia em texto anunciada uma vez, o aviso fixo do profissional associado ao campo e o motivo no lugar do campo quando não há deslocamento, e a seta em `apps/web/features/house-viewer/scene/edit-guide.tsx`. Sem arraste na cena e sem limite por lado (FR-061, FR-088, FR-106, FR-108, P-28)
- [x] T077 [US8] Escrever testes em `apps/web/features/house-viewer/editor/position-list.test.ts` e implementar `apps/web/features/house-viewer/editor/position-list.ts` e `apps/web/features/house-viewer/editor/confirm-position.tsx`: distâncias livres das duas paredes, toda ponta compartilhada desmarcada, as demais marcadas, aviso de outra ponta pendente e de espessura não revisada, "Marcar todos" e o total no botão (FR-078, FR-079, FR-086, EC-68)
- [x] T078 [US8] Escrever `apps/web/e2e/editor-move-wall.spec.ts`: E1 com a cota divergente avisada e mudada para 4,05 (US-003 cenário 9), E2, os quatro casos de E4 citando a abertura, divisória e parede diagonal sem campo, cores nos mesmos ambientes, câmera parada nos três modos, EC-32, EC-37 e EC-72, as duas listas de E9, a prévia igual ao aplicado, nos dois modos, e o aviso do profissional acessível (US-008, SC-009, SC-019, SC-021, SC-024, SC-029, FR-108, V11, V12, V19)
- [x] T079 [US8] Encerrar a etapa 004.4: verificação de design, V1, V11, V12, V17 e V19, medição do deslocamento, da primeira prévia, da saída do campo e do resultado aproveitado em `specs/004-interactive-residential-editor/validation/performance.md` e registro em `specs/004-interactive-residential-editor/validation/stage-4.md`. Com autorização, abrir o PR 3 e registrar a CI

**Checkpoint**: os quatro casos do SC-019 são recusados na tela, e as cores acompanham a parede.

---

# PR 4 — Guardar e trocar por arquivo

---

## Phase 12: User Story 9, parte 1 — Guardar e reabrir a casa (Priority: P2, etapa 004.5)

**Goal**: gravação automática que nunca perde nem apaga em silêncio.

**Independent Test**: editar, fechar e reabrir; danificar o registro; duas abas; bloquear o armazenamento (V13).

- [x] T080 [US9] Escrever testes em `packages/editor/src/house-file.test.ts` e implementar `readHouse` e `writeHouse` em `packages/editor/src/house-file.ts`, conforme `specs/004-interactive-residential-editor/contracts/house-file.md`: cada passo da leitura, cada limite no máximo e logo além, ida e volta idêntica e mesmo texto para a mesma casa (FR-131, FR-132, FR-139, FR-143, SEC-013)
- [x] T081 [US9] Escrever `packages/editor/tests/hostile-house.test.ts`: `__proto__`, aninhamento extremo, campo a mais, versão desconhecida, projeto válido com cor inválida, referência inexistente, itens demais e nome com marcação, sem exceção nem dado aproveitado em parte (EC-49, EC-50, EC-62, EC-63, SEC-002, T-04 a T-06 e T-08 da R-16)
- [x] T082 [US9] Escrever testes em `apps/web/features/house-viewer/editor/storage/save-queue.test.ts`, com armazenamento falso, e implementar `apps/web/features/house-viewer/editor/storage/save-queue.ts` com cada transição de `data-model.md` `SaveStatus`: uma gravação por vez, só o estado mais novo espera, falha com nova tentativa, conflito que para tudo e gravação desligada, que nenhuma alteração religa (EC-73, FR-133, FR-130, FR-134, FR-135, FR-138, EC-46, EC-47)
- [x] T083 [US9] Implementar `apps/web/features/house-viewer/editor/storage/house-storage.ts` sobre a API nativa do IndexedDB: ler, gravar com a revisão conferida na mesma transação e apagar, com sucesso só em `complete` (FR-134, FR-138, R-11, ADR-0011)
- [x] T084 [US9] Implementar `apps/web/features/house-viewer/editor/open-saved-house.tsx` com as quatro linhas de `data-model.md` § Abertura da página, com a leitura em paralelo ao código 3D, e `apps/web/features/house-viewer/editor/save-status.tsx` com os textos de `specs/004-interactive-residential-editor/contracts/ui-editor.md` § Gravação. Retirar o aviso provisório da barra (FR-132 a FR-136, FR-144, EC-48)
- [x] T085 [US9] Implementar "Apagar dados salvos" em `apps/web/features/house-viewer/editor/file-menu.tsx`, com confirmação, exemplo original, histórico limpo e nenhuma gravação até a próxima alteração, e o texto de onde os dados ficam (FR-136, FR-137, SEC-010, SEC-012)
- [x] T086 [US9] Escrever `apps/web/e2e/editor-storage.spec.ts`: reabrir idêntica, histórico vazio, registro danificado com as três escolhas, e intacto depois de várias alterações com a gravação desligada (EC-73), IndexedDB ausente e com falha, duas abas, apagar e fechar durante a gravação (US-009 cenários 1 a 5 e 9, SC-015, V13)
- [x] T087 [US9] Encerrar a etapa 004.5: conferir a gravação e a navegação privada em Chrome, Firefox e Safari, medir o bloqueio ao salvar e a abertura, rodar V1, V12 com recarga, V13 e V17, e registrar em `specs/004-interactive-residential-editor/validation/stage-5.md`. Atualizar `SECURITY.md` com a nova fronteira

**Checkpoint**: a casa sobrevive ao fechar, e nenhum dado some sem escolha.

---

## Phase 13: User Story 9, parte 2 — Exportar, importar e restaurar (Priority: P2, etapa 004.6)

**Goal**: trocar de casa por arquivo sem perder a atual por engano.

**Independent Test**: exportar, restaurar e importar; arquivos hostis; falha de gravação na troca (V14).

- [x] T088 [US9] Escrever testes em `apps/web/features/house-viewer/editor/storage/house-download.test.ts` e implementar `apps/web/features/house-viewer/editor/storage/house-download.ts`: nome com data, hora e minuto locais, com relógio recebido por parâmetro e sem dado do projeto, conteúdo de `writeHouse` e endereço temporário liberado (FR-140, SEC-008, SEC-014, EC-64, EC-65, EC-83)
- [x] T089 [US9] Escrever testes em `apps/web/features/house-viewer/editor/replace-house.test.ts` e implementar `apps/web/features/house-viewer/editor/replace-house.ts`, a sequência única de importar e restaurar: validar, gerar a cena, confirmar, gravar e só então trocar e limpar o histórico. Cancelar, recusar e falhar em cada passo deixam tudo igual. Gravação de outra aba para a troca com o aviso dela. Só a falha de gravação oferece a segunda confirmação (FR-142, FR-144, FR-145, EC-61, EC-71, SC-027)
- [x] T090 [US9] Implementar em `apps/web/features/house-viewer/editor/file-menu.tsx` e `apps/web/features/house-viewer/editor/replace-house-dialog.tsx` "Exportar para arquivo", "Abrir projeto salvo em arquivo" com o tamanho conferido antes de ler, e "Voltar ao exemplo original", com "Projeto atual", "Projeto do arquivo" e o nome do arquivo só como texto, com os textos e o foco inicial de `specs/004-interactive-residential-editor/contracts/ui-editor.md` § Trocar de casa (FR-140 a FR-142, FR-144, FR-146, FR-147, EC-84, SEC-012 a SEC-014)
- [x] T091 [US9] Escrever `apps/web/e2e/editor-files.spec.ts`: ida e volta idêntica com nome, cores e confirmações, projetos com o mesmo nome, nome de arquivo com marcação, cada recusa, cancelar, outra aba que gravou antes, falha de gravação com e sem a segunda confirmação, registro anterior ainda presente, e CSP sem exceção nova e rede sem violação (SEC-007, US-009 cenários 6 a 8, 10 e 11, SC-020, SC-027, V14)
- [x] T092 [US9] Encerrar a etapa 004.6: conferir baixar e importar em Chrome, Firefox e Safari, verificação de design, V1, V14 e V17, e registro em `specs/004-interactive-residential-editor/validation/stage-6.md`. Com autorização, abrir o PR 4 e registrar a CI

**Checkpoint**: nenhum caminho perde dados sem confirmação.

---

# PR 5 — Convergência

---

## Phase 14: User Story 10 — Editar sem mouse e sem ver a cena (Priority: P2, etapa 004.7)

**Goal**: comprovar o fluxo inteiro por teclado, sem cena e em tela estreita. Os requisitos já valem desde a Phase 4.

**Independent Test**: de selecionar a refazer, só com o teclado e com o WebGL desligado (V16).

- [x] T093 [US10] Escrever `apps/web/e2e/editor-a11y.spec.ts`: fluxo completo só com o teclado, foco visível, anúncio único, foco devolvido pelos diálogos, movimento reduzido, axe e vocabulário da tela em cada estado, inclusive diálogos, recusas, gravação e troca de projeto, e tudo de novo sem WebGL, com a edição ainda conferindo a cena (US-010, SC-013, SC-030, FR-085, EC-51)
- [x] T094 [US10] Escrever `apps/web/e2e/editor-narrow.spec.ts` com 360 px e toque emulado: ver, selecionar pela lista, pintar, mudar uma medida, ler o erro e desfazer, sem rolagem lateral e com o campo visível. Corrigir o que falhar em `apps/web/features/house-viewer/editor/house-editor.tsx` (NFR-004, SC-025)

**Checkpoint**: o editor funciona sem mouse, sem cena e em 360 px.

---

## Phase 15: User Story 11 — Construir sobre a base de edição (Priority: P3, etapa 004.7)

**Goal**: contrato estável para as próximas specs.

**Independent Test**: aplicar, recusar, desfazer e gravar só pela interface pública, sem navegador.

- [x] T095 [P] [US11] Escrever `packages/editor/tests/public-contract.test.ts`: lista exata de símbolos de `specs/004-interactive-residential-editor/contracts/editor-api.md`, mesma sequência com o mesmo resultado, e projeto editado lido de novo e equivalente (NFR-002, US-011)
- [x] T096 [P] [US11] Escrever `packages/editor/README.md`, com responsabilidades, entradas, alterações, intenção, histórico, formato, limites, custo e um exemplo executado em `packages/editor/tests/readme-example.test.ts`. Completar `packages/editor/bench/edits.bench.ts` (FR-156, US-011)

**Checkpoint**: base de edição documentada e protegida por teste.

---

## Phase 16: Polish & Cross-Cutting Concerns (etapa 004.7)

**Purpose**: revisão consolidada. Nenhum controle começa aqui.

- [x] T097 Repetir todas as medições em condições finais e completar `specs/004-interactive-residential-editor/validation/performance.md`, com máquina, método e o que não foi medido (NFR-005, SC-010 a SC-012, V15)
- [x] T098 Conferir Chrome, Edge, Firefox e Safari, um registro por navegador em `specs/004-interactive-residential-editor/validation/browsers.md`, e atualizar `README.md`. Sem acesso a um deles, registrar como não verificado (V18)
- [x] T099 [P] Rever cada ameaça T-01 a T-15 da R-16 e cada SEC no código e nos testes, com os riscos residuais em `SECURITY.md` (SEC-009, SC-016)
- [x] T100 [P] Atualizar `docs/architecture.md`, `README.md` e `CLAUDE.md` com o estado final (FR-156)
- [x] T101 Escrever `specs/004-interactive-residential-editor/validation/traceability.md`, de cada FR, SEC, NFR, SC e EC para o teste ou a evidência (SC-018)
- [x] T102 Conferir "Fora do Escopo", símbolos sem uso, textos da interface pelo vocabulário da tela (SC-030), valores à mão sem mudança e testes anteriores sem enfraquecimento, e registrar em `specs/004-interactive-residential-editor/validation/stage-7.md` (FR-150, FR-154, NFR-007, NFR-008, SC-017)
- [x] T103 Pedir ao responsável uma pessoa de fora para o SC-014. A sessão do PR 2 não o substitui. Sem ela, registrar como pendente em `specs/004-interactive-residential-editor/validation/stage-7.md`. **Pendente registrado em 2026-12-17: o SC-014 e a V21 seguem não medidos**
- [x] T104 Executar o roteiro V1 a V21 de `specs/004-interactive-residential-editor/quickstart.md` por inteiro e conferir os critérios de cada etapa e a CI dos PRs anteriores, com registro em `specs/004-interactive-residential-editor/validation/stage-7.md` (FR-160)
- [x] T105 Executar `/speckit-converge`, concluir os achados e registrar em `specs/004-interactive-residential-editor/validation/stage-7.md`
- [x] T106 Com autorização, abrir o PR 5 e registrar a CI em `specs/004-interactive-residential-editor/validation/stage-7.md`. Depois do merge, apresentar as pendências e pedir a aprovação formal, sem a qual a SPEC-005 não começa (FR-162)

---

## Dependencies & Execution Order

```text
Phase 1 ─► [PR 0, integrado] ─► 2 ─► 3 ─► US1 (4) ─► US2 (5) ─► [PR 1]
[PR 1] ─► US3 (6) ─► US4 (7) ─► US6 (8) ─► US7 (9) ─► [PR 2]
[PR 2] ─► US5 (10) ─► US8 (11) ─► [PR 3] ─► US9 (12 e 13) ─► [PR 4] ─► US10 (14) ─► US11 (15) ─► Phase 16 ─► [PR 5]
```

- **PR 0** é integrado antes de qualquer outra fase.
- **US1** é a base de todas as telas, e **US2** mostra o painel que **US3** torna editável.
- **US4** e **US6** usam a US3. O histórico já existe na Phase 3, e a US6 só o mostra.
- **US5** só depende da US1 e da US2. Vem depois do PR 2 para já nascer reversível na tela.
- **US8** depende do PR 0, da US3 e da US5, para provar que as cores acompanham a parede.
- **US9** pode ser adiada sem afetar as anteriores.
- Dentro de cada fase: testes, depois código, depois integração e encerramento.

## Parallel Opportunities

Tarefas com [P] mexem em arquivos diferentes. As maiores oportunidades:

```text
Phase 1:  opening-links  |  clearances  |  opening-position
Phase 4:  element-names  |  element-at
Phase 6:  length-input, ao lado das alterações em edits.ts
Phase 15: public-contract  |  README e exemplo
Phase 16: segurança  |  documentação
```

`packages/editor/src/edits.ts` é mudado em várias fases, sempre em sequência.

## Implementation Strategy

- **MVP**: até a Phase 9, no PR 2. A US1 sozinha já é demonstrável, mas o primeiro editor útil seleciona, mede, muda e desfaz.
- **Incrementos**: cada PR deixa a `main` funcional. Até o PR 4, a página diz que as mudanças se perdem ao fechar.
- **Riscos primeiro**: regras geométricas no PR 0, câmera e abertura no PR 1, desempenho e recursos no PR 2.
- **Ouvir cedo**: a sessão depois do PR 2 vem antes de mover paredes e gravar. Não bloqueia por falta de participante.
- **Pontos de parada**: aumento acima de 25% no `bench`, abertura mais de 15 ms acima da `main`, medida junto (até 2026-12-14, 510 ms), PR 1 ou PR 2 grande demais e meta da R-13 não atingida voltam ao responsável.

---

## Phase 17: Convergence

- [x] T107 Fazer a sessão de 15 minutos com uma pessoa de fora e registrar o SC-014 e os quatro critérios do SC-031 em `validation/stage-7.md` per SC-014, SC-031, V21 (missing). **Verificação posterior**: adiada por decisão do responsável em 2026-12-17; o SC-014 e o SC-031 seguem não medidos
- [x] T108 Conferir à mão, no Firefox 162 e no Safari 27.2 reais, o teclado dos fluxos de `editor-a11y.spec.ts` e de `editor-selection.spec.ts`, e registrar em `validation/browsers.md` per SC-013 (partial). **Verificação posterior**: adiada por decisão do responsável em 2026-12-17; o SC-013 segue provado só no Chromium
- [x] T109 Investigar o aviso "too many active WebGL contexts" do `visualization-lifecycle.spec.ts` no WebKit, e provar ou corrigir a liberação de cada contexto ao trocar de casa, registrando em `validation/browsers.md` per SC-016, EC-41 (partial)
- [x] T110 Medir, ou registrar por que não dá para medir, o custo de uma prévia aceita em casa pesada, em `validation/performance.md` per R-13, V19 (partial)
- [x] T111 Levar ao responsável o enfraquecimento de `isSameScene` (um nível de cor em até 64 valores) para aceitar ou trocar a solução, e registrar a decisão em `validation/stage-7.md` per FR-154, SC-017 (partial)
- [x] T112 Medir a `main` e a versão final juntas na abertura de `/visualizacao`, pelo método da 004.3, em `validation/performance.md` per R-13 (partial)
- [x] T113 Verificar o Edge em uma máquina com ele instalado, ou manter o registro "não verificado" em `validation/browsers.md` per V18 (partial). **Não verificado**: registro mantido por decisão do responsável em 2026-12-17
- [x] T114 Corrigir a revisão que recomeçava depois de apagar a casa, que deixava uma aba antiga gravar por cima de uma casa criada em outra aba (achado P01, aprovado pelo responsável em 2026-12-19), com teste em `storage/house-storage.test.ts` e registro em `validation/stage-7.md` per FR-138, ADR-0011
- [x] T115 Tratar o registro guardado com revisão ou texto ilegíveis como danificado, e não como conflito com outra aba, na abertura, na gravação e na troca, e oferecer "Baixar os dados guardados" antes de apagá-lo ou substituí-lo (achados H08, M03 e M04, aprovados pelo responsável em 2026-12-19), com testes em `storage/house-storage.test.ts`, `storage/save-queue.test.ts`, `replace-house.test.ts` e `e2e/editor-storage.spec.ts`, e registro em `validation/stage-7.md` per FR-132, FR-133, EC-73
