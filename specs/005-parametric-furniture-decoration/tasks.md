---
description: "Task list for SPEC-005 — Parametric Furniture & Decoration"
---

# Tasks: SPEC-005 — Parametric Furniture & Decoration

**Input**: Design documents from `specs/005-parametric-furniture-decoration/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [delivery-stages.md](./delivery-stages.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: **obrigatórios** (FR-150, FR-182 e Constitution, Princípio IX). Em cada fase, os testes vêm **antes** do código e precisam falhar primeiro. Os valores esperados são os de [contracts/fixtures.md](./contracts/fixtures.md), O1 a O5, feitos à mão: nunca mudam para acompanhar o código.

**Organization**: as fases seguem as etapas 005.0 a 005.6 e os cinco pull requests de [delivery-stages.md](./delivery-stages.md). O PR 0 é fundação, sem história. Cada história tem a sua fase; US7 e US9 têm duas, porque gravar e remover entram no PR 1 e arquivos e cópia no PR 3. A ordem é a da dependência técnica, e não só a da prioridade.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: história atendida (US1 a US12 = US-001 a US-012)
- Caminhos relativos à raiz. Testes unitários ficam ao lado do código (`*.test.ts`)
- `data-model.md` é a fonte das regras de cada campo, citadas como `Entidade.campo`
- "R-NN" é uma decisão de `research.md`; "O1" a "O5", tabelas de `contracts/fixtures.md`

## Regras para todas as tarefas

- **Estado do plano**: aprovado pelo responsável em 2026-12-19, com os itens A-01 a A-09 e os refinamentos de [plan.md](./plan.md) § Aprovações. O PR 0 começa depois da aprovação do relatório final de verificação.
- **Identificadores e ordem**: os identificadores não são renumerados. A ordem de execução é a das fases e das dependências, e não a sequência numérica: a T088 fica na Phase 3, e as tarefas T098 e T099 (Phase 3) e T100 (Phase 4) foram acrescentadas depois da análise. Total: 100 tarefas.
- Encerrar uma etapa exige os critérios do `delivery-stages.md`, e cada PR exige os três jobs da CI verdes. Uma etapa só começa com a anterior encerrada. Nenhuma tarefa depois da Phase 3 começa antes do merge do PR 0 (FR-191).
- `packages/geometry` não muda. Em `packages/renderer`, só o subcaminho `furniture-mesh`, a lista de símbolos públicos, a dependência de `@repo/furniture` e a lista de importações permitidas no lint. `apps/web` não muda no PR 0. Qualquer outra mudança nesses pacotes para e pede aprovação.
- Nenhuma dependência nova (R-19). `pnpm install` só para ligar o pacote novo do workspace, sem mudar versões no lockfile além dele.
- Teste anterior só muda quando um requisito novo o contraria, com o registro na evidência da etapa. As listas exatas de símbolos públicos crescem; nenhum símbolo existente sai.
- Toda tela nova nasce com teclado, foco, rótulo e texto de [ui-furniture.md](./contracts/ui-furniture.md). Nada de objetos, nomes ou posições vai para o console, a rede ou a URL (SEC-010).
- Nenhum texto afirma que um objeto cabe, passa ou está bem posicionado (FR-153).
- **Requisitos que valem em todas as tarefas** (conferidos na revisão de cada etapa): FR-001 a FR-007, FR-150 a FR-153, SEC-001 a SEC-010, SEC-014, NFR-001 a NFR-003, NFR-007 e NFR-008. Toda recusa preserva o estado anterior inteiro (FR-151).
- Mudança visual passa pelas três ferramentas de design de `CLAUDE.md`, com registro em `validation/`. Uma verificação não executada é registrada como não executada.
- Depois dos E2E de uma tarefa, apagar `~/Library/Caches/ms-playwright`, `apps/web/test-results` e `apps/web/playwright-report`.
- Commit, push, abertura e merge de pull request dependem de autorização do responsável.

---

# PR 0 — Domínio e extensões de contrato (sem mudança visível)

## Phase 1: Setup (etapa 005.0)

**Purpose**: linha de base e pacote novo vazio, com barreiras.

- [x] T001 Registrar a linha de base em `specs/005-parametric-furniture-decoration/validation/stage-0.md`: quantidade de testes por pacote, `bench` de `@repo/editor` e `@repo/renderer`, e abertura de `/visualizacao` na `main` pelo método da T112 da SPEC-004, com máquina, Node 26 e método (base do SC-012)
- [x] T002 Criar `packages/furniture/` com `package.json` (`@repo/furniture`, `type: module`, `exports` de `./limits`, `./catalog`, `./object`, `./frame`, `./shapes`, `./fixtures`, dependências `@repo/geometry` e `zod` 4.6.7, e de teste `vitest`, `fast-check` 4.11.0 e `@repo/config`, nas versões já fixadas), `tsconfig.json`, `vitest.config.ts` e scripts `lint`, `check-types`, `test` e `bench` como os de `packages/editor/package.json`; rodar `pnpm install` só para ligar o workspace
- [x] T003 [P] Criar `packages/config/eslint/furniture.js` pelo modelo de `packages/config/eslint/editor.js`: só `@repo/geometry/limits`, `zod` e o próprio pacote; sem `Date`, `Math.random`, `console`, `window`, `eval`, Node e importação dinâmica; e `packages/furniture/eslint.config.js` usando-o
- [x] T004 [P] Escrever `packages/furniture/tests/boundaries.test.ts` com amostras em `packages/furniture/tests/samples/` (importar `react`, `three`, `@repo/editor`, `@repo/renderer`, `zustand`, `Date`, `Math.random`), pelo modelo de `packages/editor/tests/boundaries.test.ts`, e um `README.md` nas amostras
- [x] T005 Acrescentar `@repo/furniture/*` às listas de permissão de `packages/config/eslint/editor.js` e `packages/config/eslint/renderer.js`, e às dependências de `packages/editor/package.json` e `packages/renderer/package.json`; atualizar as amostras de barreira do editor que provam o que ele não importa

**Checkpoint**: `pnpm lint check-types test` verdes com o pacote vazio; as barreiras recusam cada amostra.

---

## Phase 2: Foundational — `@repo/furniture` (etapa 005.0)

**Purpose**: catálogo, objeto, orientação, limites e formas, sem cena nem navegador (R-01, R-02, R-04, R-07). Bloqueia tudo o que vem depois.

### Testes primeiro

- [x] T006 [P] Escrever `packages/furniture/src/catalog.test.ts`: os 20 tipos da tabela de `contracts/furniture-api.md` § Catálogo comparados valor a valor (identificador, nome, categoria, faixas, padrão, elevação inicial, cor, versão 1, simétricos), sem tipo a mais nem a menos, e nenhum campo de marca, preço, loja ou URL (FR-010, FR-011, FR-015; data-model.md `FurnitureType.id`, `FurnitureType.version`, `FurnitureType.category`, `FurnitureType.width`, `FurnitureType.depth`, `FurnitureType.height`, `FurnitureType.defaultElevationMm`, `FurnitureType.defaultColor`, `FurnitureType.isSymmetric`)
- [x] T007 [P] Escrever `packages/furniture/src/object.test.ts`: estrutura e significado na ordem de `contracts/furniture-api.md` § Objeto; cada código de `ObjectIssue`; a tabela O3; `1e999`, `NaN`, `-0` lido como 0, frações em medidas, chaves a mais, `__proto__`; nomes com controle, direção de texto, só espaços, 100 e 101 caracteres; `normalizeRotation` com 370, −90, 720 e 360 (data-model.md `FurnitureObject.id`, `FurnitureObject.type`, `FurnitureObject.typeVersion`, `FurnitureObject.name`, `FurnitureObject.widthMm`, `FurnitureObject.depthMm`, `FurnitureObject.heightMm`, `FurnitureObject.sizeOrigin`, `FurnitureObject.position`, `FurnitureObject.rotationDeg`, `FurnitureObject.elevationMm`, `FurnitureObject.color`; SEC-003, SEC-006, SEC-007, SEC-008)
- [x] T008 [P] Escrever `packages/furniture/src/frame.test.ts`: tabela O1 inteira (cantos por giro, frente, base, topo, medidas pelo P-08, cópia, mover), com tolerância 0 nos ângulos retos e 10⁻⁶ mm nos demais; a mesa com profundidade maior que a largura mantém a frente (data-model.md `ObjectFrame.right`, `ObjectFrame.front`, `ObjectFrame.corners`, `ObjectFrame.box`, `ObjectFrame.baseMm`, `ObjectFrame.topMm`; FR-071, FR-090, FR-094, SC-029, V-10, EC-59)
- [x] T009 [P] Escrever `packages/furniture/src/shapes.test.ts`: tabela O5 (partes do sofá padrão e adaptações por limiar), tons por parte, o tapete com as seis faces (Q13) (FR-033, FR-037, FR-038)
- [x] T010 [P] Escrever `packages/furniture/tests/fidelity.test.ts` e a tabela `dimensionCases` em `packages/furniture/src/dimension-cases.ts`, exportada por `@repo/furniture/fixtures`: para os 20 tipos, as 27 combinações de mínimo, padrão e máximo (que incluem as oito extremas) e cada ponto de corte das adaptações e simplificações, 1 mm antes, no ponto e 1 mm depois; `extentsOf(shapeOf(o))` é exatamente o volume local, as medidas guardadas do objeto não mudam, toda primitiva tem as três medidas positivas e nenhuma sai do volume. A contagem de triângulos fica na T098 (FR-032, FR-034, FR-035, FR-038, SC-004, V-03, R-07)

### Implementação

- [x] T011 Implementar `packages/furniture/src/limits.ts` com as constantes de data-model.md § Limites, importando `MAX_COORDINATE_MM` e `MAX_NAME_LENGTH` de `@repo/geometry/limits` em vez de repeti-los (R-04)
- [x] T012 Implementar `packages/furniture/src/catalog.ts`: `CATALOG`, `CATEGORIES` com os nomes em português, `typeOf`, `isFurnitureTypeId`, tipos `FurnitureType`, `FurnitureTypeId`, `Category`, `Range`, congelados (data-model.md `FurnitureType.id`, `FurnitureType.version`, `FurnitureType.name`, `FurnitureType.category`, `FurnitureType.width`, `FurnitureType.depth`, `FurnitureType.height`, `FurnitureType.defaultElevationMm`, `FurnitureType.defaultColor`, `FurnitureType.frontLabel`, `FurnitureType.isSymmetric`; FR-010, FR-011, FR-016)
- [x] T013 Implementar `packages/furniture/src/object.ts`: `furnitureObjectSchema` (`z.strictObject`, inteiros e finitos conforme data-model.md `FurnitureObject.id`, `FurnitureObject.type`, `FurnitureObject.typeVersion`, `FurnitureObject.name`, `FurnitureObject.widthMm`, `FurnitureObject.depthMm`, `FurnitureObject.heightMm`, `FurnitureObject.sizeOrigin`, `FurnitureObject.position`, `FurnitureObject.rotationDeg`, `FurnitureObject.elevationMm` e `FurnitureObject.color`), `checkObject` na ordem tipo → versão → faixa do tipo → limites globais → topo → envelope dos quatro cantos, `normalizeRotation`, `isObjectName` (recusando U+0000 a U+001F, U+007F a U+009F, U+202A a U+202E e U+2066 a U+2069, R-03) e o resultado próprio `{ ok, value } | { ok, issue }`; o nome nunca entra em `ObjectIssue` (FR-020 a FR-024, FR-155, SEC-006, SEC-014)
- [x] T014 Implementar `packages/furniture/src/frame.ts`: `frameOf` com seno e cosseno exatos nos ângulos retos por tabela, `moveBy`, `resized` e `restoredSize` pelas fórmulas de data-model.md § Edit, e `copyPositionOf` com `OBJECT_GAP_MM`; só cálculo, sem conferir limites (data-model.md `FurnitureObject.position`, `FurnitureObject.widthMm`, `FurnitureObject.depthMm`, `FurnitureObject.heightMm`, `FurnitureObject.rotationDeg`, e `ObjectFrame.right`, `ObjectFrame.front`, `ObjectFrame.corners`, `ObjectFrame.box`, `ObjectFrame.baseMm`, `ObjectFrame.topMm` devolvidos por `frameOf`; R-02, FR-071, FR-080, FR-120, FR-180)
- [x] T015 Implementar `packages/furniture/src/shapes.ts` (primitivas `box` e `ellipticCylinder` de 16 lados, `extentsOf`, `TONES`, componentes `pés`, `frente` e `puxador` de `contracts/furniture-api.md` § Componentes comuns) e `shapeOf`, que despacha pelo tipo, só com caixas e prismas, sem chanfro nem arquivo externo, foscos e de cor sólida, com as seis faces de toda caixa (data-model.md § Shape, `FurnitureType.shape`; FR-030, FR-031)
- [x] T016 [P] Implementar as formas de sala em `packages/furniture/src/shapes/sofa.ts`, `armchair.ts`, `tv-stand.ts`, `coffee-table.ts` e `television.ts`, pela tabela de `contracts/furniture-api.md` § Por tipo
- [x] T017 [P] Implementar as formas de quarto em `packages/furniture/src/shapes/bed.ts`, `wardrobe.ts`, `nightstand.ts` e `dresser.ts`
- [x] T018 [P] Implementar as formas de cozinha em `packages/furniture/src/shapes/refrigerator.ts`, `stove.ts`, `cabinet.ts`, `table.ts` e `chair.ts`
- [x] T019 [P] Implementar as formas de banheiro, lavanderia e decoração em `packages/furniture/src/shapes/toilet.ts`, `vanity.ts`, `washing-machine.ts`, `rug.ts`, `plant.ts` e `picture.ts`
- [x] T020 Implementar `packages/furniture/src/fixtures.ts` com os objetos de `contracts/fixtures.md` (O1 a O5 e as casas mobiliadas `furnishedHouse`, `customSizes`, `rotations`, `sameType`, `againstWalls`, `overlapping`, `throughWalls`, `stacked`, `outsideRooms`, `atLimit`, `overLimit`), só dados, com o ambiente esperado de cada objeto
- [x] T021 Escrever `packages/furniture/README.md` (o que é, subcaminhos, convenção de eixos locais, frente, fidelidade, limites) com o exemplo de `contracts/furniture-api.md`, e `packages/furniture/tests/readme-example.test.ts` que o executa
- [x] T022 Escrever `packages/furniture/tests/public-contract.test.ts` com a lista exata de símbolos de cada subcaminho de `contracts/furniture-api.md` (FR-182)
- [x] T023 Registrar em `specs/005-parametric-furniture-decoration/validation/stage-0.md` o resultado de T006 a T022, os triângulos reais por tipo nas medidas máximas e a fidelidade sem exceção (V-03, V-10)

**Checkpoint (fim da 005.0)**: O1, O3 (parte do objeto) e O5 passam; fidelidade sem exceção.

---

## Phase 3: Foundational — extensões de `@repo/editor` e `@repo/renderer` (etapa 005.1)

**Purpose**: a casa com objetos, as 11 operações, histórico, formato 2 e malha dos objetos, sem tela (FR-006, FR-191).

### Testes primeiro

- [x] T024 [P] Escrever `packages/editor/src/house.test.ts` (acréscimos): `openHouse` com `objects` (até 200, cada um conferido, identidades únicas, ordem normalizada pela identidade, recusa `invalid-objects` com índice e sem nome), `EMPTY_OBJECTS` como padrão; casas sem objetos iguais às de antes (data-model.md `House.objects`; FR-150, FR-154, SEC-004, SEC-007)
- [x] T025 [P] Escrever `packages/editor/src/objects.test.ts`: tabela O2 (ambiente de referência, empate pela identidade no limite virtual da Casa F, ponto dentro da divisória), ponto de inserção igual a `innermostPoint`, dentro e com as distâncias de O2, inclusive `living` com a divisória (V-04); `objectsByRoom` na ordem de `furnishedHouse`; `nextObjectId` e `nextObjectName` pela tabela O4 (FR-051, FR-086, FR-112, R-03, R-06)
- [x] T026 [P] Escrever `packages/editor/src/object-edits.test.ts`: as 11 operações de `contracts/editor-api.md` com O1, O3 e O4 por `proposeEdit`; cada recusa da tabela com `reason`, `by` e `limits`; `unchanged` e as exceções da origem (EC-56); efeito `objects` com `object.id` do novo objeto em inserir e duplicar; projeto, análise, aparência e os demais objetos como as mesmas referências (FR-005, FR-025 a FR-028, FR-051, FR-071, FR-080, FR-085, FR-088, FR-092, FR-101 a FR-104, FR-111, FR-112, FR-120 a FR-124, FR-154 a FR-156, SC-005, SC-006, SC-008, SC-024, SC-025)
- [x] T027 [P] Escrever `packages/editor/tests/house-with-objects.properties.test.ts`: as 11 operações da SPEC-004 sobre `furnishedHouse` devolvem `objects` como a mesma referência e o mesmo resultado que sobre a casa sem objetos, inclusive com objetos atravessando paredes e fora dos ambientes (FR-130 a FR-132, P-16, SC-009)
- [x] T028 [P] Acrescentar a `packages/editor/tests/history.properties.test.ts` sequências de até 100 operações misturando casa e objetos sobre `furnishedHouse`: todo estado confirmado abre por `openHouse`, desfazer tudo e refazer tudo devolvem as casas inicial e final, e o custo de memória fica dentro do teto (data-model.md `Snapshot.objects`, `Snapshot.cost`; FR-160 a FR-165, SC-007)
- [x] T029 [P] Escrever em `packages/editor/src/house-file.test.ts` e `packages/editor/tests/hostile-house.test.ts` os casos de `contracts/house-file-v2.md` § Testes obrigatórios: ordem da leitura, versão 1 lida sem objetos com projeto e aparência iguais, ida e volta da versão 2 byte a byte, duas ordens de montagem com o mesmo texto, e um arquivo hostil por motivo (FR-171 a FR-174, SC-010, SC-011, SC-016, SC-027)
- [x] T030 [P] Escrever `packages/renderer/src/furniture-mesh.test.ts`: triângulos, trechos com `role: "object"` e a pintura de cada primitiva, seis faces em toda caixa com a normal para fora (a de baixo do tapete voltada para −Y da cena), `too-complex` acima do teto, e os cantos da malha posta por `placementOf` e convertida por `toProject` iguais aos de O1 com até 1 mm em 0°, 90°, 45° e 359° (FR-032, SC-004)
- [x] T098 [P] Escrever `packages/renderer/tests/furniture-triangles.test.ts`: para cada caso de `dimensionCases` de `@repo/furniture/fixtures` (as 27 combinações e os pontos de corte de todos os tipos), contar os triângulos de `buildFurnitureMesh`; nenhum passa de `MAX_OBJECT_TRIANGLES` e `MAX_OBJECTS` vezes o pior caso encontrado cabe em `MAX_ALL_OBJECT_TRIANGLES` (pior caso ≤ 500). Registrar o pior caso por tipo na evidência da etapa (data-model.md § Limites; R-07, A-08, FR-035)

### Implementação

- [x] T031 Estender `packages/editor/src/assemble.ts` e `packages/editor/src/house.ts`: `objects` na casa, `openHouse(project, appearance?, objects?)` com a conferência de T024 depois da aparência e o motivo `invalid-objects`, e `EMPTY_OBJECTS` (data-model.md `House.objects`)
- [x] T032 Implementar `packages/editor/src/objects.ts`: `referenceRoomOf`, `insertionPointOf`, `objectsByRoom`, `nextObjectId`, `nextObjectName` e `ObjectRef`, usando só `house.analysis` e as funções públicas do Geometry Core, sem validar nem analisar (data-model.md `FurnitureObject.id` para `nextObjectId`, `FurnitureObject.name` para `nextObjectName`; R-03, R-06)
- [x] T033 Implementar `packages/editor/src/object-edits.ts` (rascunho de cada operação de objeto e `checkObjectIntent`) e ligá-lo em `packages/editor/src/edits.ts`: união `ObjectEdit`, efeito `objects` com `object`, recusas novas, `ObjectChange`; o desvio para operações de objeto acontece antes de `draftOf`, como o das cores (R-05; data-model.md § Edit, § EditEffects)
- [x] T034 Fazer as 11 operações da SPEC-004 em `packages/editor/src/edits.ts` passarem `objects` adiante como a mesma referência (FR-131)
- [x] T035 Estender `packages/editor/src/history.ts`: `Snapshot.objects`, `cost.objects` com a deduplicação por referência, e `movedTo` montando a casa com os objetos do passo (R-12; data-model.md `Snapshot.objects`, `Snapshot.cost`, com `cost.objects`)
- [x] T036 Estender `packages/editor/src/house-file.ts`: `FILE_FORMAT_VERSION` 2, chaves do envelope por versão, `objects` em JSON canônico na escrita, leitura da versão 1 como `objects: []`, e `invalid-objects` no `ReadHouseResult` (R-13, `contracts/house-file-v2.md`)
- [x] T037 [P] Implementar `packages/renderer/src/furniture-mesh.ts` (`buildFurnitureMesh`, `placementOf`, `FurniturePart`, `FurnitureMesh`) pela troca de eixos de `toScene`, sem índice, com o teto conferido antes de alocar, e o subcaminho `./furniture-mesh` em `packages/renderer/package.json` (R-08, `contracts/renderer-furniture.md`)
- [x] T038 [P] Escrever `packages/editor/bench/objects.bench.ts`: as 11 operações de objeto na Casa F com 200 objetos (`atLimit`), e `writeHouse` e `readHouse` com 200 objetos; repetir `packages/editor/bench/edits.bench.ts` para conferir as operações da SPEC-004 com as metas de gravar e ler do R-16: `writeHouse` p95 até 16 ms e `readHouse` até 20 ms a mais que a F sem objetos, pela mediana (R-16, SC-016, A-08)
- [x] T088 Escrever `packages/editor/tests/spatial-foundation.test.ts`: para todos os objetos das fixtures, `frameOf` e `referenceRoomOf` iguais aos valores de `contracts/fixtures.md`, e as fixtures marcadas como conflito para a SPEC-006 continuam válidas (FR-152, FR-180, FR-181, SC-021)
- [x] T099 [P] Escrever `packages/editor/tests/id-isolation.test.ts`: uma casa válida com uma parede e um objeto de mesma identidade (`objeto-1`), lida sem recusa; operações de objeto e da casa mexem só no item citado; desfazer e refazer restauram cada um; `writeHouse` e `readHouse` de novo preservam os dois; e nenhuma referência usa só a identidade sem o tipo (R-03, A-03, SEC-007, EC-45)
- [x] T039 Atualizar os testes de contrato público em `packages/editor/tests/public-contract.test.ts` e `packages/renderer/tests/public-contract.test.ts`, e o exemplo executado do README de `packages/editor/README.md` com um objeto, mais `packages/renderer/README.md` com o subcaminho novo (FR-182)
- [x] T040 Escrever `docs/adr/0012-arquivo-da-casa-versao-2-com-objetos.md`: formato 2, leitura da 1, migração em memória, primeira gravação, falha na primeira gravação, versão anterior do app, versão por tipo e giro em graus inteiros; atualizar o índice de ADRs, se houver, e `docs/architecture.md` com o pacote novo e a direção de importação (V-06, A-04, A-05)
- [x] T041 Registrar em `specs/005-parametric-furniture-decoration/validation/stage-1.md`: testes das SPECs 002 a 004 sem mudança de valor esperado, `bench` antes e depois (SPEC-004 sem piora acima de 25%, objetos no R-16), tamanho do texto de `atLimit` e a Definition of Done do PR 0 de `delivery-stages.md`

**Checkpoint (fim do PR 0)**: O1 a O4 passam no editor; SC-009, SC-021 e SC-027 provados; tetos de triângulos provados nos extremos (T098); isolamento de identidades provado (T099); nada mudou em `apps/web`; ADR-0012 aceita; aprovação explícita do responsável e merge antes de qualquer outro PR.

---

# PR 1 — Pôr objetos na casa, achá-los e removê-los

## Phase 4: Foundational da tela (etapa 005.2)

**Purpose**: estado, seleção e camada de cena dos objetos, usados por todas as histórias de tela.

- [x] T042 Escrever testes em `apps/web/features/house-viewer/editor/editor-store.test.ts` e estender `apps/web/features/house-viewer/editor/editor-store.ts`: `Selection` com `{ kind: "object"; objectId }`, `sameSelection` e `existsIn` com objetos, `commit` de efeito `objects` sem mudar `scene` nem `sceneVersion`, e seleção limpa quando o objeto deixa de existir em desfazer, refazer ou troca de casa (data-model.md `Selection`; FR-060 a FR-062, SC-013)
- [x] T043 [P] Implementar `apps/web/features/house-viewer/scene/furniture-geometry.ts` e `furniture-paint.ts` com testes ao lado: `BufferGeometry` de `FurnitureMesh` memorizada por tipo, versão e medidas, e cor por vértice (`main` pela cor do objeto ou do tipo, `fixed` pelo tom) reescrita sem refazer a geometria (FR-036, FR-089)
- [x] T044 Implementar `apps/web/features/house-viewer/scene/furniture-layer.tsx`: um `<group>` por objeto com `placementOf`, `<mesh>` filha com um dos dois materiais compartilhados do R-08 (o fosco existente e a variante com `polygonOffset` para objetos rentes ao piso, criados uma vez e nunca descartados com um objeto) e `userData.parts`, fora de `HouseModel`; e um contador de reconstruções da casa só em teste (R-08, SC-013)
- [x] T045 Estender `apps/web/features/house-viewer/scene/element-at.ts` (com teste) para `role: "object"` e conferir que `element-picker.tsx` escolhe o mais próximo entre objetos e casa, e que, com uma parede e um objeto de mesma identidade, cada malha devolve o seu tipo e a seleção de um não destaca o outro (FR-063, A-03)
- [x] T046 [P] Implementar `apps/web/features/house-viewer/scene/object-highlight.tsx`: as 12 arestas do volume e a seta da frente no chão, a partir de `frameOf`, no estilo do destaque da SPEC-004 (FR-064, FR-181)
- [x] T047 Estender `apps/web/features/house-viewer/scene/scene-lights.tsx`: mapa de sombras refeito depois de cada alteração confirmada de objeto (R-08)
- [x] T100 Conferir em GPU real o tapete no piso e elevado nas vistas superior, 3D e interna: a face de baixo voltada para baixo, sem buraco visto de baixo, a de cima sem tremular sobre o piso (`polygonOffset`), e mudar a elevação ou mover sem refazer a geometria nem criar material; registrar capturas em `specs/005-parametric-furniture-decoration/validation/stage-2.md` (R-08, V-08, Q13)

**Checkpoint**: um objeto posto pela store aparece com a forma real, é clicável e destacado, e a casa não é redesenhada.

---

## Phase 5: User Story 1 — Consultar o catálogo e colocar um objeto (Priority: P1, etapa 005.2) 🎯 MVP

**Goal**: achar um tipo por categoria ou busca e inseri-lo num ambiente, num passo desfazível.

**Independent Test**: na Fixture F, só com o teclado, achar "Geladeira" por categoria e por busca, inserir na Cozinha e conferir cena, lista e painel com as medidas padrão (US-001).

- [x] T048 [P] [US1] Escrever `apps/web/e2e/furniture-insert.spec.ts`: os cenários 1 a 7 da US-001, EC-01 a EC-06 e EC-09, "Inserir" desativado no limite com a explicação de `contracts/ui-furniture.md`, e a inserção recusada: catálogo aberto, foco no botão do tipo, motivo mostrado e anunciado, e casa, seleção, histórico e gravação sem mudança (SC-001, FR-154, A-09)
- [x] T049 [P] [US1] Escrever testes e implementar `apps/web/features/house-viewer/editor/furniture/catalog-search.ts`: busca sem maiúsculas, acentos e espaços nas pontas por `NFD` (FR-013, EC-02)
- [x] T050 [P] [US1] Implementar `apps/web/features/house-viewer/editor/furniture/furniture-preview.tsx`: SVG de `shapeOf` nas medidas padrão, só com elementos React, `role="img"` e `aria-label` "Desenho de [tipo]", sem origem externa nem exceção nova na CSP (FR-014, SEC-009, R-15)
- [x] T051 [US1] Implementar `apps/web/features/house-viewer/editor/furniture/insertion-room.ts` (com teste) e `room-choice.tsx`: ordem do P-05 (selecionado → do objeto selecionado → da visão interna → escolha), a escolha explícita com grupo de opções, "Trocar ambiente" e o texto da casa sem ambientes com medidas (FR-051, EC-03, EC-04)
- [x] T052 [US1] Implementar `apps/web/features/house-viewer/editor/furniture/catalog-panel.tsx`: botão "Adicionar objeto" com `aria-expanded`, região no painel, busca, cinco grupos, medidas padrão, "Inserir [tipo]", aviso do P-19, Esc e "Fechar catálogo" com o foco de volta; carregado por `import()` só ao abrir (FR-012, FR-040, FR-041, FR-045, FR-053, R-15, A-09)
- [x] T053 [US1] Ligar a inserção em `apps/web/features/house-viewer/editor/house-editor.tsx`: `object-insert` pelo `roomId` escolhido, seleção do novo objeto, foco no título do painel, anúncio "[tipo] inserido na [ambiente]" e fechamento do catálogo; na recusa, o texto do código de recusa do domínio junto ao botão e na região de anúncios, sem repetir a regra na tela (FR-050, FR-052, FR-054, A-09)
- [x] T054 [US1] Medir a abertura de `/visualizacao` e a primeira abertura do catálogo contra a base de T001 e registrar em `specs/005-parametric-furniture-decoration/validation/stage-2.md`; acima de 15 ms, carregar mais sob demanda antes de seguir (SC-012, V-05, A5)

**Checkpoint**: a US1 funciona sozinha sobre o PR 0.

---

## Phase 6: User Story 2 — Selecionar um objeto e ver o que ele é (Priority: P1, etapa 005.2)

**Goal**: selecionar pela cena ou pela lista e ver nome, tipo, ambiente e medidas.

**Independent Test**: na `furnishedHouse`, selecionar cada objeto pela lista só com o teclado e os visíveis pela cena, e ler tipo, ambiente e medidas no painel (US-002).

- [x] T055 [P] [US2] Escrever `apps/web/e2e/furniture-select.spec.ts`: cenários da US-002, objeto coberto e dentro da parede achados pela lista, mover a câmera não seleciona, objeto mais próximo vence no clique, seleção por clique também na visão interna, destaque visível (FR-065, SC-002, SC-023, EC-29, EC-51)
- [x] T056 [US2] Estender `apps/web/features/house-viewer/editor/element-list.tsx` (com teste): grupo "Objetos" com `objectsByRoom`, nome, tipo e "Fora dos ambientes" por último (FR-042, FR-087, P-26)
- [x] T057 [US2] Implementar `apps/web/features/house-viewer/editor/furniture/object-panel.tsx` e `object-texts.ts` (com teste): título com o nome, "Tipo", "Ambiente" derivado, medidas só de leitura com a origem em texto, aviso do P-19; distinção entre editável, derivado e só leitura (FR-043, FR-044, FR-086, NFR-008)
- [x] T058 [US2] Conferir em `apps/web/e2e/furniture-select.spec.ts` que objetos a 90 m não mudam as câmeras iniciais nem "ver a casa inteira", e registrar em `validation/stage-2.md` em quais modos objetos distantes ficam visíveis (FR-157, SC-026, V-09, EC-60)

**Checkpoint**: US1 e US2 funcionam juntas.

---

## Phase 7: User Story 9, parte 1 — Remover (Priority: P2, etapa 005.2)

**Goal**: remover pelo painel e por Delete, e desfazer devolve o mesmo objeto.

**Independent Test**: inserir, remover pelo botão e por Delete, desfazer e conferir identidade e propriedades (US-009, parte de remover).

- [x] T059 [P] [US9] Escrever `apps/web/e2e/furniture-remove.spec.ts`: remover por botão e por Delete com anúncio, desfazer devolve identidade e propriedades, Delete sem efeito em campo, diálogo, catálogo aberto e arraste (FR-122, FR-123, SC-008, EC-54)
- [x] T060 [US9] Implementar `apps/web/features/house-viewer/editor/furniture/delete-key.ts` (com teste das condições do P-18) e o botão "Remover" em `object-panel.tsx`

---

## Phase 8: User Story 7, parte 1 — Encontrar os objetos ao voltar (Priority: P1, etapa 005.2)

**Goal**: gravar na versão 2 e abrir gravações da versão 1 sem gravar nada.

**Independent Test**: inserir, recarregar e encontrar; com uma gravação da versão 1, abrir e usar sem mudar o armazenamento até a primeira alteração confirmada (US-007, parte de gravar).

- [x] T061 [P] [US7] Escrever `apps/web/e2e/furniture-storage.spec.ts`: recarregar mantém objetos; SC-028 byte a byte (abrir, selecionar, mover a câmera, operação recusada); primeira alteração grava `formatVersion: 2`; falha simulada na primeira gravação mantém o registro da versão 1 (FR-170, FR-171, FR-175, EC-57, EC-62)
- [x] T062 [US7] Conferir e ajustar `apps/web/features/house-viewer/editor/open-saved-house.tsx` e `apps/web/features/house-viewer/editor/storage/save-queue.ts` para que a leitura da versão 1 abra a fila como `saved` e nada grave antes da próxima alteração confirmada; as mensagens de `invalid-objects` e `unsupported-version` em texto (R-13)
- [x] T063 [US7] Rodar o restante da 005.2 em `apps/web/e2e/visualization-lifecycle.spec.ts`: 100 inserções e remoções com a contagem de geometrias de volta ao início (SC-017, NFR-006); rede e console sem dados de objetos (SEC-010)
- [x] T064 [US7] Conferir os 20 tipos em GPU real nas três vistas, o tapete sem tremular (V-08) e as três verificações de design no catálogo, na lista, no painel e no destaque; registrar capturas e achados em `specs/005-parametric-furniture-decoration/validation/stage-2.md` e as cores e tons em `docs/design-system.md` (V-02, R-14, A-06)

**Checkpoint (fim do PR 1)**: critérios da 005.2 em `delivery-stages.md`.

---

# PR 2 — Ajustar medidas, girar, posicionar e arrastar

## Phase 9: User Story 3 — Usar as medidas do produto que quero comprar (Priority: P1, etapa 005.3)

**Goal**: mudar cada medida com a origem visível, restaurar o padrão e ver recusas com a faixa.

**Independent Test**: sofá com largura 2,4 m, origem "Informada por você", restaurar, e largura 4,01 m recusada com a faixa (US-003).

- [x] T065 [P] [US3] Escrever `apps/web/e2e/furniture-size.spec.ts`: cenários da US-003, EC-10 a EC-17, EC-56, EC-58 e EC-63, com a origem preservada em desfazer, refazer e recarregar (SC-005, SC-006, SC-024)
- [x] T066 [US3] Implementar `apps/web/features/house-viewer/editor/furniture/size-fields.tsx` com o campo de medida da SPEC-004: largura, profundidade, altura com a faixa do tipo, a origem em texto, "Restaurar medidas padrão" e textos de recusa com medida, valor e faixa em metros (FR-025 a FR-029, FR-046, FR-070 a FR-073, EC-18; data-model.md `FurnitureObject.sizeOrigin`)

---

## Phase 10: User Story 4 — Posicionar o objeto onde quero (Priority: P1, etapas 005.3 e 005.4)

**Goal**: mover pelo painel, teclado, "Levar para o ambiente…" e arraste, com elevação.

**Independent Test**: mover o sofá para a frente 10 cm, levá-lo para a Cozinha, mudar a elevação da televisão e arrastar o objeto selecionado na vista superior (US-004).

- [x] T067 [P] [US4] Escrever `apps/web/e2e/furniture-move.spec.ts`: cenários da US-004 pelo painel e teclado, "Levar para o ambiente…", elevação com O3, envelope com O3, EC-20, EC-22 e EC-55 (FR-080, FR-083, FR-085, FR-088, FR-100 a FR-104, SC-025)
- [x] T068 [US4] Implementar `apps/web/features/house-viewer/editor/furniture/move-controls.tsx`: grupo "Mover" com os quatro botões, passo 10 cm ou 1 cm, setas e Shift só com o foco no grupo, texto da frente do tipo, um passo do histórico por movimento (R-11, A-07, FR-080, P-28)
- [x] T069 [US4] Implementar "Levar para o ambiente…" e o campo "Altura do chão" em `object-panel.tsx` (FR-088, FR-101; data-model.md `FurnitureObject.elevationMm`)
- [x] T070 [P] [US4] Escrever `apps/web/e2e/furniture-drag.spec.ts`: arraste do selecionado nas vistas superior e 3D com mouse, toque emulado com um e dois dedos e roda; arraste de câmera não move objeto e vice-versa; Esc, `pointercancel`, perda de foco e perda de contexto cancelam; soltar no mesmo lugar não faz nada; para no envelope; nada gravado durante o arraste (FR-081, FR-082, FR-084, SC-003, EC-21, EC-23 a EC-28)
- [x] T071 [US4] Implementar `apps/web/features/house-viewer/scene/object-drag.ts` (com teste do estado `idle → pending → dragging → idle`) e ligá-lo à cena: ouvinte em captura no contêiner, só no objeto selecionado, plano horizontal na altura do ponto atingido, posição no `<group>` com `invalidate()`, limite ao envelope, uma `object-move` ao soltar, cursor `grab`, e sombra do objeto desligada só durante o gesto (R-10; data-model.md `ObjectDrag.objectId`, `ObjectDrag.pointerId`, `ObjectDrag.planeZ`, `ObjectDrag.grab`, `ObjectDrag.start`, `ObjectDrag.current`)
- [x] T072 [US4] Medir o quadro durante o arraste com `atLimit` (p95 até 33 ms) e o tempo até o resultado aparecer nas operações (até 100 ms), e fazer a V-01 completa (abrir, inserir, arrastar, gravar, ler, desfazer, memória e chamadas de desenho com 200 objetos) em `specs/005-parametric-furniture-decoration/validation/performance.md`; com malhas, materiais e chamadas de desenho do passe principal, do destaque e das sombras separadas, a gravação sem tarefa acima de 50 ms, e a memória separando recursos retidos, coleta de lixo e histórico. Se 200 não se sustentar, os cinco passos do R-16 (registrar, achar causas, otimizar e medir de novo, propor limite justificado, pedir aprovação), sem mudar `MAX_OBJECTS` (SC-014, SC-015, SC-016, P-15, V-01, A-08)

---

## Phase 11: User Story 5 — Girar o objeto (Priority: P1, etapa 005.3)

**Goal**: girar 90° nos dois sentidos e por graus inteiros, com normalização.

**Independent Test**: girar 90° à esquerda, digitar 370 e ver 10°, digitar 45,5 e ver a recusa (US-005).

- [x] T073 [P] [US5] Escrever `apps/web/e2e/furniture-rotate.spec.ts`: cenários da US-005, EC-15, EC-39 e a frente acompanhando o giro (FR-090 a FR-094, SC-029)
- [x] T074 [US5] Implementar `apps/web/features/house-viewer/editor/furniture/rotate-controls.tsx`: "Girar 90° para a esquerda" e "para a direita", campo "Giro em graus" inteiro, valor atual (data-model.md `FurnitureObject.rotationDeg`; FR-091, FR-092)

---

## Phase 12: User Story 6 — Desfazer e refazer tudo na mesma sequência (Priority: P1, etapa 005.4)

**Goal**: casa e objetos no mesmo histórico, pela tela.

**Independent Test**: alternar edições da casa e de objetos, desfazer e refazer tudo e conferir cada estado (US-006).

- [x] T075 [US6] Escrever `apps/web/e2e/furniture-history.spec.ts`: cenários da US-006, rótulos de `contracts/ui-furniture.md` § Anúncios, EC-07 e EC-34, e nada no histórico por seleção, câmera, arraste cancelado ou recusa (FR-160 a FR-164)
- [x] T076 [US6] Implementar `apps/web/features/house-viewer/editor/furniture/object-labels.ts` (com teste) com os rótulos e anúncios de cada `ObjectChange`, e usá-los no `commit`
- [x] T077 [US6] Registrar em `specs/005-parametric-furniture-decoration/validation/stage-3.md` e `stage-4.md` os critérios da 005.3 e da 005.4, as três verificações de design dos controles novos, e a sessão com pessoa de fora marcada para depois do merge (P-21)

**Checkpoint (fim do PR 2)**: SC-003 e SC-015 conferidos; V-01 cumprida ou, se falhou, os cinco passos do R-16 feitos e a decisão do responsável registrada. Sem isso o PR 2 não é mesclado, e `MAX_OBJECTS` não muda sem aprovação.

---

# PR 3 — Cor, nome, cópia e arquivos mobiliados

## Phase 13: User Story 8 — Dar cor e nome ao objeto (Priority: P2, etapa 005.5)

**Goal**: cor principal por paleta, código ou padrão, e nome livre.

**Independent Test**: pintar o sofá, voltar à cor padrão e renomeá-lo, com a forma intacta (US-008).

- [x] T078 [P] [US8] Escrever `apps/web/e2e/furniture-appearance.spec.ts`: cenários da US-008, código `#rrggbb` inválido, nome com marcação mostrado como texto, nome vazio e de 101 caracteres recusados, cor sem refazer a geometria (FR-036, FR-110 a FR-112, SEC-005, SEC-006, EC-48)
- [x] T079 [US8] Implementar `apps/web/features/house-viewer/editor/furniture/color-field.tsx` (paleta de objetos de R-14, código e "Cor padrão do tipo") e o campo de nome em `object-panel.tsx` (data-model.md `FurnitureObject.color`, `FurnitureObject.name`)

---

## Phase 14: User Story 9, parte 2 — Duplicar (Priority: P2, etapa 005.5)

**Goal**: cópia independente à direita, a 10 cm.

**Independent Test**: duplicar o sofá em 0° e em 90° e conferir posição, nome e independência (US-009, parte de duplicar).

- [x] T080 [P] [US9] Escrever `apps/web/e2e/furniture-duplicate.spec.ts`: cenários de duplicar da US-009, EC-08 e EC-53, cópia selecionada e anunciada (FR-120, FR-121)
- [x] T081 [US9] Implementar o botão "Duplicar" em `object-panel.tsx`, selecionando a cópia pelo `object.id` do efeito

---

## Phase 15: User Story 7, parte 2 — Trocar a casa mobiliada por arquivo (Priority: P1, etapa 005.5)

**Goal**: exportar, importar e restaurar com objetos; exemplo original sem objetos.

**Independent Test**: exportar `furnishedHouse`, importar e conferir byte a byte; importar arquivos hostis e da versão 1 (US-007, parte de arquivos).

- [x] T082 [P] [US7] Escrever `apps/web/e2e/furniture-files.spec.ts`: ida e volta byte a byte, arquivo da versão 1 importado e gravado na 2 antes de trocar, arquivos hostis recusados com casa, histórico e gravação preservados (SEC-012), "Voltar ao exemplo original" sem objetos, `atLimit` grava, abre, exporta e importa (FR-133, SC-010, SC-011, SC-016, SC-020, EC-40 a EC-50, EC-52, EC-61)
- [x] T083 [US7] Ajustar `apps/web/features/house-viewer/editor/replace-house.ts` (com teste) e os textos de recusa para `invalid-objects`, com o número do objeto e o tipo desconhecido como texto cortado em 40 caracteres, sem o nome (EC-42, SEC-006)
- [x] T084 [US7] Registrar em `specs/005-parametric-furniture-decoration/validation/stage-5.md` os critérios da 005.5 e as três verificações de design do campo de cor

**Checkpoint (fim do PR 3)**: ida e volta byte a byte; arquivos hostis recusados na tela.

---

# PR 4 — Convergência

## Phase 16: User Story 10 — Continuar editando a casa com os objetos dentro (Priority: P2, etapa 005.6)

**Goal**: editar a casa sem mexer nos objetos, pela tela.

**Independent Test**: na `furnishedHouse`, deslocar e engrossar a parede do meio, baixar as paredes e mover uma porta, e conferir que nenhum objeto mudou e que o ambiente de referência foi recalculado (US-010).

- [x] T085 [US10] Escrever `apps/web/e2e/furniture-house-edits.spec.ts` com o caso `editedWithObjects`: objetos iguais depois de cada edição da casa e de desfazer, ambiente de referência recalculado na lista, nenhuma edição recusada por causa de objetos (FR-130 a FR-132, SC-009, EC-30 a EC-38)

---

## Phase 17: User Story 11 — Fazer tudo sem mouse e sem ver a cena (Priority: P2, etapa 005.6)

**Goal**: todos os fluxos das US-001 a US-009 por teclado e por toque a 360 px.

**Independent Test**: percorrer as US-001 a US-009 só com o teclado, e a 360 px por toque sem arraste e sem rolagem lateral (US-011).

- [x] T086 [US11] Escrever `apps/web/e2e/furniture-keyboard.spec.ts` e acrescentar a 360 px ao projeto de toque do Playwright: todos os fluxos das US-001 a US-009 sem mouse e sem a cena, foco visível e ordem de tabulação, sem rolagem lateral (NFR-003, NFR-004, SC-018)
- [x] T087 [US11] Rodar Firefox e WebKit pelo Playwright nos E2E de objetos, conferir o teclado no Firefox e no Safari reais e o Edge, ou registrar como pendente em `specs/005-parametric-furniture-decoration/validation/browsers.md` (V-11, T108 e T113 da SPEC-004)

---

## Phase 18: User Story 12 — Construir a validação espacial sobre esta base (Priority: P3, etapa 005.6)

**Goal**: a SPEC-006 encontra os dados prontos e documentados.

**Independent Test**: sem tela, para cada objeto das fixtures, obter volume, cantos, base, topo, frente e ambiente de referência iguais aos feitos à mão (US-012).

- [x] T089 [US12] Acrescentar a `packages/furniture/README.md` e `packages/editor/README.md` a seção "Para a validação espacial": o que cada valor significa, as convenções de eixo e frente, e o que esta versão não verifica (FR-182, NFR-007)

---

## Phase 19: Polish & Cross-Cutting Concerns (etapa 005.6)

- [x] T090 [P] Atualizar `SECURITY.md` com a análise de ameaças do R-17 (arquivo, gravação, nomes, envelope, consumo gráfico) conferir cada controle de SEC-001 a SEC-014, e registrar que nenhuma dependência nova entrou (SEC-011, SEC-013, V-07)
- [x] T091 [P] Atualizar `docs/architecture.md` e `docs/design-system.md` com o estado final (pacote, direção de importação, paleta, tons, destaque, rótulo de origem) e `CLAUDE.md` com a SPEC-005 (FR-190)
- [x] T092 Repetir as medições de abertura, operações, arraste, gravação, leitura e memória e comparar com a base de T001 em `specs/005-parametric-furniture-decoration/validation/performance.md` com as metas do R-16, inclusive malhas, materiais e chamadas de desenho separadas por passe, nas mesmas condições da V-01 (SC-012 a SC-017, NFR-005)
- [x] T093 Conduzir a sessão de 15 minutos com uma pessoa de fora, com tarefas, resultados e dificuldades, ou registrá-la como pendente em `specs/005-parametric-furniture-decoration/validation/session.md` (SC-022, P-21, V-11)
- [x] T094 Conferir que nenhum texto da interface afirma que um objeto cabe, passa ou está bem posicionado, e que o aviso do P-19 aparece no catálogo e no painel (SC-019, FR-153)
- [x] T095 Rodar `pnpm format:check`, `lint`, `check-types`, `test`, `build`, `test:e2e`, `run audit` e `licenses:check`, e registrar a saída em `specs/005-parametric-furniture-decoration/validation/stage-6.md`
- [x] T096 Escrever `specs/005-parametric-furniture-decoration/validation/traceability.md`: cada FR, SEC, NFR e SC com teste ou evidência, ou pendência registrada; e as condições V-01 a V-11 cumpridas ou levadas ao responsável
- [x] T097 Rodar `/speckit-converge`, resolver os achados e pedir a aprovação formal do responsável (DoD 10, FR-192)

---

## Dependencies & Execution Order

```text
Phase 1 ─► Phase 2 ─► Phase 3 ─► [PR 0, merge] ─► Phase 4 ─► Phases 5–8 ─► [PR 1] ─► Phases 9–12 ─► [PR 2] ─► Phases 13–15 ─► [PR 3] ─► Phases 16–19 ─► [PR 4]
```

- **Phases 1 a 3 (PR 0)** bloqueiam tudo: sem elas não há objeto, operação nem arquivo.
- **Phase 4** bloqueia todas as histórias de tela.
- **US1 (Phase 5)** vem antes de US2, US9 e US7, que precisam de um objeto inserido.
- **US3, US4 e US5** dependem de US2 (painel). O arraste (T070, T071) vem depois de mover pelo painel (A6).
- **US6** junta operações de casa e objetos, e por isso vem depois de US3 a US5.
- **US8 e US9 (duplicar)** dependem do painel. **US7 parte 2** depende do PR 1 (formato 2 já gravando).
- **US10, US11 e US12** conferem o todo, e por isso vêm no fim, mas os testes de domínio delas já existem no PR 0 (T027; T088, na Phase 3, usa T020 e T032).

## Parallel Opportunities

- **Phase 1**: T003 e T004.
- **Phase 2**: os testes T006 a T010 juntos; depois as formas T016 a T019 juntas.
- **Phase 3**: os testes T024 a T030, T098 e T099 juntos; T037 e T038 em paralelo com T031 a T036; T088 depois de T032.
- **Phase 4**: T043 e T046.
- **PR 1**: os E2E T048, T055, T059 e T061 podem ser escritos juntos; T049 e T050 em paralelo.
- **PR 2**: T065, T067, T070 e T073 podem ser escritos juntos.
- **PR 3**: T078, T080 e T082.
- **Phase 19**: T090 e T091.

Exemplo, Phase 2:

```text
Juntas: T006 catalog.test.ts · T007 object.test.ts · T008 frame.test.ts · T009 shapes.test.ts · T010 fidelity.test.ts
Depois: T011 → T012 → T013 → T014 → T015, e então T016 · T017 · T018 · T019 juntas
```

## Implementation Strategy

- **MVP**: PR 0 e as Phases 4 e 5 (US1): inserir um objeto reconhecível com as medidas padrão e desfazer. Ainda dentro do PR 1, US2, a remoção e a gravação completam o primeiro incremento que a pessoa usa.
- **Incrementos**: cada PR deixa o produto funcionando e as casas gravadas abrindo. O formato 2 entra cedo (A2), por isso nada inserido se perde ao recarregar.
- **Pontos de divisão** (de `delivery-stages.md`): PR 0 em 0a (Phases 1 e 2) e 0b (Phase 3); PR 2 em 2 (Phases 9, 11 e a parte de painel da 10) e 2b (T070 a T072 e Phase 12).
- **Parar e pedir decisão** se: a fidelidade falhar em algum tipo (corrigir a forma, nunca a faixa); a V-01 não sustentar 200 objetos; a abertura passar de 15 ms acima da `main`; qualquer tarefa exigir mudar `packages/geometry` ou outra parte do renderer.

## Phase 20: Convergence

- [x] T101 Medir aplicar medida, girar, pintar, duplicar e refazer com 200 objetos em `apps/web/perf/furniture-performance.spec.ts` per SC-014 (partial)
- [x] T102 Criar o `bench` de `buildFurnitureMesh` nas medidas máximas em `packages/renderer/bench/furniture-mesh.bench.ts` per plan: R-16 (missing)
- [x] T103 Ligar o texto das janelas de confirmação ao `<dialog>` com `aria-describedby` em `apps/web/features/house-viewer/editor/confirm-dialog.tsx` per NFR-003 (partial)
- [x] T104 Passar a frase nova da janela de troca e as vistas de 390 px que faltavam na T084 pelas três verificações de design per DoD 6 (partial)
- [x] T105 Investigar as falhas dos E2E de objetos no Firefox e no WebKit listadas em `specs/005-parametric-furniture-decoration/validation/browsers.md`, e corrigir o que for defeito da aplicação per plan: Target Platform (partial)

## Phase 21: Convergence

- [x] T106 Levar ao responsável a diferença entre o R-14 (14 cores distintas do catálogo e 6 neutras, 20 na paleta) e o código (`object-palette.ts`, 17 amostras: o catálogo tem menos cores distintas e uma coincide com uma neutra), e registrar a decisão: corrigir o número no `research.md` ou acrescentar cores per plan: R-14 (partial)
