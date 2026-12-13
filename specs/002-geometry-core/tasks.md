---
description: "Task list for SPEC-002 — Geometry Core"
---

# Tasks: SPEC-002 — Geometry Core

**Input**: Design documents from `specs/002-geometry-core/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [delivery-stages.md](./delivery-stages.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: **obrigatórios** (FR-140 a FR-143 e Constitution, Princípio IX). Em cada fase, os testes são escritos **antes** do código que calcula ou valida e precisam falhar primeiro. O modelo e os dados das fixtures vêm antes, porque os testes os usam. Os valores esperados vêm da spec e de [contracts/fixtures.md](./contracts/fixtures.md), feitos à mão, e nunca da saída do código.

**Organization**: as fases seguem as nove etapas e os três pull requests aprovados. Cada tarefa traz a história que atende. Todas as histórias são P1, e a ordem é a da dependência técnica.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: história atendida (US1 a US10 = US-001 a US-010)
- Caminhos relativos à raiz do repositório. Testes ficam ao lado do código (`*.test.ts`)
- `data-model.md` é a fonte das regras de cada campo, citadas como `Entidade.campo`. Os limites estão em [data-model.md § Limites](./data-model.md#limites)

## Regras para todas as tarefas

- Uma etapa só começa com a anterior encerrada, exceto 002.3 e 002.4, que podem correr em paralelo com a ressalva da Phase 7.
- "Encerrar a etapa" significa: `pnpm format:check`, `pnpm lint`, `pnpm check-types` e `pnpm test` aprovados, testes anteriores intactos, documentação da etapa escrita no README do pacote e evidência real em `validation/`.
- Uma verificação não executada é registrada como não executada.
- Commit, push, abertura e merge de pull request dependem de autorização do responsável.
- Se um valor feito à mão divergir do código, primeiro se refaz a conta. O valor só muda com justificativa registrada.

---

# PR 1 — Mathematical Foundation

## Phase 1: Setup (etapa 002.1)

**Purpose**: criar o pacote e as barreiras automáticas antes de qualquer matemática.

- [x] T001 Escolher a versão de `eslint-plugin-import-x` com ao menos 7 dias de publicação, conferir licença e peer dependencies e registrar a avaliação dela e de `fast-check` 4.11.0 em `specs/002-geometry-core/validation/stage-1.md` (SEC-010, D-10, R-10)
- [x] T002 Criar `packages/config/tsconfig/library.json` (só a biblioteca da linguagem, `types: []`, `noEmit`, `allowImportingTsExtensions`, `erasableSyntaxOnly`) e expô-lo em `packages/config/package.json` (FR-001, R-11)
- [x] T003 Criar `packages/geometry/package.json` (`@repo/geometry`, privado, scripts `lint`, `check-types`, `test` e `bench`, `exports` por subcaminho sem `index.ts`, versões exatas), `packages/geometry/tsconfig.json` e `packages/geometry/vitest.config.ts`, e instalar as dependências na raiz (FR-140, FR-150, FR-152, R-11)
- [x] T004 Criar `packages/config/eslint/geometry.js` e `packages/geometry/eslint.config.js`: só `zod` e caminhos relativos, `zod` restrito a `project/` e `serialization/`, ordem das camadas, `import-x/no-cycle`, proibição de `Date` e `Math.random`. Liberar o Vitest e o fast-check nos testes, e o ESLint e `node:*` só em `packages/geometry/tests/boundaries.test.ts` (FR-001, FR-120, D-11)
- [x] T005 Criar `packages/geometry/tests/boundaries.test.ts`, que roda o ESLint sobre trechos de exemplo e comprova a reprovação de `react`, `three`, `node:fs`, ciclo, camada invertida e `Math.random`. Conferir também que `console` e `window` não compilam. Os tipos do Node ficam só no `tsconfig` desses testes (SC-001, SEC-005, SEC-007)
- [x] T006 Confirmar que `pnpm format:check`, `pnpm lint`, `pnpm check-types` e `pnpm test` da raiz incluem o pacote e que `pnpm build` continua aprovado, sem mudar `turbo.json` nem `.github/workflows/ci.yml`, e registrar em `specs/002-geometry-core/validation/stage-1.md` (FR-151)

**Checkpoint**: pacote vazio de domínio, verificado pelos comandos da raiz.

---

## Phase 2: Foundational (etapa 002.1)

**Purpose**: resultado, erros e limites, usados por todas as histórias.

- [x] T007 [P] Escrever testes em `packages/geometry/src/issues.test.ts`: forma do `Issue`, ordem fixa, corte em 64 caracteres, máximo de 100 erros com `truncated` e ausência de stack (FR-110 a FR-113, SEC-006)
- [x] T008 [P] Escrever testes em `packages/geometry/src/limits.test.ts`: os valores coincidem com `data-model.md § Limites` e com R-03, e cada tolerância tem nome próprio (FR-014, FR-020, FR-021, FR-024)
- [x] T009 Criar `packages/geometry/src/tsconfig.json` (estende `library.json`, sem os testes) e incluí-lo no script `check-types` de `packages/geometry/package.json`, para que o código real não receba os tipos do Node trazidos pelos testes. Implementar `packages/geometry/src/issues.ts` com `Result`, `Issue`, `IssueCode`, mensagens fixas em pt-BR e o agrupador de erros, conforme `contracts/errors.md` (FR-110 a FR-113, SEC-006)
- [x] T010 Implementar `packages/geometry/src/limits.ts` com os limites e as tolerâncias nomeadas, cada um com unidade e justificativa curta (FR-014, FR-020, FR-021, FR-024, SEC-002, D-03, D-09)

**Checkpoint**: contrato de resultado e limites prontos.

---

## Phase 3: User Story 2 — Calcular dimensões (etapa 002.1) 🎯 MVP

**Goal**: conversões, primitivas e relações corretas, sem nenhum projeto.

**Independent Test**: `pnpm --filter @repo/geometry test` com pontos, segmentos e polígonos de resultado conhecido.

### Tests

- [x] T011 [P] [US2] Escrever testes de conversão em `packages/geometry/src/units.test.ts`: 2,70 m = 270 cm = 2700 mm, ida e volta em toda a faixa aceita, mm² para m², valores não finitos rejeitados (FR-011 a FR-013, FR-023, SC-004)
- [x] T012 [P] [US2] Escrever testes em `packages/geometry/src/math/primitives.test.ts`: distância 3-4-5, ponto médio, direção, normalização, ângulos e sinais, projeção, perímetro, área e orientação. Incluir EC-01 a EC-05, EC-17 e EC-18 (FR-010, FR-030, FR-031, FR-034)
- [x] T013 [P] [US2] Escrever testes em `packages/geometry/src/math/relations.test.ts` para as sete relações entre segmentos e as três entre ponto e polígono, com os polígonos das Fixtures C e D escritos no próprio teste. Incluir EC-06 a EC-08 e a troca da ordem das entradas (FR-032, FR-033)
- [x] T014 [P] [US2] Escrever propriedades com semente fixa em `packages/geometry/src/math/properties.test.ts`: simetria da distância, invariância por translação e rotação, independência da orientação, entradas congeladas não alteradas (FR-120, FR-121, FR-142)

### Implementation

- [x] T015 [P] [US2] Implementar `packages/geometry/src/units.ts`: `toMillimeters`, `fromMillimeters` e `toSquareMeters`, sem arredondamento (FR-011 a FR-013, D-02)
- [x] T016 [P] [US2] Implementar `packages/geometry/src/math/primitives.ts`: ponto, vetor, segmento, polígono, limites espaciais e operações de `contracts/public-api.md`, devolvendo erro quando o resultado não é definido (FR-010, FR-030, FR-031, FR-034, D-01)
- [x] T017 [US2] Implementar `packages/geometry/src/math/relations.ts`: `classifySegments` e `classifyPointInPolygon`, com as tolerâncias da R-03 (FR-032, FR-033)
- [x] T018 [US2] Escrever `packages/geometry/README.md` com propósito, responsabilidades, limitações, coordenadas, ângulos, unidade, conversões, tolerâncias e custo das operações (FR-160, NFR-003)

### Encerramento da etapa 002.1 e do PR 1

- [x] T019 [P] Atualizar `docs/architecture.md`: novo pacote, camadas, subcaminhos públicos e detecção automática de ciclos (FR-162)
- [x] T020 [P] Atualizar `SECURITY.md`: nova fronteira de dados, limites, dependências novas e controles futuros da R-14, separando o que existe do que falta (FR-162, SEC-001, SEC-008, SEC-009)
- [x] T021 Executar V1, V2, V3, V8 e V9 de `quickstart.md`, revisar a segurança do PR e registrar comandos, saídas e casos em `specs/002-geometry-core/validation/stage-1.md` (FR-143, FR-171, NFR-002, SC-012, SC-013)
- [x] T022 Com autorização do responsável, abrir o PR 1 e só propor o merge com `quality`, `e2e` e `security` verdes. Registrar o link em `specs/002-geometry-core/validation/stage-1.md` (FR-170, FR-171, SC-022)

**Checkpoint**: PR 1 integrado. A matemática está comprovada sem modelo residencial.

---

# PR 2 — Residential Geometry

## Phase 4: User Story 1 — Representar um projeto residencial (etapa 002.2)

**Goal**: modelo do projeto e paredes com faces e junções.

**Independent Test**: descrever as paredes da Fixture A só com dados e obter comprimentos de referência e efetivos.

### Modelo e dados

- [x] T023 [US1] Escrever testes em `packages/geometry/src/project/schema.test.ts`: projeto vazio aceito (EC-35), medida com valor, origem e confirmação, campos inesperados e `__proto__` rejeitados (EC-34), valores não finitos (EC-01), identificadores repetidos com todas as ocorrências (EC-29) e ausência de campos proibidos (FR-004, FR-040 a FR-043, FR-090, FR-091, FR-093, SEC-004)
- [x] T024 [US1] Implementar em `packages/geometry/src/project/schema.ts` os schemas Zod estritos de medida, parede e projeto, com `z.config({ jitless: true })`, citando `data-model.md`: `Medida.value`, `Medida.source`, `Medida.status`, `Projeto.schemaVersion`, `Projeto.kind`, `Projeto.id`, `Projeto.name`, `Projeto.unit`, `Parede.id`, `Parede.start`, `Parede.end`, `Parede.thickness`, `Parede.height` e `Parede.baseElevation`. O estado `unknown` e os valores finitos fora das faixas passam por este schema e são rejeitados no nível semântico. Comprovar em teste que `Function` não é chamada (FR-040 a FR-043, FR-050, FR-090, FR-091, FR-093, FR-100, SEC-004, SEC-005, D-08)
- [x] T025 [US1] Implementar `packages/geometry/src/project/types.ts` só com tipos derivados do schema, todos `readonly`. `Project` não admite `unknown`, e `Draft` admite (FR-040, FR-121)
- [x] T026 [US1] Criar `packages/geometry/src/fixtures/rooms.ts` com as paredes das Fixtures A a D e os valores esperados da spec (FR-130, FR-133)

### Tests

- [x] T027 [P] [US1] Escrever testes em `packages/geometry/src/geometry/walls.test.ts`: parede curta demais, espessura, altura e elevação de base fora da faixa, duplicada, sobreposta, corpos que se invadem, com `wall.body_overlap` e não outro código, EC-02, EC-03 e EC-16 (FR-050, FR-053, FR-054)
- [x] T028 [P] [US1] Escrever testes em `packages/geometry/src/geometry/junctions.test.ts`: L, T e cruz, espessuras diferentes, diagonal, degrau, ponta livre, 15° aceito e abaixo rejeitado, ponta a 1 mm e além, cadeia de pontos próximos. Incluir EC-04 e EC-10 a EC-13 (FR-055, FR-022)
- [x] T029 [P] [US1] Escrever testes em `packages/geometry/src/geometry/contours.test.ts`: contornos da Fixture A com comprimentos feitos à mão, e o mesmo resultado com paredes em outra ordem e sentido, com EC-14 e EC-15 (FR-051, FR-120)

### Implementation

- [x] T030 [US1] Implementar `packages/geometry/src/geometry/junctions.ts`: agrupamento de pontos, toque no eixo, cruzamento, ordem por ângulo, cantos, degraus e limite de 1.000 junções durante a busca (FR-055, SEC-003, D-05)
- [x] T031 [US1] Implementar `packages/geometry/src/geometry/contours.ts`: percurso das faces das paredes, trechos, extremidades livres e detecção de contornos que se cruzam ou de faces consumidas (FR-051, FR-053, R-05)
- [x] T032 [US1] Implementar `packages/geometry/src/geometry/walls.ts`: validações locais, com a quantidade de paredes conferida antes das comparações entre pares, comprimentos e limites espaciais (FR-044, FR-053, FR-054, SEC-003, D-04)
- [x] T033 [US1] Acrescentar ao `packages/geometry/README.md` o modelo de paredes e junções (FR-160)
- [x] T034 [US1] Encerrar a etapa 002.2 e registrar em `specs/002-geometry-core/validation/stage-2.md` os comprimentos conferidos em cada tipo de junção (FR-171)

**Checkpoint**: paredes e junções corretas, ainda sem ambientes.

---

## Phase 5: User Stories 3 e 4 — Ambientes e paredes compartilhadas (etapa 002.3, parte 3a)

**Goal**: ambientes delimitados só por paredes, inclusive compartilhadas.

**Independent Test**: Fixtures A a D com áreas e perímetros da spec, e uma só parede entre os ambientes da B.

### Modelo e dados

- [x] T035 [US3] Escrever o teste em `packages/geometry/src/project/schema.test.ts` e depois acrescentar a `packages/geometry/src/project/schema.ts` o ambiente, citando `data-model.md`: `Ambiente.id`, `Ambiente.name` e `Ambiente.walls` (FR-060, D-06)
- [x] T036 [US3] Acrescentar os ambientes às Fixtures A a D em `packages/geometry/src/fixtures/rooms.ts`, com as faces que limitam cada um (FR-060, FR-130)

### Tests

- [x] T037 [P] [US3] Escrever testes em `packages/geometry/src/geometry/rooms.test.ts` com as Fixtures A, C e D: área, perímetro, polígono anti-horário, pontos internos, externos e no limite (FR-060 a FR-062, FR-081)
- [x] T038 [P] [US4] Escrever testes em `packages/geometry/src/geometry/shared-walls.test.ts` com a Fixture B: identidade única, um ambiente em cada lado, um lado com vários ambientes e inversão da parede compartilhada (FR-052, EC-14, SC-005)
- [x] T039 [P] [US4] Escrever testes em `packages/geometry/src/project/reverse-wall.test.ts`: troca de pontos e lados sem alterar a entrada nem as medidas (EC-14, FR-121)
- [x] T040 [P] [US3] Escrever testes em `packages/geometry/src/geometry/rooms-invalid.test.ts`: ambiente aberto com distância, referências que faltam ou sobram, contorno ambíguo, sobreposição, área nula, EC-13, EC-19 e EC-22, com `room.degenerate`. Nenhum pode devolver área (FR-063, FR-064, FR-069)

### Implementation

- [x] T041 [US3] Implementar `packages/geometry/src/geometry/rooms.ts`: correspondência entre faces declaradas e contornos, com os erros da R-06 (FR-060 a FR-065)
- [x] T042 [US4] Implementar em `packages/geometry/src/geometry/walls.ts` a ligação de cada trecho de face com o ambiente ou o exterior (FR-052)
- [x] T043 [US4] Implementar `packages/geometry/src/project/reverse-wall.ts`: troca de pontos e lados (EC-14, FR-121)
- [x] T044 [US3] Criar `packages/geometry/src/measurement/analyze.ts` com a primeira versão de `analyzeProject`: paredes, ambientes e limites espaciais, em um só percurso (FR-002, FR-044, FR-064)

**Checkpoint 3a**: Fixtures A a D aprovadas. A parte 3b só começa depois disso.

---

## Phase 6: User Story 3 — Limites virtuais e divisórias (etapa 002.3, parte 3b)

**Goal**: ambientes integrados, divisórias parciais e casos não suportados.

**Independent Test**: Fixtures H e J com os valores da spec.

### Modelo e dados

- [x] T045 [US3] Escrever o teste em `packages/geometry/src/project/schema.test.ts` e depois acrescentar a `packages/geometry/src/project/schema.ts` o limite virtual, citando `data-model.md`: `Limite virtual.id`, `Limite virtual.start`, `Limite virtual.end` e `Limite virtual.roomIds` (FR-066)
- [x] T046 [US3] Criar as Fixtures H e J em `packages/geometry/src/fixtures/integrated.ts` (FR-130)

### Tests

- [x] T047 [P] [US3] Escrever testes em `packages/geometry/src/geometry/virtual-boundaries.test.ts` com a Fixture H e EC-36 a EC-39 e EC-42: nenhum limite é criado sem declaração e nenhum gera superfície (FR-066 a FR-069, SC-017)
- [x] T048 [P] [US3] Escrever testes em `packages/geometry/src/geometry/partitions.test.ts` com a Fixture J e EC-21, EC-49 a EC-52, com os valores feitos à mão da R-06 e da tabela do protótipo em `research.md` (FR-056, FR-057)
- [x] T049 [P] [US3] Escrever testes em `packages/geometry/src/geometry/unsupported.test.ts`: parede, grupo e pilar isolados e ambiente dentro de outro, com parede e ambiente identificados (EC-20, FR-058, SC-020)

### Implementation

- [x] T050 [US3] Estender `packages/geometry/src/geometry/contours.ts` para cortar o contorno das paredes onde o limite virtual sai dele, inclusive em pontas livres e limites encadeados (FR-067, D-06)
- [x] T051 [US3] Implementar `packages/geometry/src/geometry/virtual-boundaries.ts`: validações de limite nulo, duplicado, solto, sobreposto, com cruzamento e sem correspondência com os dois ambientes (FR-066 a FR-068)
- [x] T052 [US3] Estender `packages/geometry/src/geometry/rooms.ts` com vazios internos não suportados e limites virtuais no conjunto do ambiente (FR-056, FR-058, FR-062)
- [x] T053 [US3] Documentar ambientes, limites virtuais e divisórias em `packages/geometry/README.md` e registrar a etapa 002.3 em `specs/002-geometry-core/validation/stage-3.md`. Reavaliar com o responsável se o PR 2 ainda é revisável (FR-160, FR-171)

**Checkpoint 3b**: todos os tipos de ambiente suportados têm área e perímetro corretos.

---

## Phase 7: User Story 5 — Portas, janelas e passagens (etapa 002.4)

**Goal**: aberturas posicionadas e validadas. Depende da Phase 4. Só T057 a T060 precisam também de partes das Phases 5 e 6: a inversão de parede (T043) e o limite virtual (T045).

**Independent Test**: aberturas das Fixtures E e K em uma parede.

### Modelo e dados

- [x] T054 [US5] Escrever o teste em `packages/geometry/src/project/schema.test.ts` e depois acrescentar a `packages/geometry/src/project/schema.ts` a abertura, citando `data-model.md`: `Abertura.id`, `Abertura.type`, `Abertura.wallId`, `Abertura.offset`, `Abertura.width`, `Abertura.height` e `Abertura.elevation` (FR-070, D-07)
- [x] T055 [US5] Criar as Fixtures E e K em `packages/geometry/src/fixtures/openings.ts` (FR-130)

### Tests

- [x] T056 [P] [US5] Escrever testes em `packages/geometry/src/geometry/openings.test.ts`: EC-23 a EC-27, EC-53 a EC-55 e EC-62, sobreposição horizontal e vertical, parede inexistente, junção no meio da parede (FR-070 a FR-077, SC-007)
- [x] T057 [P] [US5] Escrever testes em `packages/geometry/src/geometry/openings-host.test.ts`: abertura de cada tipo associada a limite virtual (EC-40), e passagem que nunca vira porta (FR-071, FR-076, SC-021)
- [x] T058 [P] [US5] Acrescentar a `packages/geometry/src/project/reverse-wall.test.ts` a posição das aberturas depois da inversão (FR-071, EC-14)

### Implementation

- [x] T059 [US5] Implementar `packages/geometry/src/geometry/openings.ts`: limites, junções, sobreposição e elevação zero de portas e passagens, com a quantidade conferida antes das comparações (FR-071 a FR-077, SEC-003)
- [x] T060 [US5] Estender `packages/geometry/src/project/reverse-wall.ts` para recalcular a posição das aberturas (FR-071, EC-14)
- [x] T061 [US5] Documentar o modelo de aberturas em `packages/geometry/README.md` e registrar a etapa 002.4 em `specs/002-geometry-core/validation/stage-4.md` (FR-160, FR-171)

**Checkpoint**: aberturas válidas aceitas e inválidas rejeitadas (SC-007).

---

## Phase 8: User Story 6 — Calcular superfícies (etapa 002.5)

**Goal**: áreas bruta, de aberturas e líquida por trecho, e área útil total.

**Independent Test**: a face de 4,00 × 2,70 m com porta e janela resulta em 7,92 m² líquidos.

### Tests

- [x] T062 [P] [US6] Escrever testes em `packages/geometry/src/measurement/surfaces.test.ts` com as Fixtures E, H, J e K, EC-16 e EC-41: cada trecho desconta só a própria parte, a ponta livre tem área própria, e uma face toda ocupada por abertura tem área líquida zero (FR-057, FR-072, FR-080, FR-082)
- [x] T063 [P] [US6] Escrever testes em `packages/geometry/src/measurement/totals.test.ts`: total completo, total parcial com os ambientes de fora, projeto vazio igual a zero e tipos de área nomeados (FR-080, FR-083, FR-084)
- [x] T064 [P] [US6] Escrever propriedades em `packages/geometry/src/measurement/properties.test.ts`, com plantas geradas por semente fixa: soma dos trechos igual ao perímetro, área total preservada ao dividir um ambiente por limite virtual, área líquida não negativa, invariância por translação, rotação e ordem, entrada inalterada (FR-081, FR-082, FR-120, FR-121, FR-142, SC-006)

### Implementation

- [x] T065 [US6] Implementar `packages/geometry/src/measurement/surfaces.ts`: áreas por trecho e extremidade livre, com a abertura limitada ao trecho (FR-057, FR-072, FR-080, FR-082)
- [x] T066 [US6] Estender `packages/geometry/src/measurement/analyze.ts` com superfícies, aberturas, limites virtuais e `totalUsableArea`, sem campo de área construída (FR-080 a FR-084, FR-086)
- [x] T067 [US6] Documentar em `packages/geometry/README.md` a semântica das áreas, inclusive a ocupada por paredes e a externa, definidas e não calculadas (FR-085, FR-160)
- [x] T068 [US6] Criar `packages/geometry/bench/analyze.bench.ts` com uma planta sintética de 200 paredes e uma grade próxima de 1.000 junções, e registrar a primeira medição, com máquina e método, em `specs/002-geometry-core/validation/performance.md` (NFR-003, NFR-004, SEC-008)

### Encerramento do PR 2

- [x] T069 Executar V4, V8 e a primeira parte de V10 de `quickstart.md`, revisar a segurança do PR, atualizar `SECURITY.md` e registrar em `specs/002-geometry-core/validation/stage-5.md` (FR-143, FR-171, NFR-001, SC-012, SC-013)
- [x] T070 Com autorização do responsável, abrir o PR 2 e só propor o merge com os três jobs verdes. Registrar o link em `specs/002-geometry-core/validation/stage-5.md` (FR-170, FR-171, SC-022)

**Checkpoint**: PR 2 integrado. Uma residência pode ser calculada a partir de dados já tipados.

---

# PR 3 — Project Integrity & Validation

## Phase 9: User Story 9 — Preservar a confiabilidade das medidas (etapa 002.6)

**Goal**: cotas comparadas com a geometria e confirmação sem propagação indevida.

**Independent Test**: Fixture I com divergências de 0,00 e +0,05 m e área inalterada.

### Modelo e dados

- [x] T071 [US9] Escrever o teste em `packages/geometry/src/project/schema.test.ts` e depois acrescentar a `packages/geometry/src/project/schema.ts` a cota, citando `data-model.md`: `Cota.id`, `Cota.from`, `Cota.to`, `Cota.value`, `Cota.source` e `Cota.status` (FR-096, D-12)
- [x] T072 [US9] Criar a Fixture I em `packages/geometry/src/fixtures/dimensions.ts` (FR-130)

### Tests

- [x] T073 [P] [US9] Escrever testes em `packages/geometry/src/measurement/dimensions.test.ts` com a Fixture I, diferenças de 0,003, 0,010 e 0,011 m e EC-43 a EC-48, EC-60 e EC-61: sinal, valor absoluto, classificação e geometria inalterada (FR-024, FR-095 a FR-099, SC-018)
- [x] T074 [P] [US9] Escrever testes em `packages/geometry/src/measurement/confirmation.test.ts`: tabela de `data-model.md § Confirmação das medidas derivadas`, EC-59 mesmo com todas as entradas confirmadas, confirmação que preserva valor e origem, cota confirmada que não confirma área nem coordenada, medida inferida nunca confirmada sozinha (FR-090 a FR-093, FR-095)
- [x] T075 [P] [US9] Acrescentar a `packages/geometry/src/project/reverse-wall.test.ts` a troca dos lados das cotas (EC-14, EC-47)

### Implementation

- [x] T076 [US9] Implementar `packages/geometry/src/measurement/dimensions.ts`: referências válidas, medida calculada, divergência, classificação e conflito (FR-096 a FR-099)
- [x] T077 [US9] Implementar `packages/geometry/src/measurement/confirmation.ts` e incluir `dimensions` e `dimensionallyConfirmed` em `packages/geometry/src/measurement/analyze.ts` (FR-092, FR-095, FR-097)
- [x] T078 [US9] Estender `packages/geometry/src/project/reverse-wall.ts` para trocar os lados das cotas (EC-14, EC-47, D-12)
- [x] T079 [US9] Documentar cotas e confirmação em `packages/geometry/README.md` e registrar a etapa 002.6 em `specs/002-geometry-core/validation/stage-6.md` (FR-160, FR-171)

**Checkpoint**: divergências visíveis, sem corrigir nada.

---

## Phase 10: User Stories 7 e 8 — Validar e serializar projetos (etapa 002.7, parte 7a)

**Goal**: dados desconhecidos viram projeto só depois dos cinco níveis.

**Independent Test**: ida e volta das Fixtures A a E e H a K, e rejeição de entradas hostis.

### Tests

- [x] T080 [P] [US7] Escrever testes em `packages/geometry/src/serialization/input-guard.test.ts`: tamanho, profundidade, total de valores, coleções, referência circular, _getter_, classe própria, `__proto__`, `constructor` e JSON malformado, sempre antes do schema (EC-32 a EC-34, SEC-001 a SEC-004)
- [x] T081 [P] [US7] Escrever testes em `packages/geometry/src/serialization/validate.test.ts`: ordem dos níveis, vários erros independentes em uma execução, sem cascata, lista truncada, EC-28, `outcome` "incomplete" só quando faltam apenas medidas e "invalid" nos demais casos (US-009), EC-30, EC-31 e projeto com cota divergente aceito (FR-101, FR-102, FR-111, FR-112)
- [x] T082 [P] [US8] Escrever testes em `packages/geometry/src/serialization/serialize.test.ts`: ida e volta com medidas iguais, EC-01 e EC-09, nenhum dado derivado no JSON, projeto inválido não gravado e marca falsa de projeto rejeitada (FR-003, FR-103, FR-104, SC-008)
- [x] T083 [P] [US8] Escrever testes em `packages/geometry/src/serialization/equivalence.test.ts`: ordem de campos e coleções, e diferença real detectada (FR-105)

### Implementation

- [x] T084 [US7] Implementar `packages/geometry/src/serialization/input-guard.ts`: varredura iterativa com os limites de `data-model.md § Limites` (SEC-001 a SEC-004)
- [x] T085 [US7] Implementar `validateProject` em `packages/geometry/src/serialization/validate.ts`: versão primeiro, cinco níveis na ordem da FR-101, com `outcome` conforme `data-model.md § Incompleto ou inválido`, reutilizando as regras do PR 2 sem reescrevê-las (FR-022, FR-101, FR-102, FR-111, FR-112)
- [x] T086 [US8] Implementar `serializeProject` e `deserializeProject` em `packages/geometry/src/serialization/serialize.ts`, sempre validando de novo (FR-103, FR-104)
- [x] T087 [US8] Implementar `areEquivalent` em `packages/geometry/src/serialization/equivalence.ts`, conforme `contracts/public-api.md` (FR-105)

**Checkpoint 7a**: projeto validado, gravado e lido. A parte 7b só começa depois disso.

---

## Phase 11: User Stories 8 e 9 — Rascunhos (etapa 002.7, parte 7b)

**Goal**: salvar dados incompletos sem perda e sem tratá-los como projeto.

**Independent Test**: Fixture L gravada, lida e ainda rascunho.

### Modelo e dados

- [x] T088 [US8] Escrever o teste em `packages/geometry/src/project/schema.test.ts` e depois acrescentar `kind: "draft"` a `packages/geometry/src/project/schema.ts`, com a mesma forma do projeto e cotas de valor finito não positivo preservadas, conforme `contracts/project-schema.md` e `data-model.md` (FR-094, FR-106, D-08)
- [x] T089 [US8] Criar a Fixture L em `packages/geometry/src/fixtures/draft.ts` (FR-134)

### Tests

- [x] T090 [P] [US8] Escrever testes em `packages/geometry/src/serialization/draft.test.ts` com a Fixture L, EC-56, EC-57, EC-58, EC-28 e identificadores repetidos com todas as ocorrências. Conferir que `deserializeProject` rejeita rascunho e que o inverso também é rejeitado (FR-094, FR-106 a FR-108, SC-019)
- [x] T091 [P] [US9] Escrever testes em `packages/geometry/src/measurement/analyze-draft.test.ts`: todas as inconsistências informadas, medidas só nos ambientes não afetados, total parcial identificado e, acima de 1.000 junções, `limit.exceeded` com todas as medidas indisponíveis (FR-064, FR-083, FR-094, FR-134)
- [x] T092 [US8] Acrescentar a `packages/geometry/src/serialization/draft.test.ts` a propriedade de ida e volta de rascunhos gerados, com semente fixa (FR-107, FR-142)

### Implementation

- [x] T093 [US8] Implementar `validateDraft` em `packages/geometry/src/serialization/validate.ts` e `serializeDraft` e `deserializeDraft` em `packages/geometry/src/serialization/serialize.ts` (FR-106 a FR-108)
- [x] T094 [US9] Estender `packages/geometry/src/measurement/analyze.ts` para aceitar rascunho, com medida indisponível e causas, nunca zero (EC-58, FR-064, FR-091)
- [x] T095 [US8] Documentar validação, schema, erros e rascunhos em `packages/geometry/README.md`, atualizar `SECURITY.md` com os controles existentes e registrar a etapa 002.7 em `specs/002-geometry-core/validation/stage-7.md` (FR-100, FR-160, FR-162, FR-171)

**Checkpoint 7b**: nenhum rascunho é aceito como projeto sem validação completa.

---

## Phase 12: User Stories 7 e 10 — Residência de referência e validação integrada (etapa 002.8)

**Goal**: comprovar o conjunto em uma casa realista e em projetos inválidos.

**Independent Test**: a Fixture F reproduz a tabela de `contracts/fixtures.md`, usando só os subcaminhos públicos.

### Modelo e dados

- [x] T096 [US10] Criar `packages/geometry/src/fixtures/reference-house.ts` com paredes, ambientes, limite virtual, aberturas e cota de `contracts/fixtures.md`, e expô-la em `@repo/geometry/fixtures/reference-house` (FR-130, FR-131, FR-133)
- [x] T097 [US7] Criar `packages/geometry/src/fixtures/invalid.ts` com um caso por linha da tabela da Fixture G (FR-132)

### Tests

- [x] T098 [P] [US10] Escrever `packages/geometry/tests/reference-house.test.ts` com os valores de `contracts/fixtures.md`: áreas, perímetros, parcela virtual, superfícies, aberturas por tipo, divisória, cota e ida e volta (FR-131, SC-010, SC-021)
- [x] T099 [P] [US7] Escrever `packages/geometry/tests/invalid-projects.test.ts` com todos os casos da Fixture G e o código e a categoria esperados (FR-132, SC-003)
- [x] T100 [P] [US10] Escrever `packages/geometry/tests/public-contract.test.ts`, que importa só `@repo/geometry/*`, confere os subcaminhos de `contracts/public-api.md`, a falha ao importar um caminho interno e os dados de que a SPEC-003 precisa (FR-131, FR-152)

### Verificação

- [x] T101 [US10] Executar V11 de `quickstart.md`: Fixture F em um navegador, com a CSP de produção, a partir de uma pasta temporária, e registrar em `specs/002-geometry-core/validation/stage-8.md` (NFR-002, SEC-005)
- [x] T102 [US10] Executar todas as fixtures em conjunto, refazer à mão a conta de dois ambientes da F e registrar em `specs/002-geometry-core/validation/stage-8.md` (NFR-001, SC-002, SC-005)

**Checkpoint**: casa de referência pronta para a SPEC-003, sem renderização.

---

## Phase 13: Polish & Cross-Cutting Concerns (etapa 002.9)

**Purpose**: comprovar limites e desempenho e encerrar a spec com evidência.

- [x] T103 [P] Escrever `packages/geometry/tests/limits.test.ts`: para cada limite, o valor máximo é aceito e o seguinte é rejeitado com erro estruturado (SEC-002, SC-009)
- [x] T104 [P] Completar `packages/geometry/bench/analyze.bench.ts` com a Fixture F e um projeto no limite, incluindo leitura e validação, e registrar ambiente, método e medianas em `specs/002-geometry-core/validation/performance.md`, sem prometer desempenho (NFR-004, SEC-008, SC-015)
- [x] T105 Criar `specs/002-geometry-core/validation/traceability.md`, que liga cada FR, SEC, NFR, SC e EC-01 a EC-62 ao seu teste ou evidência, e completar o que faltar (FR-141, SC-011)
- [x] T106 Fazer a revisão consolidada de segurança contra a R-14, inclusive sob a CSP atual sem novas exceções, e atualizar `SECURITY.md` (SEC-001 a SEC-010, FR-162)
- [x] T107 Conferir o README do pacote item a item contra o FR-160 e criar a Fixture A só com ele. Conferir as ADRs em `docs/adr/` e atualizar `docs/architecture.md` e `CLAUDE.md` (FR-160 a FR-162, SC-014)
- [x] T108 Revisar a entrega contra "Fora do Escopo" e contra abstrações sem uso, e confirmar que `apps/web` não mudou, registrando em `specs/002-geometry-core/validation/stage-9.md` (FR-043, FR-085, FR-086, FR-153, NFR-005, SC-016). Conferir também que nada sugere requisito estrutural (FR-075)
- [x] T109 Executar o roteiro completo V1 a V11 de `quickstart.md` e registrar em `specs/002-geometry-core/validation/stage-9.md` (FR-143, FR-151, SC-001, SC-012, SC-013)
- [x] T110 Executar `/speckit-converge`, concluir as tarefas que ele acrescentar em `specs/002-geometry-core/tasks.md` e registrar o resultado em `specs/002-geometry-core/validation/stage-9.md`
- [x] T111 Com autorização do responsável, abrir o PR 3 e só propor o merge com os três jobs verdes. Registrar o link em `specs/002-geometry-core/validation/stage-9.md` (FR-170, FR-171, SC-022)
- [ ] T112 Pedir ao responsável a aprovação formal da SPEC-002 e registrá-la em `specs/002-geometry-core/validation/stage-9.md`. A SPEC-003 só começa depois disso (FR-172, SC-022)

---

## Dependencies & Execution Order

```text
Phase 1 ─► 2 ─► 3 (US2) ─► PR 1
PR 1 ─► 4 (US1) ─┬─► 5 (US3, US4) ─► 6 (US3) ─┬─► 8 (US6) ─► PR 2
                 └─► 7 (US5) ─────────────────┘
PR 2 ─► 9 (US9) ─► 10 (US7, US8) ─► 11 (US8, US9) ─► 12 (US7, US10) ─► 13 ─► PR 3
```

- Dentro de cada fase: modelo e dados da fixture, testes, código, depois documentação e evidência.
- `project/schema.ts`, `measurement/analyze.ts` e o README do pacote recebem acréscimos em várias fases. Tarefas que os alteram nunca correm em paralelo, nem entre as Phases 5 a 7.
- As histórias são testáveis sozinhas, mas não são independentes entre si: ambientes dependem de paredes, e superfícies dependem de ambientes e aberturas.

## Parallel Opportunities

- **Testes de cada fase** marcados com [P], porque cada um tem o próprio arquivo.
- **Phase 3**: conversões e primitivas.
- **Phase 7 com as Phases 5 e 6**, depois da Phase 4, exceto T057 a T060, que esperam T043 e T045, e os arquivos compartilhados citados acima.
- **Phase 13**: limites e medições.

```text
# Exemplo, Phase 3:

T011  units.test.ts
T012  math/primitives.test.ts
T013  math/relations.test.ts
T014  math/properties.test.ts
```

## Implementation Strategy

1. **MVP técnico**: PR 1. Entrega matemática comprovada e barreiras automáticas, com risco baixo.
2. **PR 2**: maior risco, por causa dos contornos. A parte 3a precisa estar aprovada antes da 3b. O tamanho do PR é reavaliado ao fim da Phase 6.
3. **PR 3**: confiabilidade dos dados, casa de referência e encerramento.

O MVP de produto, uma casa calculada, só existe ao fim do PR 2. Antes da primeira tarefa é obrigatório executar `/speckit-analyze`.

## Phase 14: Convergence

- [x] T113 Corrigir `README.md`, que nega a existência do pacote de geometria, e `specs/002-geometry-core/quickstart.md`, que diz que nada foi executado, per FR-162 e FR-171 (contradicts)
- [x] T114 Provar em `packages/geometry/src/serialization/validate.test.ts` que parede curva e segundo pavimento são recusados, sem aproximação, per US1/AC4 e FR-141 (partial)
