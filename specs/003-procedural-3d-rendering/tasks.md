---
description: "Task list for SPEC-003 — Procedural 3D Rendering"
---

# Tasks: SPEC-003 — Procedural 3D Rendering

**Input**: Design documents from `specs/003-procedural-3d-rendering/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [delivery-stages.md](./delivery-stages.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: **obrigatórios** (FR-172 a FR-177 e Constitution, Princípio IX). Em cada fase, os testes vêm **antes** do código e precisam falhar primeiro. Os valores esperados são os de
[contracts/fixtures.md](./contracts/fixtures.md), feitos à mão.

**Organization**: as fases seguem as etapas 003.0 a 003.9 e os cinco pull requests aprovados. Cada história tem a sua fase. A ordem é a da dependência técnica: US8 e US9 são P1, mas a parte visível delas
depende da página, que é da 003.8. A proteção da US9 (nunca desenhar projeto não apresentável) já nasce na Phase 3.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: história atendida (US1 a US12 = US-001 a US-012)
- Caminhos relativos à raiz. Testes unitários ficam ao lado do código (`*.test.ts`)
- `data-model.md` é a fonte das regras de cada campo, citadas como `Entidade.campo`

## Regras para todas as tarefas

- Encerrar uma etapa exige os critérios do `delivery-stages.md`, e cada PR exige os três jobs da CI verdes, sem avisos (FR-191, SC-021).
- Uma etapa só começa com a anterior encerrada, exceto 003.3 e 003.4, que podem correr em paralelo. Nenhuma tarefa depois da Phase 1 começa antes do merge do PR 0.
- `/visualizacao` é o embrião da interface do produto. Só a região de verificação e a carga fixa da Fixture F são temporárias (FR-165).
- Em `packages/geometry`, só E1, E2 e E3 do [contrato da extensão](./contracts/geometry-extension.md) estão aprovadas. Qualquer outra mudança para e pede aprovação.
- Nenhum teste da SPEC-001 ou da SPEC-002 é enfraquecido. Nenhuma seleção, edição ou item de "Fora do Escopo" é acrescentado (FR-073, SC-023).
- Uma verificação não executada é registrada como não executada.
- Commit, push, abertura e merge de pull request dependem de autorização do responsável.

---

# PR 0 — Geometry Core Extension

## Phase 1: Geometry Core Extension (etapa 003.0, PR 0)

**Purpose**: entregar sozinhas as extensões E1 a E3 aprovadas, com a Definition of Done do PR 0 em `delivery-stages.md`. Nada mais muda em `packages/geometry`.

- [x] T001 [P] Registrar a linha de base em `specs/003-procedural-3d-rendering/validation/stage-0.md`: quantidade de testes e `bench` de `@repo/geometry` antes de qualquer mudança, com máquina e método
- [x] T002 Escrever testes em `packages/geometry/src/geometry/wall-bodies.test.ts` para E1: áreas em planta das Fixtures B, C, D, F (6,30 m²) e J, e de cruz, Y, diagonais do mesmo lado e degraus, dono do miolo pela regra da R-02, polígonos simples e anti-horários, e pares de contato no mesmo lugar e em sentido oposto
- [x] T003 Escrever propriedades em `packages/geometry/src/geometry/wall-bodies.properties.test.ts` com plantas geradas e semente fixa: soma dos corpos igual à região das paredes, ausência de sobreposição, e resultado independente da ordem e do sentido das paredes, de rotação e de translação
- [x] T004 Implementar `packages/geometry/src/geometry/wall-bodies.ts` a partir dos nós e cantos já calculados em `junctions.ts` e `contours.ts`, sem mudar nenhum resultado existente (E1, FR-003, ADR-0008)
- [x] T005 Expor `wallBodies` em `packages/geometry/src/measurement/analyze.ts`, ligando cada lado à sua superfície, inclusive as cortadas por limite virtual, com testes em `packages/geometry/src/measurement/analyze.test.ts`: cada superfície em exatamente um lado, e lista vazia quando há erro de parede (E1)
- [x] T006 Escrever testes em `packages/geometry/src/measurement/surfaces.test.ts` e acrescentar `start` e `end` a `OpeningDeduction` em `packages/geometry/src/measurement/surfaces.ts`: Fixtures E, F e K, vão diante de limite virtual e toque de até 1 mm na junção (E2)
- [x] T007 Escrever testes em `packages/geometry/src/math/primitives.test.ts` e implementar `innermostPoint` em `packages/geometry/src/math/primitives.ts`: retângulo, L, polígono com centroide fora, divisória, polígono inválido, 1.000 vértices e independência do vértice inicial (E3, R-06)
- [x] T008 Atualizar a lista de símbolos em `packages/geometry/tests/public-contract.test.ts`, `packages/geometry/README.md` e `specs/002-geometry-core/contracts/public-api.md`. Rodar a regressão obrigatória de `specs/003-procedural-3d-rendering/contracts/geometry-extension.md`, repetir o `bench` e registrar em `specs/003-procedural-3d-rendering/validation/stage-0.md` (V2). Aumento acima de 25% no projeto no limite é levado ao responsável
- [x] T009 Rodar `packages/geometry/tests/boundaries.test.ts` e conferir que o pacote continua sem dependência gráfica, de navegador ou de Node, e que `fixtures.md`, `errors.md` e `project-schema.md` da SPEC-002 não mudaram (FR-001, FR-003)
- [x] T010 Encerrar a etapa 003.0: rodar V1, V2 e V13 e conferir cada item da Definition of Done do PR 0 em `specs/003-procedural-3d-rendering/delivery-stages.md`, registrando em `specs/003-procedural-3d-rendering/validation/stage-0.md`
- [x] T011 Com autorização, abrir o PR 0, registrar a CI em `specs/003-procedural-3d-rendering/validation/stage-0.md` e só seguir para a Phase 2 depois da aprovação e do merge (FR-194)

**Checkpoint**: extensão integrada na `main`, com a regressão da SPEC-002 aprovada.

---

# PR 1 — Rendering Foundation

## Phase 2: Setup (etapa 003.1, parte 1a)

**Purpose**: provar o consumo do pacote pelo Next.js, que é a maior incerteza, e isolar as falhas gráficas antes de criar a cena nova.

- [x] T012 Acrescentar `@repo/geometry` a `apps/web/package.json` e `allowImportingTsExtensions` a `apps/web/tsconfig.json`. Provar, com uma página temporária, `pnpm build` e `pnpm start`, que `validateProject` e `analyzeProject` da casa de referência rodam no navegador sob a CSP de produção, sem exceção nem `transpilePackages`. Remover a página e registrar em `specs/003-procedural-3d-rendering/validation/stage-1.md` (D-11, R-11, SEC-006). Se falhar, parar e levar ao responsável
- [x] T013 Mover `apps/web/features/diagnostic/scene/webgl-support.ts` para `apps/web/lib/webgl-support.ts` e atualizar o import (D-12, R-12)
- [x] T014 Extrair de `apps/web/features/diagnostic/scene/` para `apps/web/components/scene/` os arquivos `scene-fallback.tsx`, `scene-error-boundary.tsx`, `context-loss-watcher.tsx` e `scene-slot.tsx`. Mensagem e carregador da cena viram propriedades, e o código 3D continua baixado só quando há suporte (FR-141, FR-154, FR-163, R-12)
- [x] T015 Fazer `apps/web/app/page.tsx` e `apps/web/features/diagnostic/scene/diagnostic-scene.tsx` usarem `apps/web/components/scene/`, com os textos atuais, e rodar `pnpm test:e2e` **sem alterar** nenhum arquivo de `apps/web/e2e/` (FR-163, SC-020)

**Checkpoint**: diagnóstico idêntico e geometria estendida rodando no app em produção.

---

## Phase 3: Foundational (etapas 003.1, parte 1c, e 003.2)

**Purpose**: o que bloqueia todas as histórias: pacote, entrada segura e transformação.

### Pacote e entrada (parte 1c)

- [x] T016 Criar `packages/renderer/package.json` (`@repo/renderer`, privado, `exports` por subcaminho sem `index.ts`, `three` e `@types/three` nas versões do app, sem dependência nova no repositório: R-15, SEC-010), `packages/renderer/tsconfig.json`, `packages/renderer/vitest.config.ts` e `packages/renderer/eslint.config.js` (D-01, R-01, ADR-0007)
- [x] T017 Criar `packages/config/eslint/renderer.js`, expô-lo em `packages/config/package.json` e provar as barreiras em `packages/renderer/tests/boundaries.test.ts`: reprova React, R3F, Drei, `node:*`, APIs do navegador, `Date`, `Math.random` e ciclo. Provar também que `packages/geometry/` não importa `@repo/renderer` (FR-001, SC-001, V3)
- [x] T018 [P] Implementar `packages/renderer/src/limits.ts` com as constantes de `data-model.md § Constantes`, cada uma com unidade e motivo, e teste em `packages/renderer/src/limits.test.ts` (SEC-002)
- [x] T019 [P] Implementar `packages/renderer/src/fixtures.ts` com M, N (dois casos), O, P e Q de `specs/003-procedural-3d-rendering/contracts/fixtures.md`, com `project` e `expected`, e teste em `packages/renderer/src/fixtures.test.ts` de que todas são aceitas por `validateProject` (FR-171)
- [x] T020 Escrever testes em `packages/renderer/src/open-project.test.ts`: cada valor de `data-model.md` `OpenedProject.kind`, `OpenedProject.isEmpty`, `OpenedProject.hasInconsistency` e `OpenedProject.hasUnconfirmed`, inclusive os dois avisos juntos, as 20 entradas da Fixture G que são projetos (o texto JSON passa antes por `JSON.parse`, e o polígono solto já é testado no Geometry Core), L, I, P, conflito de cotas, projeto vazio, rascunho sem erros, marca falsa de projeto e entrada não alterada (FR-010 a FR-014, EC-01, EC-03 a EC-10)
- [x] T021 Implementar `packages/renderer/src/open-project.ts` com `data-model.md` `OpenedProject.kind`, `OpenedProject.isEmpty`, `OpenedProject.hasInconsistency` e `OpenedProject.hasUnconfirmed` (FR-010 a FR-012, SEC-001)
- [x] T022 Encerrar a etapa 003.1: rodar V1 e V13 do `specs/003-procedural-3d-rendering/quickstart.md`, conferir V3 e V5 e registrar comandos, resultados e pendências em `specs/003-procedural-3d-rendering/validation/stage-1.md`

### Transformação e cena mínima (etapa 003.2)

- [x] T023 Escrever testes em `packages/renderer/src/coordinates.test.ts`: pontos conhecidos em cada eixo, ida e volta nos extremos de ±100 m com erro de até 0,1 mm em precisão simples, distâncias, ângulos e orientação preservados, sem espelhar, coordenadas negativas e casa distante da origem (FR-020 a FR-023, NFR-001, EC-12, EC-13, SC-002)
- [x] T024 Implementar `packages/renderer/src/coordinates.ts` com `sceneOriginOf`, `toScene` e `toProject`, e `data-model.md` `SceneOrigin.xMm` e `SceneOrigin.yMm` (R-04)
- [x] T025 Escrever testes em `packages/renderer/src/mesh/part-mesh.test.ts` e implementar `packages/renderer/src/mesh/part-mesh.ts`, o montador de `data-model.md` `PartMesh.positions`, `PartMesh.normals` e `PartMesh.parts`: partes contíguas, números finitos, normais unitárias e contagem conferida contra o limite **antes** de alocar (SEC-002, SEC-004)
- [x] T026 Escrever utilitários de prova em `packages/renderer/tests/mesh-checks.ts`: volume fechado, área por parte, triângulos sobrepostos no mesmo plano, cantos e raio contra malha, com teste próprio sobre um cubo certo e outro defeituoso em `packages/renderer/tests/mesh-checks.test.ts` (R-13, FR-173)
- [x] T027 Acrescentar `@repo/renderer` a `apps/web/package.json` e criar a cena mínima provisória em `apps/web/features/house-viewer/scene/house-canvas.tsx` e `apps/web/app/visualizacao/page.tsx`: piso retangular da Fixture A, luz e câmera fixas, sobre `apps/web/components/scene/`, e texto simples quando `openProject` não devolve `ready`
- [x] T028 Escrever `apps/web/e2e/visualization.spec.ts` com carga, desenho real pela sonda de WebGL, zero violação de CSP e zero origem externa. Extrair a sonda de `apps/web/e2e/scene.spec.ts` para `apps/web/e2e/webgl-probe.ts` sem mudar as verificações (FR-175, SEC-006, SEC-007)
- [x] T029 Encerrar a etapa 003.2: rodar V1, V4, V5 e V13, e registrar em `specs/003-procedural-3d-rendering/validation/stage-2.md` a tabela de erro por distância da origem. Atualizar `docs/architecture.md` e `SECURITY.md` com o novo pacote e a nova fronteira (FR-182)
- [x] T030 Com autorização, abrir o PR 1 conforme `specs/003-procedural-3d-rendering/delivery-stages.md` e registrar a CI em `specs/003-procedural-3d-rendering/validation/stage-2.md` (FR-190, FR-194)

**Checkpoint**: entrada segura, transformação comprovada e geometria rodando no app.

---

# PR 2 — Procedural Residential Geometry

## Phase 4: User Story 2 — Paredes e junções (Priority: P1, etapa 003.3)

**Goal**: cada parede com suas dimensões e encontros fechados, já apta a receber vãos.

**Independent Test**: gerar B, D, J, M e N sem GPU e comparar áreas, cantos e volumes com os valores à mão.

- [x] T031 [US2] Escrever testes em `packages/renderer/src/mesh/wall-face.test.ts`: face inteira, e face **com lista de vãos** já nesta etapa: porta na base, janela no meio, duas empilhadas, encostadas, altura total e parede inteira ocupada. Área igual à líquida (FR-065, EC-27 a EC-29)
- [x] T032 [US2] Implementar `packages/renderer/src/mesh/wall-face.ts` por faixas verticais, recebendo os vãos como dados (R-03)
- [x] T033 [US2] Escrever testes em `packages/renderer/src/mesh/wall-solid.test.ts`: Fixtures A, B, D, J, M, N e O, com comprimento, espessura, altura, base, topo, superfície de baixo, partes expostas e contatos. Parede compartilhada uma só vez. Pilar ligado a uma parede pelo mesmo caminho (FR-030 a FR-036, EC-16 a EC-23, SC-003 a SC-005, SC-008)
- [x] T034 [US2] Escrever propriedades em `packages/renderer/tests/walls.properties.test.ts` com plantas geradas, alturas e bases variadas: volume igual ao da conta, zero superfície duplicada, ordem irrelevante e entrada não alterada (FR-172, NFR-002)
- [x] T035 [US2] Implementar `packages/renderer/src/mesh/wall-solid.ts` com `data-model.md` `WallMesh.solid`, `WallMesh.contacts` e `WallMesh.footprint`, e `PartMesh.parts` com o `role` e o `origin` de cada tipo só com dados da análise, sem recalcular encontros (FR-002, FR-033 a FR-035, FR-070 a FR-072)
- [x] T036 [US2] Encerrar a etapa 003.3: rodar V1 e V4 e registrar em `specs/003-procedural-3d-rendering/validation/stage-3.md` volumes e áreas por fixture

**Checkpoint**: paredes de todas as fixtures corretas sem navegador.

---

## Phase 5: User Story 3 — Pisos e ambientes (Priority: P1, etapa 003.4)

**Goal**: um piso exato por ambiente, sem parede onde há limite virtual.

**Independent Test**: gerar A, C, D, H e J e comparar contorno e área. Pode correr em paralelo à Phase 3.

- [x] T037 [P] [US3] Escrever testes em `packages/renderer/src/mesh/floor.test.ts`: áreas de A, C (16,00), D (24,00), H e J (19,80 m²), nenhum triângulo fora do polígono, nenhuma sobreposição entre ambientes, vértices alinhados, elevação zero com parede de base elevada, espaço sem ambiente sem piso e falha quando a área triangulada não confere (FR-040 a FR-042, FR-050, EC-11, EC-21, EC-24 a EC-26, SC-006, SC-007)
- [x] T038 [P] [US3] Escrever propriedades em `packages/renderer/tests/floors.properties.test.ts` com polígonos simples gerados (FR-172)
- [x] T039 [US3] Implementar `packages/renderer/src/mesh/floor.ts` com `ShapeUtils.triangulateShape` e a conferência de área da R-05, preenchendo `data-model.md` `HouseScene.floors`
- [x] T040 [US3] Encerrar a etapa 003.4: rodar V1 e V4 e registrar em `specs/003-procedural-3d-rendering/validation/stage-4.md`. Avaliar o tamanho do PR 2 e, se não for revisável, levar a divisão ao responsável

**Checkpoint**: pisos exatos. O limite virtual não gera nada.

---

## Phase 6: User Story 4 — Aberturas (Priority: P1, etapa 003.5)

**Goal**: vãos reais, com moldura e vidro esquemáticos.

**Independent Test**: gerar E, K e Q e atravessar cada vão com raios.

- [x] T041 [P] [US4] Escrever testes em `packages/renderer/src/mesh/opening.test.ts`: laterais, verga e peitoril com a espessura da parede, topo interrompido em vão de altura total, soleira só em porta e passagem com base zero, vão em parede diagonal e vão em faces divididas por limite virtual (FR-044, FR-060 a FR-063, EC-17, EC-27 a EC-31)
- [x] T042 [US4] Implementar `packages/renderer/src/mesh/opening.ts`, com as superfícies do vão e `data-model.md` `HouseScene.thresholds`, a partir de `deductions[].start` e `end`
- [x] T043 [P] [US4] Escrever testes em `packages/renderer/src/mesh/joinery.test.ts`: porta com três lados e sem folha, janela com quatro lados e um vidro, passagem com `null`, moldura dentro do vão e da espessura, reduzida ou omitida em vão pequeno, sem sobreposição em vãos encostados e tipo preservado (FR-064, FR-066, FR-067, EC-45, EC-46, SC-030)
- [x] T044 [US4] Implementar `packages/renderer/src/mesh/joinery.ts` com `data-model.md` `WallMesh.frames` e `WallMesh.glass`
- [x] T045 [US4] Ligar os vãos a `packages/renderer/src/mesh/wall-solid.ts` e provar em `packages/renderer/tests/openings.test.ts`, com raios em grade, que cada vão de E, K e Q está livre, sem contar esquadrias, e que 1 mm ao lado há parede (SC-009)

**Checkpoint**: vãos comprovados por raios.

---

## Phase 7: User Story 10 — Residência de referência (Priority: P1, etapa 003.5)

**Goal**: a casa inteira, gerada só do contrato público, com a primeira medição.

**Independent Test**: comparar a cena da Fixture F com a tabela feita à mão.

- [x] T046 [US10] Escrever testes em `packages/renderer/src/house-scene.test.ts` com a Fixture F: 8 paredes, 5 pisos com 59,62 m², 9 vãos, 8 molduras, 4 vidros, 5 soleiras com 0,495 m², 15,1065 m³, caixa de 10,30 × 6,40 × 2,70 m e líquida por superfície. Incluir também todas as outras fixtures, `data-model.md` `WallMesh.isExternal` e `WallMesh.outward`, mesma cena em outra ordem, `too-complex`, `generation-failed` sem cena parcial e projeto congelado sem alteração (US-010, FR-170, SC-013, SC-014, EC-02, EC-26, EC-49, EC-50)
- [x] T047 [US10] Implementar `packages/renderer/src/house-scene.ts` com `data-model.md` `HouseScene.origin`, `HouseScene.bounds`, `HouseScene.walls` e `HouseScene.triangleCount`, e `WallMesh.wallId`, `WallMesh.isExternal` e `WallMesh.outward` (FR-004, FR-005, P-13)
- [x] T048 [P] [US10] Criar `packages/renderer/tests/plan-at-limit.ts`, um projeto válido com 200 paredes, 200 aberturas e 50 ambientes, e escrever `packages/renderer/tests/limits.test.ts`: projeto no limite do Geometry Core abaixo de 100.000 triângulos, e um limite artificial menor recusado antes de alocar (SEC-002)
- [x] T049 [US10] Escrever `packages/renderer/bench/house-scene.bench.ts` com a Fixture F e `packages/renderer/tests/plan-at-limit.ts`, separando validação e análise da geração (FR-152, FR-153, SEC-003)
- [x] T050 [US10] Desenhar a Fixture F inteira na cena provisória de `apps/web/features/house-viewer/scene/house-canvas.tsx`, com geometrias declaradas como filhas (R-10), e capturar em navegador com GPU em `specs/003-procedural-3d-rendering/validation/`. Conferir a existência de pontos claros entre faixas, também na Fixture D e em parede diagonal com vão, e de cintilação entre soleira, piso e parede (FR-176, R-03, EC-32)
- [x] T051 [US10] **Ponto de verificação obrigatório**: medir análise, geração da cena, bloqueio total da thread principal, primeiro desenho, reconstrução ao trocar de projeto e memória, com a Fixture F, `packages/renderer/tests/plan-at-limit.ts` e as entradas hostis da SPEC-002, comparar com as metas da R-08 e registrar em `specs/003-procedural-3d-rendering/validation/performance.md`. Conferir que a página continua respondendo, com e sem sombra. Meta não atingida **para o trabalho** até a decisão do responsável (FR-153, FR-155, NFR-005, V11, EC-44)
- [x] T052 [US10] Encerrar a etapa 003.5: rodar V1, V4, V5 e V13, e registrar em `specs/003-procedural-3d-rendering/validation/stage-5.md`
- [x] T053 [US10] Com autorização, abrir o PR 2 conforme `specs/003-procedural-3d-rendering/delivery-stages.md` e registrar a CI em `specs/003-procedural-3d-rendering/validation/stage-5.md`

**Checkpoint**: casa completa, provada por contas e vista em GPU real.

---

# PR 3 — Residential Visualization

## Phase 8: User Story 1 — Visualizar uma residência válida (Priority: P1, etapa 003.6) 🎯 MVP

**Goal**: a casa com a aparência definitiva, inteira no enquadramento, com as informações básicas em texto.

**Independent Test**: abrir A, F e o projeto no limite e conferir enquadramento, cores e texto.

- [x] T054 [US1] Escrever testes em `packages/renderer/src/framing.test.ts` e implementar `packages/renderer/src/framing.ts`: os oito cantos dentro da tela com margem de 8%, telas largas, altas e mínimas, altura zero, casa de um cômodo e de 200 m, dois grupos distantes, e planos de alcance sem corte em toda a faixa de distância (FR-100, FR-102, EC-14, EC-15, EC-33)
- [x] T055 [P] [US1] Escrever testes em `apps/web/features/house-viewer/scene/palette.test.ts` e implementar `apps/web/features/house-viewer/scene/palette.ts`: cores da R-07 por papel e origem, contraste mínimo conferido por cálculo e cores diferentes em ambientes ligados por limite virtual, sem depender da ordem (FR-080 a FR-083, R-07)
- [x] T056 [US1] Implementar `apps/web/features/house-viewer/scene/house-model.tsx`: um objeto por parede, molduras, vidros, pisos e soleiras, com a cor por vértice (FR-081)
- [x] T057 [P] [US1] Implementar `apps/web/features/house-viewer/scene/scene-materials.ts`: dois materiais compartilhados, criados uma vez por cena e descartados ao desmontar (FR-083, FR-135, R-10, EC-43, EC-47)
- [x] T058 [P] [US1] Implementar `apps/web/features/house-viewer/scene/scene-lights.tsx`: ambiente, hemisférica e direcional com sombra, refeita só quando o projeto ou a ocultação muda, e teto de resolução (FR-090, FR-091, FR-151)
- [x] T059 [P] [US1] Implementar `apps/web/features/house-viewer/scene/room-labels.tsx`: nomes sobre os pisos, só como texto e ocultos de leitores de tela (FR-043, P-10, SEC-005)
- [x] T060 [P] [US1] Implementar `apps/web/features/house-viewer/house-summary.tsx` com teste de formatação em `apps/web/features/house-viewer/format.test.ts`: nome, ambientes, área útil por ambiente e total, sem "área total" nem "construída" (FR-161, C-8)
- [x] T061 [US1] Criar `apps/web/features/house-viewer/house-viewer.tsx`, que reúne cena e painel e recebe o projeto por propriedade, sem depender da Fixture F (FR-165), e substituir a cena provisória em `apps/web/features/house-viewer/scene/house-canvas.tsx` e `apps/web/app/visualizacao/page.tsx` pela visão 3D inicial, a −45° e 55° (FR-111, R-06)
- [x] T062 [US1] Conferir o design com `gemini-frontend-design`, `modern-web-guidance` e Chrome DevTools, com capturas em GPU e Lighthouse, e registrar achados e ajustes em `specs/003-procedural-3d-rendering/validation/stage-6.md` e a diferença visível entre face e piso (FR-082, FR-084, FR-176, Constitution VII, CLAUDE.md)
- [x] T063 [US1] Encerrar a etapa 003.6: rodar V1, V5, V6 (ainda sem a ocultação, que é da 003.7) e V13, atualizar `docs/design-system.md` com as cores da cena e completar `specs/003-procedural-3d-rendering/validation/stage-6.md`

**Checkpoint (MVP)**: uma casa fiel e legível na tela.

---

## Phase 9: User Story 5 — Diferentes perspectivas (Priority: P2, etapa 003.7)

**Goal**: visão 3D, vista superior e visão interna.

**Independent Test**: passar pelos três modos só com o teclado.

- [x] T064 [US5] Escrever testes em `packages/renderer/src/viewpoint.test.ts` e implementar `packages/renderer/src/viewpoint.ts`: ponto dentro da área útil e a ao menos 300 mm das paredes em todos os ambientes das fixtures, altura de 1,60 m, direção inicial determinística e `too-narrow` em ambiente estreito, sem classificar como erro (FR-113, FR-119, EC-36, EC-52, SC-029)
- [x] T065 [P] [US5] Escrever testes em `apps/web/features/house-viewer/view-state.test.ts` e implementar `apps/web/features/house-viewer/view-state.ts` com `data-model.md` `ViewState.mode`, `ViewState.roomId`, `ViewState.hideWalls` e `ViewState.shadows` e as ações da tabela, inclusive casa sem ambientes e sem ponto válido (FR-130, FR-131, R-09, EC-35, EC-37)
- [x] T066 [US5] Acrescentar a vista superior a `packages/renderer/src/framing.ts` e implementar `apps/web/features/house-viewer/scene/top-camera.tsx`: ortográfica, Y para cima, sem rotação, com deslocamento preso aos limites (FR-112, P-06)
- [x] T067 [US5] Implementar `apps/web/features/house-viewer/scene/interior-camera.tsx`: giro de 360°, inclinação de ±60°, sem deslocar nem aproximar (FR-114, FR-118)
- [x] T068 [US5] Implementar `apps/web/features/house-viewer/mode-controls.tsx`: grupo de modos e grupo de ambientes, com todos os ambientes listados, os indisponíveis desabilitados e a explicação acessível do contrato da página, sem tom de erro, a visão interna desabilitada quando nenhum ambiente serve, e o modo anunciado. Ligar a `apps/web/features/house-viewer/house-viewer.tsx` (FR-110, FR-119, `contracts/ui-visualization.md`)
- [x] T069 [US5] Escrever em `apps/web/e2e/visualization-modes.spec.ts` a troca entre os três modos e ambientes por teclado, com mudança real da imagem e modo em texto (SC-010)

**Checkpoint**: três modos utilizáveis.

---

## Phase 10: User Story 6 — Controlar a câmera (Priority: P2, etapa 003.7)

**Goal**: girar, aproximar, afastar, mover e restaurar por ponteiro e por botões.

**Independent Test**: em cada modo, mover, restaurar e comparar os parâmetros.

- [x] T070 [US6] Implementar `apps/web/features/house-viewer/scene/overview-camera.tsx` com os limites da R-06, sem inércia, salvando o estado inicial **depois** de aplicar a configuração do modo (FR-111, FR-115, T083 da SPEC-001)
- [x] T071 [US6] Definir em `apps/web/features/house-viewer/scene/camera-commands.ts` os comandos de girar, inclinar, mover, aproximar e restaurar, e ligá-los às três câmeras, sem passar pelo estado da interface (FR-116, FR-117, FR-131)
- [x] T072 [US6] Implementar `apps/web/features/house-viewer/camera-controls.tsx` com os botões do contrato da página, habilitados conforme o modo (NFR-003)
- [x] T073 [US6] Escrever em `apps/web/e2e/visualization-camera.spec.ts`: cada botão e gesto muda a imagem, restaurar devolve a imagem inicial da mesma execução em cada modo, depois de trocar de modo e de redimensionar, o arraste sobrevive ao redimensionamento e a interface não é redesenhada durante o giro (FR-101, FR-174, SC-011, EC-34, EC-35)

**Checkpoint**: câmera controlável e restaurável em todos os modos.

---

## Phase 11: User Story 7 — Ver os ambientes internos (Priority: P2, etapa 003.7)

**Goal**: paredes externas da frente ocultas, acompanhando a câmera.

**Independent Test**: volta completa, com e sem a ocultação.

- [x] T074 [US7] Escrever testes em `packages/renderer/src/wall-hiding.test.ts`: volta completa em passos de 1° na Fixture F com cada externa trocando no máximo uma vez para cada lado, internas e opostas sempre visíveis, oscilação perto do limite sem alternar, `south` e `east` ao abrir, mesmo conjunto ao restaurar, câmera alinhada, casa côncava e parede mista (FR-120, FR-124, EC-48 a EC-51, SC-028)
- [x] T075 [US7] Implementar `packages/renderer/src/wall-hiding.ts` com os dois limiares da R-06
- [x] T076 [US7] Ligar a ocultação a `apps/web/features/house-viewer/scene/house-model.tsx`: esconder parede, moldura, vidro e sombra, mostrar marca no chão e contatos das vizinhas, com o corte diagonal da ADR-0008, só na visão 3D, sem estado da interface nem nova geração (FR-121, FR-122, FR-125, FR-134)
- [x] T077 [US7] Implementar `apps/web/features/house-viewer/display-controls.tsx` com os interruptores de paredes e sombras e o texto de estado (FR-091, FR-123)
- [x] T078 [US7] Escrever em `apps/web/e2e/visualization-hiding.spec.ts`: ligar e desligar muda a imagem e volta à inicial, o estado aparece em texto, fica desabilitado nos outros modos com o valor mantido, e as informações da casa não mudam (SC-012)
- [x] T079 [US7] Encerrar a etapa 003.7: rodar V1, V5, V6 por inteiro, V7, V8 e V13, conferir restaurar no Safari e registrar em `specs/003-procedural-3d-rendering/validation/stage-7.md`
- [x] T080 [US7] Com autorização, abrir o PR 3 conforme `specs/003-procedural-3d-rendering/delivery-stages.md` e registrar a CI em `specs/003-procedural-3d-rendering/validation/stage-7.md`

**Checkpoint**: exploração completa da casa.

---

# PR 4 — Residential Integration & Convergence

## Phase 12: User Story 8 — Confiabilidade das medidas (Priority: P1, etapa 003.8)

**Goal**: nenhuma medida não confirmada parece confirmada.

**Independent Test**: abrir F, I e P e comparar os avisos.

- [x] T081 [US8] Escrever testes em `apps/web/features/house-viewer/measurement-notices.test.ts` e implementar `apps/web/features/house-viewer/measurement-notices.ts`: de `data-model.md` `OpenedProject.hasInconsistency`, `OpenedProject.hasUnconfirmed` e `OpenedProject.isEmpty` e das cotas para textos e valores em metros, inclusive conflito e divergência não confirmada (FR-010, FR-012, P-08)
- [x] T082 [US8] Implementar `apps/web/features/house-viewer/measurement-panel.tsx`: resumo com ícone e texto sempre visível e detalhe por cota que abre e fecha (US-008, NFR-003)
- [x] T083 [US8] Escrever em `apps/web/e2e/visualization-notices.spec.ts` os textos de F, I e P e de uma casa com os dois problemas, com os dois avisos, a casa desenhada em todos os casos, e a ausência de "inválido" nos avisos (SC-024)

**Checkpoint**: avisos corretos fora da cena.

---

## Phase 13: User Story 9 — Falhas compreensíveis (Priority: P1, etapa 003.8)

**Goal**: mensagem certa e nenhuma casa enganosa.

**Independent Test**: abrir G, L, projeto vazio e um navegador sem 3D.

- [x] T084 [US9] Implementar `apps/web/features/house-viewer/project-status.tsx` com os textos do contrato da página para cada `data-model.md` `OpenedProject.kind`, até 10 mensagens e a quantidade restante, sem baixar o código 3D (FR-010, FR-013, NFR-008, SEC-008, EC-01)
- [x] T085 [US9] Implementar em `apps/web/features/house-viewer/verification/` a região temporária "Verificação" (`fixture-picker.tsx`) e a carga fixa da Fixture F (`default-project.ts`), isoladas do restante da feature, com as fixtures da SPEC-002 e as novas, e a troca de projeto que volta tudo ao início (FR-162, FR-165, P-07, EC-37)
- [x] T086 [US9] Completar `apps/web/app/visualizacao/page.tsx` e `apps/web/features/house-viewer/house-viewer.tsx` com todas as regiões, título próprio e disposição do contrato da página (FR-160, FR-161, FR-164)
- [x] T087 [US9] Escrever em `apps/web/e2e/visualization-failures.spec.ts`: um caso de cada situação, casa anterior removida ao abrir um projeto não apresentável, sem WebGL 2, erro na cena com nova tentativa, contexto perdido e recuperado com modo e ocultação preservados, e nenhum detalhe interno na tela ou no console (SC-015, EC-40, EC-41)
- [x] T088 [US9] Conferir as 20 entradas de projeto da Fixture G e a L na página e registrar em `specs/003-procedural-3d-rendering/validation/stage-8.md` (V9)

**Checkpoint**: toda entrada tem uma resposta clara.

---

## Phase 14: User Story 11 — Estabilidade (Priority: P2, etapa 003.8)

**Goal**: nada cresce nem quebra com o uso.

**Independent Test**: dez trocas e dez remontagens.

- [x] T089 [US11] Escrever em `apps/web/e2e/visualization-lifecycle.spec.ts`, com a sonda ampliada em `apps/web/e2e/webgl-probe.ts` para contar buffers, texturas e programas criados e apagados: 10 trocas e 10 remontagens sem crescimento, nenhum buffer novo ao trocar modo, ocultação, sombras ou câmera, zero quadros em 5 s parada em cada modo, trocas rápidas com a última valendo e redimensionamento sem distorção (FR-132, FR-133, FR-134, FR-150, FR-174, NFR-006, SC-016, SC-025, EC-38, EC-42)
- [x] T090 [US11] Corrigir o que a tarefa anterior revelar em `apps/web/features/house-viewer/scene/` e documentar a responsabilidade por cada recurso em `packages/renderer/README.md` (FR-135, EC-43)
- [x] T091 [P] [US11] Escrever em `apps/web/e2e/visualization-a11y.spec.ts`: axe em cada modo e situação, todas as ações só com teclado, foco visível, movimento reduzido e tela estreita (NFR-003, NFR-004, EC-39, SC-019)
- [x] T092 [P] [US11] Ampliar `apps/web/e2e/security-headers.spec.ts` com a nova página, sem mudar os casos atuais (SEC-006, SC-018)
- [x] T093 [US11] Repetir na página completa a verificação de design com as três ferramentas do projeto, encerrar a etapa 003.8 com V1, V5, V6, V8, V9, V10 e V13 e registrar em `specs/003-procedural-3d-rendering/validation/stage-8.md`

**Checkpoint**: página completa e estável.

---

## Phase 15: User Story 12 — Consumo extensível (Priority: P3, etapa 003.9)

**Goal**: outra pessoa consegue usar e evoluir o renderer.

**Independent Test**: gerar a Fixture A só com o README.

- [x] T094 [US12] Escrever `packages/renderer/tests/public-contract.test.ts`: lista exata de símbolos por subcaminho de `specs/003-procedural-3d-rendering/contracts/renderer-api.md`, origem igual após refazer a cena e troca de cor de uma face sem refazer a geometria (FR-072, FR-081, SC-013)
- [x] T095 [US12] Completar `packages/renderer/README.md` com todos os itens do FR-180 e um exemplo executado e conferido pelos tipos

**Checkpoint**: camada gráfica documentada.

---

## Phase 16: Polish & Cross-Cutting Concerns (etapa 003.9)

**Purpose**: revisão consolidada. Nenhum controle começa aqui (FR-192).

- [x] T096 Repetir todas as medições em condições finais e completar `specs/003-procedural-3d-rendering/validation/performance.md` com os dados do FR-152 (SC-017, V11)
- [x] T097 Conferir Chrome, Edge, Firefox e Safari, um registro por navegador em `specs/003-procedural-3d-rendering/validation/browsers.md`, e atualizar a tabela de `README.md`. Sem acesso a um deles, registrar como não verificado (FR-140, SC-027, V12)
- [x] T098 [P] Rever cada ameaça da R-14 e cada SEC no código e nos testes, com entrada hostil por `openProject` e `buildHouseScene`, e atualizar `SECURITY.md` com controles e riscos residuais (SEC-009, SC-018)
- [x] T099 [P] Atualizar `docs/architecture.md`, `README.md` e `CLAUDE.md` com o estado final (FR-181, FR-182, SC-022)
- [x] T100 Escrever `specs/003-procedural-3d-rendering/validation/traceability.md`, de cada FR, SEC, NFR, SC e EC para o teste ou a evidência
- [x] T101 Conferir "Fora do Escopo", simplicidade e símbolos sem uso, a ausência de seleção e edição, e os testes anteriores sem enfraquecimento, e registrar em `specs/003-procedural-3d-rendering/validation/stage-9.md` (FR-073, FR-136, FR-177, SC-023, NFR-007)
- [x] T102 Pedir ao responsável uma pessoa de fora para o V14. Sem ela, registrar o SC-026 como pendente em `specs/003-procedural-3d-rendering/validation/stage-9.md`
- [x] T103 Executar o roteiro V1 a V14 de `specs/003-procedural-3d-rendering/quickstart.md` por inteiro, conferir os critérios de cada etapa do `delivery-stages.md` e a CI verde dos PRs anteriores, e registrar em `specs/003-procedural-3d-rendering/validation/stage-9.md` (FR-191, FR-192, SC-021)
- [x] T104 Executar `/speckit-converge`, concluir os achados e registrar em `specs/003-procedural-3d-rendering/validation/stage-9.md`
- [ ] T105 Com autorização, abrir o PR 4 e registrar a CI em `specs/003-procedural-3d-rendering/validation/stage-9.md`. Depois do merge, apresentar pendências e pedir a aprovação formal, sem a qual a SPEC-004 não começa (FR-193)

---

## Dependencies & Execution Order

```text
Phase 1 ─► [PR 0, integrado] ─► Phase 2 ─► Phase 3 ─┬─► US2 (4) ─┬─► US4 (6) ─► US10 (7) ─► US1 (8) ─► US5 (9) ─► US6 (10) ─► US7 (11)
                                            [PR 1]  └─► US3 (5) ─┘               [PR 2]                                          [PR 3]
                                                    US7 ─► US8 (12) ─► US9 (13) ─► US11 (14) ─► US12 (15) ─► Phase 16
                                                                                                           [PR 4]
```

- **PR 0** é integrado antes de qualquer outra fase.
- **US2 e US3** são independentes entre si. **US4** precisa das faces da US2. **US10** reúne as três.
- **US1** depende da US10 para a casa inteira, mas pode ser demonstrada antes com a Fixture A.
- **US6** usa as câmeras da US5. **US7** precisa da visão 3D da US6.
- **US8** depende só da Phase 3 e da US1. Pode ser adiantada se for útil.
- Dentro de cada fase: testes, depois código, depois integração e encerramento.

## Parallel Opportunities

Tarefas com [P] mexem em arquivos diferentes. As maiores oportunidades:

```text
Phase 1:      wall-bodies  |  surfaces (E2)  |  primitives (E3)
Phase 3:      limits.ts  |  fixtures.ts, depois de criado o pacote
Phases 4 e 5: paredes    |  pisos
Phase 6:      opening.test.ts  |  joinery.test.ts
Phase 8:      palette.ts  |  scene-materials.ts  |  scene-lights.tsx  |  room-labels.tsx  |  house-summary.tsx
```

## Implementation Strategy

- **MVP**: até a Phase 8. Entrega uma casa fiel, legível e bem enquadrada, e já recusa projetos não apresentáveis.
- **Incrementos**: cada PR deixa a `main` funcional. No PR 1 ao PR 3, `/visualizacao` existe, mas é declarada provisória e não é ligada a partir da página inicial.
- **Riscos primeiro**: extensão do Geometry Core isolada no PR 0, consumo pelo Next.js na primeira tarefa do PR 1 e desempenho na Phase 7.
- **Pontos de parada**: falha da prova de consumo pelo Next.js, aumento acima de 25% no `bench`, PR 2 grande demais e meta de desempenho não atingida voltam ao responsável.

## Phase 17: Convergence

- [x] T106 Testar em `apps/web/features/house-viewer/mode-controls.test.ts` as três explicações da visão interna indisponível, associadas ao item desabilitado, com os outros ambientes e modos disponíveis per FR-119, EC-52, US5/AC6 (partial)
- [x] T107 Provar em `apps/web/e2e/visualization-glass.spec.ts` que o que está atrás do vidro continua visível de vários ângulos, e conferir em GPU o caso de dois vidros, que nenhuma casa da página tem, per EC-47, US4/AC7 (partial)
- [x] T108 Testar em `apps/web/e2e/visualization-touch.spec.ts` o arraste e a pinça por toque emulado, e registrar que nenhum aparelho real foi usado per NFR-004, US6/AC1 (partial)
