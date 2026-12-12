---
description: "Task list for SPEC-001 — Project Foundation"
---

# Tasks: SPEC-001 — Project Foundation

**Input**: Design documents from `specs/001-project-foundation/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: **obrigatórios**. A spec exige testes unitários (FR-100), E2E (FR-101) e teste de
cabeçalhos (SEC-004), e a Constitution (Princípio IX) prevalece sobre o "OPTIONAL" do template.
Os testes de cada história são escritos **antes** da implementação e precisam falhar primeiro.

**Organization**: as tarefas são agrupadas por história de usuário. Todas as histórias são P1. A
ordem das fases segue a dependência técnica (ver "Dependencies"), não a numeração das histórias.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: história atendida (US1…US7, conforme spec.md)
- Os caminhos são relativos à raiz do repositório. As evidências vão para
  `specs/001-project-foundation/validation/` (FR-124)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: alinhar o runtime, limpar o template e instalar as versões decididas (research R-01–R-05).

- [x] T001 Criar `.nvmrc` com `26` e ajustar `package.json` da raiz: `engines.node: ">=26 <27"` e `packageManager: "pnpm@11.29.1"` (research R-01, R-02). Ativar Node 26 localmente antes das tarefas seguintes
- [x] T002 Atualizar `pnpm-workspace.yaml` com `engineStrict: true` e `saveExact: true`, e remover o `.npmrc` vazio da raiz (research R-02)
- [x] T003 Remover os artefatos do template sem responsabilidade: `apps/docs/`, `packages/ui/`, `apps/web/app/page.module.css`, os arquivos de demonstração em `apps/web/public/`, `apps/web/README.md`, as fontes Geist em `apps/web/app/fonts/` e `apps/web/app/favicon.ico`. Adicionar `apps/web/app/fonts/InterVariable.woff2` da release oficial `rsms/inter` (SIL OFL-1.1), conferindo o checksum publicado. Retirar `@repo/ui` de `apps/web/package.json` (research R-05, R-15)
- [x] T004 Criar `packages/config/` (`@repo/config`) fundindo `packages/typescript-config` e `packages/eslint-config`. O `packages/config/package.json` exporta `./tsconfig/base.json`, `./tsconfig/nextjs.json`, `./eslint/base` e `./eslint/next`, com as devDependencies da tabela "Justificativa de dependências" do plan.md. Mover os tsconfigs para `packages/config/tsconfig/` e excluir os dois pacotes antigos. Sem `@babel/*` e sem `eslint-plugin-only-warn` (research R-05, R-06)
- [x] T005 Reescrever `apps/web/package.json` com as dependências e versões exatas de research R-04 (incluindo `vite` 8.4.2, `@playwright/test`, `@axe-core/playwright` e `typescript` 6.0.3) e os scripts `dev`, `build`, `start`, `lint`, `check-types`, `test` e `test:e2e` de `specs/001-project-foundation/contracts/commands.md`
- [x] T006 Reescrever `package.json` da raiz: os scripts `dev`, `build`, `start`, `lint`, `check-types`, `test`, `test:e2e`, `format`, `format:check`, `audit` e `licenses:check` de `contracts/commands.md`, e as devDependencies `turbo` 2.11.14, `prettier` 3.10.2, `typescript` 6.0.3, `eslint` 10.17.0 e `@repo/config` (substituindo `typescript` 7.0.2)
- [x] T007 Executar `pnpm install` sob Node 26 e versionar o `pnpm-lock.yaml`. Confirmar que não há conflito de peer silenciado (EC-03) e registrar o comando e a saída em `specs/001-project-foundation/validation/install.md`

**Checkpoint**: o workspace instala de forma limpa sob Node 26 com a árvore de pacotes do plan.md.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: tipagem, lint, formatação, tarefas Turbo, infraestrutura de testes e base visual, que
todas as histórias usam.

**⚠️ CRITICAL**: nenhuma história começa antes desta fase.

- [x] T008 [P] Configurar `packages/config/tsconfig/base.json` (`strict`, `noUncheckedIndexedAccess`) e `packages/config/tsconfig/nextjs.json`. Fazer `apps/web/tsconfig.json` estender `@repo/config/tsconfig/nextjs.json` com o path `@/*` → `./*`, e remover o `strictNullChecks` redundante (FR-090)
- [x] T009 [P] Implementar `packages/config/eslint/base.js` conforme research R-06: `@eslint/js` recommended, `typescript-eslint` `strictTypeChecked` + `stylisticTypeChecked` com `projectService`, `no-explicit-any: error`, `@typescript-eslint/no-unused-vars: error`, `reportUnusedDisableDirectives: "error"`, `eslint-comments/require-description` e `no-unlimited-disable`, `turbo/no-undeclared-env-vars: error`, `no-eval`, `no-new-func` e `no-script-url` como `error`, `no-restricted-syntax` proibindo o atributo JSX `dangerouslySetInnerHTML` (selector `JSXAttribute[name.name='dangerouslySetInnerHTML']`, mensagem citando SEC-011) e `eslint-config-prettier` por último
- [x] T010 Implementar `packages/config/eslint/next.js` (estende a base, com `@next/eslint-plugin-next` recommended + core-web-vitals, `eslint-plugin-react-hooks` e ignores `.next/**`, `next-env.d.ts`, `playwright-report/**`, `test-results/**`). Criar `apps/web/eslint.config.js` e `eslint.config.js` na raiz, que lint apenas `scripts/**` e usa `@repo/config/eslint/base` (depende de T009)
- [x] T011 [P] Criar `.prettierrc.json` (padrões do Prettier) e `.prettierignore` (`pnpm-lock.yaml`, `.next`, `.turbo`, `coverage`, `playwright-report`, `test-results`, `.specify/`, `.claude/`, `.agents/`, `docs/design/figma-tokens.css` (cópia literal do Figma, que não deve ser reformatada) e `docs/design/references/`) na raiz (FR-091)
- [x] T012 Atualizar `turbo.json` conforme `contracts/commands.md`: `build` (`env: ["NEXT_PUBLIC_*"]`, outputs `.next/**` exceto cache/dev), `lint`, `//#lint:root`, `check-types`, `test` (outputs vazios), `test:e2e` (`dependsOn: ["build"]`, `cache: false`) e `dev` (`cache: false`, `persistent`). Sem cache remoto (FR-014)
- [x] T013 [P] Criar `apps/web/vitest.config.ts` com `environment: "node"`, include `**/*.test.ts`, exclude `e2e/**` e alias `@` → raiz da app (research R-07)
- [x] T014 [P] Criar `apps/web/playwright.config.ts`: projeto único `chromium` com `launchOptions.args` `--use-angle=swiftshader` e `--enable-unsafe-swiftshader`, `webServer` executando `pnpm build && pnpm start` na porta 3000, `reuseExistingServer: !process.env.CI`, `retries: 0` e reporter html só para artefato (research R-08)
- [x] T015 [P] Criar a fixture compartilhada `apps/web/e2e/fixtures.ts`, que estende o `test` do Playwright. Ela coleta `console.error`, `pageerror`, requisições de origem diferente da página e eventos `securitypolicyviolation` (via `addInitScript`), e falha o teste se houver algum ao final (SC-008, SC-012, SC-013). Todos os specs E2E importam desta fixture
- [x] T016 Confirmar as referências do design em `docs/design/`: `figma-tokens.css` (cópia literal dos tokens do Figma Make), `reforma3d-logo.svg` e `README.md` (procedência, mapeamento para shadcn, ajustes FR-035, regras de uso), **já criados em 2026-12-11**. As 10 capturas já estão em `docs/design/references/`, catalogadas no README. Confirmar que nenhum código do app do Make está no repositório (FR-036)
- [x] T017 [P] Configurar o Tailwind v4: `apps/web/postcss.config.mjs` (`@tailwindcss/postcss`) e `apps/web/app/globals.css` com `@import "tailwindcss"` e `@theme inline`, contendo os tokens do design Reforma3D e os pares `--*-foreground` exatamente como na tabela de data-model.md § Design tokens. Inclui os tokens extras `--primary-text`, `--warning-decorative` e `--shadow-card` (expostos como utilitários `text-primary-text`, `text-warning-decorative` e `shadow-card`), `--font-sans` apontando para a Inter, o `--radius` da tabela, o anel de foco de 2 px com `--ring` e a regra `prefers-reduced-motion: reduce` que zera transições. Somente tema claro (FR-030–FR-035, EC-16, research R-15)
- [x] T018 [P] Criar `apps/web/components.json` (shadcn, estilo new-york, baseColor neutral, cssVariables, aliases `@/components` e `@/lib`) e `apps/web/lib/utils.ts` com `cn()` (clsx + tailwind-merge)
- [x] T019 Reescrever `apps/web/app/layout.tsx`: `<html lang="pt-BR">`, `metadata` com o título `Reforma3D — Diagnóstico da fundação` e a descrição em pt-BR (contracts/ui-diagnostic-page.md § Documento), Inter via `next/font/local` a partir de `apps/web/app/fonts/InterVariable.woff2` (`weight: "100 900"`, `display: "swap"`, `variable: "--font-inter"`, consumida por `--font-sans` em `globals.css`, porque `--font-sans: var(--font-sans)` dentro de `@theme inline` seria referência circular), sem rede no build nem em runtime (FR-003, FR-020) e import de `globals.css` (FR-020, research R-15)
- [x] T020 Substituir `apps/web/next.config.js` por `apps/web/next.config.ts` com `reactStrictMode: true` e `poweredByHeader: false`
- [x] T021 Substituir `apps/web/app/page.tsx` por um Server Component mínimo com `<main>` e `<h1>Diagnóstico da fundação</h1>`. Executar `pnpm format:check`, `pnpm lint`, `pnpm check-types` e `pnpm build` e confirmar zero avisos

**Checkpoint**: todas as verificações locais passam numa app mínima. As histórias podem começar.

---

## Phase 3: User Story 1 — Inicializar o ambiente de desenvolvimento (P1) 🎯 MVP

**Goal**: qualquer desenvolvedor instala e executa o projeto só com o README, e versões incompatíveis falham cedo.

**Independent Test**: numa máquina com só os pré-requisitos, clonar, seguir o README e abrir a aplicação (quickstart V1).

### Validation for User Story 1

- [x] T022 [US1] Provar EC-01: com Node 22 ou 24 ativo, executar `pnpm install` e confirmar a falha citando a faixa `>=26 <27`. Provar EC-02: com outra versão de pnpm, confirmar que a versão de `packageManager` é adotada. Registrar em `specs/001-project-foundation/validation/us1-environment.md`

### Implementation for User Story 1

- [x] T023 [P] [US1] Criar `apps/web/.env.example` sem nenhuma variável, com comentários que expliquem a classificação pública/privada (data-model.md `Variável de ambiente.nome`), a obrigação de documentar toda variável sem valor real (data-model.md `Variável de ambiente.documentação`) e a declaração no turbo (data-model.md `Variável de ambiente.turbo`) (SEC-020, SEC-021, research R-18)
- [x] T024 [P] [US1] Atualizar `.gitignore` da raiz: ignorar `.env*` com exceção `!.env.example`, `playwright-report/`, `test-results/` e `.turbo/`. Remover a seção "Vercel"
- [x] T025 [US1] Reescrever `README.md` (seções de ambiente): visão geral do Reforma3D, objetivo da fundação, stack, requisitos (Node 26 via `.nvmrc`, pnpm), instalação, execução local, tabela de comandos de `contracts/commands.md`, variáveis de ambiente públicas e privadas com o alerta sobre `NEXT_PUBLIC_` (SEC-021) e estrutura do monorepo (FR-120 parcial)
- [x] T026 [US1] Validar a reprodutibilidade: duas instalações limpas (`rm -rf node_modules && pnpm install --frozen-lockfile`) sem alteração do lockfile, e `pnpm dev` respondendo em `http://localhost:3000` sem `.env` (SC-002, US-001 cenários 1–3 e 5). Acrescentar o registro em `validation/us1-environment.md`

**Checkpoint**: US1 está concluída e demonstrável sozinha.

---

## Phase 4: User Story 2 — Validar a aplicação web (P1)

**Goal**: a página de diagnóstico em pt-BR tem componentes estilizados, 404 e tratamento de erro, sem erros de hidratação.

**Independent Test**: abrir `/`, inspecionar o console, abrir `/nao-existe` e percorrer a página com teclado (quickstart V3).

### Tests for User Story 2 ⚠️ (escrever primeiro e verificar que falham)

- [x] T027 [P] [US2] Criar `apps/web/e2e/errors.spec.ts`: `/nao-existe` retorna HTTP 404 com heading `Página não encontrada` e link `Voltar ao início`, que leva a `/` (contracts/ui-diagnostic-page.md § Páginas de erro)
- [x] T028 [P] [US2] Criar `apps/web/e2e/diagnostic-page.spec.ts` (bloco "estrutura"): `lang="pt-BR"`, `<title>`, favicon `/icon.svg`, `banner` com a imagem de nome acessível `Reforma3D`, fonte servida pela própria origem, heading `Diagnóstico da fundação`, regiões `Cena 3D` e `Controles de diagnóstico` e varredura `@axe-core/playwright` com as tags `wcag2a`, `wcag2aa`, `wcag21aa` e `wcag22aa`, excluindo o `canvas` (SC-009). Usar a fixture de T015

### Implementation for User Story 2

- [x] T029 [P] [US2] Gerar os componentes com `pnpm dlx shadcn@4.24.1 add button radio-group switch label` em `apps/web/components/ui/`. Ajustar o código gerado para passar no lint estrito sem suprimir regras e sem `tw-animate-css` (plan.md § Justificativa de dependências). Os componentes **não** são copiados do export do Figma: o visual vem só dos tokens de T017 (FR-032)
- [x] T030 [P] [US2] Criar `apps/web/components/brand/reforma3d-logo.tsx` como componente SVG estático a partir do logo em `docs/design/` (`docs/design/reforma3d-logo.svg` + wordmark "Reforma3D" com "3D" em `--primary-text`, conforme `.logo` em `docs/design/figma-tokens.css`), com `role="img"` e `aria-label="Reforma3D"`. Revisar o SVG: sem `<script>`, atributos `on*`, `<foreignObject>` nem `href`/`xlink:href` externos (SEC-011). Gerar `apps/web/app/icon.svg` a partir do mesmo SVG (favicon por convenção do Next)
- [x] T031 [P] [US2] Criar `apps/web/app/not-found.tsx` (Server Component) conforme contracts/ui-diagnostic-page.md § Páginas de erro, com ícone Lucide decorativo (`aria-hidden`)
- [x] T032 [P] [US2] Criar `apps/web/app/error.tsx` e `apps/web/app/global-error.tsx` (client) com o heading `Algo deu errado`, texto compreensível e o botão `Tentar novamente` chamando `reset()`, sem exibir `error.message`, `digest` ou stack (SEC-012, FR-022). O `global-error.tsx` tem `<html lang="pt-BR">` próprio
- [x] T033 [US2] Estruturar `apps/web/app/page.tsx`: `<header>` (banner) branco com borda inferior `--border` e o `Reforma3DLogo`, `<main>` sobre `--background`, eyebrow em `text-primary-text`, `<h1>`, `<section aria-label="Cena 3D">` com placeholder estático de dimensões fixas e `<section aria-label="Controles de diagnóstico">`, em layout desktop-first que empilha em telas estreitas (NFR-007)
- [x] T034 [US2] Executar `pnpm test:e2e` para T027–T028 e confirmar verde, mais o passo 6 da quickstart V3 (erro controlado, US-002 cenário 5) com captura. Registrar em `specs/001-project-foundation/validation/us2-web.md`

**Checkpoint**: a interface convencional, a 404 e os boundaries de erro funcionam sem a cena 3D. Os controles interativos chegam em US3 (ver Dependencies).

---

## Phase 5: User Story 4 — Validar estado e schemas (P1)

**Goal**: o schema Zod e a store Zustand vanilla de diagnóstico, temporários e testados sem navegador.

**Independent Test**: `pnpm --filter web test` cobre os cenários US-004 1–5 (quickstart V6).

### Tests for User Story 4 ⚠️ (escrever primeiro e verificar que falham)

- [x] T035 [P] [US4] Criar `apps/web/features/diagnostic/diagnostic-config.test.ts`. Ele cobre: o ambiente de testes funciona; `normalizeHexColor` (data-model.md `DiagnosticColor`); aceitação de `DIAGNOSTIC_CONFIG` com tipo inferido; e rejeição, com `DiagnosticValidationIssue.field` correto (data-model.md §3), de cor malformada (`#abc`, `red`, `rgb()`), tipo errado, campo ausente, `NaN` e `Infinity` em `DiagnosticConfig.camera.position`, `DiagnosticConfig.camera.minDistance ≤ 0`, `DiagnosticConfig.camera.maxDistance ≤ minDistance`, `DiagnosticConfig.camera.maxPolarAngle` fora de (0, π/2), `DiagnosticConfig.initialColorId` fora da paleta, `DiagnosticConfig.palette` com menos de 2, mais de 8 itens ou `DiagnosticPaletteEntry.id` duplicado e `DiagnosticPaletteEntry.label` vazio (data-model.md §2–3)
- [x] T036 [P] [US4] Criar `apps/web/features/diagnostic/diagnostic-store.test.ts`. Ele cobre os valores iniciais de `DiagnosticState.color`, `DiagnosticState.visible`, `DiagnosticState.interaction` e `DiagnosticState.cameraResetRequest`. Cobre `setColor` válido, `setColor` com hex fora da paleta e com valor inválido (retorna `{ ok: false, issues }` e o **estado fica inalterado**), `setVisible` e `setInteraction` válidos e inválidos, e `reset()` restaurando todas as propriedades com `cameraResetRequest` incrementado (data-model.md §4, EC-10)

### Implementation for User Story 4

- [x] T037 [US4] Implementar `apps/web/features/diagnostic/diagnostic-config.ts` com cabeçalho "TEMPORÁRIO — não é contrato de domínio" (FR-042, FR-052). Ele contém: `normalizeHexColor` e o schema `DiagnosticColor` (data-model.md `DiagnosticColor`); `DiagnosticPaletteEntry` (data-model.md `DiagnosticPaletteEntry.id`, `.label`, `.hex`); `DiagnosticConfig` com os refinamentos de `path` (data-model.md `DiagnosticConfig.palette`, `.initialColorId`, `.initialVisible`, `.camera.position`, `.camera.minDistance`, `.camera.maxDistance`, `.camera.maxPolarAngle`); `DIAGNOSTIC_CONFIG` validado com `parse` no carregamento; o helper que converte `ZodError` em `DiagnosticValidationIssue[]` (data-model.md `DiagnosticValidationIssue.field` = `path.join(".")` e `DiagnosticValidationIssue.message` em pt-BR, sem stack nem nome de biblioteca); e os tipos via `z.infer` (FR-050, FR-051)
- [x] T038 [US4] Implementar `apps/web/features/diagnostic/diagnostic-store.ts` com `createDiagnosticStore()` (`zustand/vanilla`). O estado traz `DiagnosticState.color`, `DiagnosticState.visible`, `DiagnosticState.interaction` e `DiagnosticState.cameraResetRequest` (data-model.md §4). As ações `setColor`, `setVisible` e `setInteraction` recebem `unknown`, validam antes de aplicar e retornam `{ ok } | { ok: false, issues }`, e há `reset()`. Nada de persistência, histórico, posição de câmera ou middleware (FR-041, FR-043, FR-044)
- [x] T039 [US4] Executar `pnpm test` (vermelho antes de T037/T038 e verde depois) e registrar em `specs/001-project-foundation/validation/us4-state.md`

**Checkpoint**: a lógica de estado e validação está pronta e coberta, independente de React e de GPU.

---

## Phase 6: User Story 3 — Validar a renderização tridimensional (P1)

**Goal**: a cena procedural sob demanda orbitável, com o painel convencional controlando cor, visibilidade e restauração.

**Independent Test**: orbitar, aproximar, trocar a cor, ocultar e restaurar, com evidência gravada (quickstart V4).

### Tests for User Story 3 ⚠️ (escrever primeiro e verificar que falham)

- [x] T040 [P] [US3] Acrescentar a `apps/web/e2e/diagnostic-page.spec.ts` o bloco "controles". Ele cobre: selecionar `Madeira` no radiogroup `Cor do objeto` atualiza o `status` para "Cor atual: Madeira"; o switch `Mostrar objeto` alterna `aria-checked` e o texto do status; o botão `Restaurar configuração inicial` volta a "Sálvia" e ao objeto visível; e tudo funciona só por teclado (setas, Espaço, Enter), com foco visível (contracts/ui-diagnostic-page.md § Controles, EC-17, SC-006)
- [x] T041 [P] [US3] Criar `apps/web/e2e/scene.spec.ts`, que instrumenta via `addInitScript` a contagem de `drawElements`/`drawArrays` e de contextos criados e perdidos. Ele cobre: o `canvas` aparece; com 5 s de cena estática a contagem não muda (SC-010); arrastar e usar a roda geram novos quadros; a troca de cor gera ao menos um quadro novo; o redimensionamento mantém a proporção do canvas igual à do contêiner (EC-07); e após 10 ciclos `/` → `/nao-existe` → `Voltar ao início` há no máximo 1 contexto vivo (SC-011, EC-08, EC-09) (research R-08)

### Implementation for User Story 3

- [x] T042 [US3] Criar `apps/web/features/diagnostic/diagnostic-store-provider.tsx` (`"use client"`): uma store por instância via `useState(() => createDiagnosticStore())`, um contexto e o hook `useDiagnosticStore(selector)` com `useStore` (seletores granulares, research R-17)
- [x] T043 [US3] Criar `apps/web/features/diagnostic/diagnostic-panel.tsx` (`"use client"`) conforme contracts/ui-diagnostic-page.md § Controles. Ele traz: o RadioGroup `Cor do objeto` com um item por `DiagnosticConfig.palette` (rótulo = `DiagnosticPaletteEntry.label`, amostra de cor decorativa); o Switch `Mostrar objeto`; o Button `Restaurar configuração inicial` (ícone Lucide); e a live region `status` com cor, visibilidade e `DiagnosticState.interaction` em texto (data-model.md §3–4, FR-062, FR-063, FR-065)
- [x] T044 [P] [US3] Criar `apps/web/features/diagnostic/scene/webgl-support.ts` com `canUseWebGL2()`: tenta `getContext("webgl2")` num canvas descartável, captura exceções e libera o contexto com `WEBGL_lose_context` (FR-070)
- [x] T045 [US3] Criar `apps/web/features/diagnostic/scene/diagnostic-scene.tsx` (`"use client"`), com `<Canvas frameloop="demand" dpr={[1, 2]} shadows>` e as constantes de cena de data-model.md § Design tokens (fundo, chão, luz ambiente, luz direcional com sombra suave). Ele contém: a `RoundedBox` com cor e visibilidade lidas da store (`DiagnosticState.color`, `DiagnosticState.visible`); e o `OrbitControls` com `enableDamping={false}` e limites de `DiagnosticConfig.camera.minDistance`, `.maxDistance` e `.maxPolarAngle`, câmera inicial em `DiagnosticConfig.camera.position`, `onStart`/`onEnd` → `setInteraction`, e um efeito que observa `DiagnosticState.cameraResetRequest` e chama `controls.reset()` + `invalidate()`. Sem recursos remotos do Drei (`Environment`, `Text`, loaders) (FR-060, FR-061, FR-064, FR-080, research R-16)
- [x] T046 [US3] Criar `apps/web/features/diagnostic/scene/scene-slot.tsx` (`"use client"`): exibe o placeholder `Carregando visualização 3D…` com as mesmas dimensões, executa `canUseWebGL2()` após a montagem e, se positivo, carrega `diagnostic-scene` via `next/dynamic(..., { ssr: false })`. O estado sem suporte mostra um texto provisório, substituído em US5 (FR-082, FR-024)
- [x] T047 [US3] Integrar em `apps/web/app/page.tsx`: o `DiagnosticStoreProvider` envolvendo o `SceneSlot` na região `Cena 3D` (com `aria-describedby` para o resumo textual da cena) e o `DiagnosticPanel` na região `Controles de diagnóstico`. A página continua Server Component (FR-021, FR-023, FR-065)
- [x] T048 [US3] Executar `pnpm test:e2e` (T040–T041 verdes) e gravar a evidência visual da quickstart V4 no Chrome e no Firefox com aceleração gráfica, mais a captura de Performance (5 s sem quadros) e de memória após 10 navegações, em `specs/001-project-foundation/validation/` (`scene-chrome.webm`, `scene-firefox.webm`, `us3-scene.md`) (FR-102, SC-005, SC-010, SC-011)

**Checkpoint**: a cena e os controles convencionais funcionam de ponta a ponta. US2, cenário 2, também está coberto aqui.

---

## Phase 7: User Story 5 — Tratar incompatibilidade gráfica (P1)

**Goal**: falhas de WebGL ficam contidas na região da cena, com mensagem em pt-BR e o restante da página utilizável.

**Independent Test**: simular a ausência de WebGL e a perda de contexto, verificar a alternativa visual e usar os controles (quickstart V5).

### Tests for User Story 5 ⚠️ (escrever primeiro e verificar que falham)

- [x] T049 [P] [US5] Criar `apps/web/e2e/scene-fallback.spec.ts`. Com `addInitScript` fazendo `getContext("webgl2")` retornar `null`, e em outro caso lançar exceção, ele verifica: o `alert` com o texto do contrato; nenhum `canvas`; os controles do painel continuam operáveis e atualizam o status; e o texto não contém "WebGL", "three", "GPU" nem "driver" (contracts/ui-diagnostic-page.md § Estados, SC-007, US-005 cenários 1, 2 e 4)
- [x] T050 [P] [US5] Acrescentar a `apps/web/e2e/scene.spec.ts` o bloco "perda de contexto": `WEBGL_lose_context.loseContext()` exibe o status `A visualização 3D foi interrompida. Tentando recuperar…`, e `restoreContext()` remove a mensagem e volta a desenhar. Sem `restore`, após 5 s aparece a alternativa visual (EC-06, US-005 cenário 3)

### Implementation for User Story 5

- [x] T051 [P] [US5] Criar `apps/web/features/diagnostic/scene/scene-fallback.tsx`: `role="alert"`, ícone Lucide decorativo e o texto exato do contrato, com o botão opcional `Tentar novamente` quando receber `onRetry` (FR-070, SEC-012)
- [x] T052 [P] [US5] Criar `apps/web/features/diagnostic/scene/scene-error-boundary.tsx`: um class component mínimo que captura erros de render da cena, mostra `SceneFallback` com `onRetry` (remonta por `key`) e não registra detalhes na UI (FR-071)
- [x] T053 [US5] Acrescentar o tratamento de perda de contexto a `apps/web/features/diagnostic/scene/diagnostic-scene.tsx`. No `onCreated`, ouvir `webglcontextlost` (`preventDefault`, status de interrupção) e `webglcontextrestored` (limpar o status e `invalidate()`), com timeout de 5 s que sinaliza ao slot a passagem para o fallback. Remover os listeners na desmontagem (FR-072, EC-09)
- [x] T054 [US5] Atualizar `apps/web/features/diagnostic/scene/scene-slot.tsx` para usar `SceneFallback` no estado sem suporte e após a perda não recuperada, e para envolver a cena com `SceneErrorBoundary`
- [x] T055 [US5] Executar `pnpm test:e2e` (T049–T050 verdes). Validar manualmente com a aceleração gráfica desativada no Chrome e com `webgl.disabled` no Firefox, com captura em `specs/001-project-foundation/validation/us5-fallback.md`

**Checkpoint**: nenhuma falha gráfica derruba a interface.

---

## Phase 8: User Story 7 — Estabelecer uma fundação segura (P1)

**Goal**: CSP com nonce, cabeçalhos de segurança, auditoria de dependências, licenças e segredos, e documentação de segurança.

**Independent Test**: inspecionar os cabeçalhos em produção, rodar as varreduras e revisar `SECURITY.md` (quickstart V7).

### Tests for User Story 7 ⚠️ (escrever primeiro e verificar que falham)

- [x] T056 [P] [US7] Criar `apps/web/e2e/security-headers.spec.ts` conforme contracts/security-headers.md, cobrindo `/` e `/nao-existe`. Ele verifica: cada cabeçalho com o valor exato; `X-Powered-By` ausente; a CSP sem `unsafe-eval`, `unsafe-inline`, `*`, `http:` ou `https:`; o nonce com ≥ 128 bits e diferente em duas requisições; e a cena renderizando com zero `securitypolicyviolation` (via fixture T015) (SEC-001–SEC-004, SC-013)

### Implementation for User Story 7

- [x] T057 [US7] Criar `apps/web/proxy.ts` com nonce aleatório por requisição (`crypto.getRandomValues`, 16 bytes, base64). Ele monta a CSP de produção do contrato, e em `NODE_ENV=development` acrescenta apenas `'unsafe-eval'` em script-src e `'unsafe-inline'` em style-src (EXC-001). Define `Content-Security-Policy` na resposta e `x-nonce` no request, com o matcher que exclui `_next/static`, `_next/image`, `icon.svg` e prefetches (research R-09)
- [x] T058 [US7] Acrescentar `headers()` em `apps/web/next.config.ts` com `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options` e `Cross-Origin-Opener-Policy`, e `Strict-Transport-Security` somente quando `NODE_ENV === "production"` (contracts/security-headers.md, SEC-002)
- [x] T059 [US7] Garantir a renderização dinâmica para aplicar o nonce: chamar `await connection()` (de `next/server`) em `apps/web/app/layout.tsx`, conforme a documentação empacotada do Next 16 sobre CSP. Confirmar em `pnpm build` que as rotas aparecem como dinâmicas (ADR-0003)
- [x] T060 [P] [US7] Criar `scripts/check-licenses.mjs` (`// @ts-check`, sem dependências): executa `pnpm licenses list --json`, falha com código ≠ 0 em licença fora da allowlist de research R-11 e lista à parte as licenças sinalizadas (MPL-2.0, desconhecidas) para revisão (SEC-031)
- [x] T061 [P] [US7] Criar `.github/dependabot.yml` com os ecossistemas `npm` (diretório `/`) e `github-actions`, intervalo semanal e limite de PRs abertos (SEC-033, research R-10)
- [x] T062 [US7] Escrever `SECURITY.md` na raiz com: superfície de ataque atual; fronteiras de confiança; controles implementados (com a referência a cada SEC-*); controles não aplicáveis com motivo (CORS, CSRF, cookies, autenticação, uploads, API); riscos conhecidos (TS 7 adiado, nonce, Radix, `style-src-attr`); riscos futuros com threat modeling próprio (SEC-061); estratégia de dependências e de segredos; a tabela de licenças (incluindo a Inter OFL-1.1, versionada em `apps/web/app/fonts/`); e o procedimento de reporte pelo **reporte privado de vulnerabilidades do GitHub**, sem contato pessoal. A tabela de exceções segue os campos de data-model.md `Exceção de segurança.id`, `.controle`, `.escopo`, `.justificativa`, `.impacto`, `.tratamento` e `.revisão`, já com EXC-001. Não declarar conformidade com OWASP ou LGPD (SEC-060–SEC-062)
- [x] T063 [US7] Executar `pnpm test:e2e` (T056 verde), `pnpm audit`, `pnpm licenses:check` e, se houver Docker, o gitleaks local. Se o teste de CSP acusar o atributo `style` do Radix, aplicar apenas `style-src-attr 'unsafe-inline'` em `apps/web/proxy.ts` e registrar EXC-002 em `SECURITY.md`. Registrar os resultados em `specs/001-project-foundation/validation/us7-security.md`

**Checkpoint**: os controles de segurança estão implementados e verificados localmente.

---

## Phase 9: User Story 6 — Verificar qualidade automaticamente (P1)

**Goal**: as mesmas verificações rodam localmente e na CI do GitHub, e qualquer violação reprova.

**Independent Test**: introduzir violações locais (6 de 6) e abrir um PR, que executa os 3 jobs (quickstart V2 e V8).

- [x] T064 [US6] Criar `.github/workflows/ci.yml` conforme research R-13. Ele dispara em `push` para `main` e em `pull_request`, com `permissions: contents: read`, `concurrency` com cancelamento e `timeout-minutes` por job. Os jobs são `quality` (install `--frozen-lockfile`, `format:check`, `lint`, `check-types`, `test`, `build`), `e2e` (`playwright install --with-deps chromium`, `test:e2e`, upload do relatório só em falha) e `security` (`audit`, `licenses:check`, gitleaks em contêiner com `fetch-depth: 0`). O Node vem de `.nvmrc` e o pnpm de `packageManager` (FR-110–FR-112, SEC-040–SEC-043)
- [x] T065 [US6] Fixar cada ação externa em `.github/workflows/ci.yml` pelo SHA de commit completo da última tag estável (resolvido com `git ls-remote`, com a tag em comentário) e a imagem `ghcr.io/gitleaks/gitleaks` por digest. Registrar a decisão de fixação em `SECURITY.md` (SEC-042)
- [x] T066 [US6] Provar localmente a falha de cada categoria (formatação, lint, tipo, teste unitário, build, E2E) com as violações da tabela da quickstart V2, revertendo cada uma. Registrar os comandos e trechos de saída em `specs/001-project-foundation/validation/quality-gates.md` (SC-004)
- [x] T067 [US6] **Ação externa: confirmar com o responsável antes.** Fazer push da branch, abrir o PR e confirmar os jobs `quality`, `e2e` e `security` verdes. Fazer um commit com violação proposital, confirmar a reprovação e reverter. Registrar os links das execuções em `specs/001-project-foundation/validation/ci.md` (FR-110, FR-111, SC-003)

**Checkpoint**: as quality gates estão automatizadas e comprovadas.

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: documentação arquitetural, ADRs, README final e validação completa da entrega.

- [x] T068 [P] Escrever `docs/architecture.md`: organização do monorepo e responsabilidade de cada pacote e diretório (NFR-001); fronteiras cliente/servidor (tabela do plan.md); lugar e descartabilidade de `features/diagnostic`; fluxo de imports unidirecional e como evitar ciclos; convenções de arquivos, nomenclatura (kebab-case), imports (`@/`), componentes, funções, tipos (derivados de Zod) e tratamento de erros; e o padrão para a primeira variável de ambiente (data-model.md `Variável de ambiente.validação`) (FR-093, FR-122)
- [x] T069 [P] Escrever `docs/design-system.md` como guia de uso, **linkando** `docs/design/README.md` como fonte única de tokens, ajustes FR-035 (original × ajustado) e regras de uso, sem copiar essas tabelas. Conteúdo próprio: tipografia Inter (escala, pesos 400–700, tracking negativo em títulos), espaçamento, raios (`--radius` e variações de botão e card), sombra, estados hover/ativo/desabilitado, foco, movimento reduzido e o procedimento para atualizar o design (substituir tokens em `globals.css` e no README, recalcular contrastes, rodar o axe) (FR-031, FR-032, FR-035)
- [x] T070 [P] Escrever `docs/adr/0001-organizacao-do-monorepo.md` (remoção de `apps/docs` e `packages/ui`, `packages/config`, TS 6 em vez de 7, Node 26, pnpm 11) com os campos de data-model.md `ADR.Identificador` (`ADR-0001`, igual ao prefixo do arquivo), `ADR.Título`, `ADR.Status` (`Aceito`), `ADR.Data` (ISO-8601) e as seções obrigatórias `ADR.Contexto`, `ADR.Problema`, `ADR.Alternativas consideradas`, `ADR.Decisão`, `ADR.Justificativa`, `ADR.Consequências` e `ADR.Riscos` (research R-03, R-05, R-14)
- [x] T071 [P] Escrever `docs/adr/0002-integracao-da-stack-3d.md` (cena client-only com carregamento sob demanda, `frameloop="demand"`, detecção de WebGL 2, perda de contexto e teto do React imposto pelo R3F) com os mesmos campos de data-model.md `ADR.*` citados em T070 (research R-04, R-16)
- [x] T072 [P] Escrever `docs/adr/0003-csp-com-nonce.md` (nonce versus estática ou hash, renderização dinâmica e EXC-001) com os mesmos campos de data-model.md `ADR.*` citados em T070 (research R-09)
- [x] T073 Completar `README.md` com: execução de testes, verificações de qualidade (comando único de `contracts/commands.md`), gitleaks local opcional, convenções de contribuição (Conventional Commits e fluxo Spec Kit), navegadores suportados sem promessa universal (FR-073), limitações conhecidas (TS 7, pnpm 12, React < 19.4, acessibilidade da cena 3D, validação gráfica manual) e orientações básicas de segurança com link para `SECURITY.md` (FR-120, FR-121, NFR-004)
- [x] T074 Atualizar `CLAUDE.md` (estado atual, comandos de teste, `packages/config`, Node 26 e TS 6) e o bloco `[Unreleased]` de documentação, se houver. Executar `pnpm format`
- [x] T075 Executar a quickstart completa (V1–V9), incluindo o comando único de validação. Consolidar em `specs/001-project-foundation/validation/README.md` o índice de evidências, os comandos executados e as saídas, e a verificação de escopo SC-015 (sem `apps/docs`, `packages/ui`, rotas de API, Server Actions, IndexedDB, GLTF ou IA) (FR-124)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependências. T001 → T002 → T003 → T004 → T005/T006 → T007.
- **Foundational (Phase 2)**: depende do Setup e **bloqueia** todas as histórias.
- **US1 (Phase 3)**: depende só da fase 2. É o MVP.
- **US2 (Phase 4)**: depende da fase 2.
- **US4 (Phase 5)**: depende da fase 2. É independente de US2 (só TypeScript puro).
- **US3 (Phase 6)**: depende de **US4** (store e schema) e de **US2** (página, regiões e componentes shadcn).
- **US5 (Phase 7)**: depende de **US3** (slot e cena).
- **US7 (Phase 8)**: T056–T059 dependem de US3 (a CSP precisa ser validada com a cena renderizando). T060–T062 só dependem da fase 2.
- **US6 (Phase 9)**: depende de todas as verificações existirem (US2–US5, US7).
- **Polish (Phase 10)**: T068–T072 podem começar após US3. T073–T075 vêm por último.

### Desvio em relação à spec

A spec declara cada história testável de forma independente depois de US1. Na prática, **US3
consome a store de US4 e a página de US2**, e **US5 estende US3**. A ordem das fases reflete essa
dependência técnica. Os testes de cada história continuam isolados por arquivo e bloco.

### Within Each User Story

- Os testes são escritos primeiro e precisam falhar antes da implementação.
- Schema antes da store, store antes do provider e do painel, e slot antes da integração na página.
- A evidência ou validação da história fecha a fase.

### Parallel Opportunities

- Fase 2: T008, T009, T011, T013, T014, T015, T017 e T018 em paralelo. T010 espera T009.
- US1: T023 e T024 em paralelo.
- US2: T027 e T028 (testes) e depois T029, T030, T031 e T032 em paralelo.
- US2 e US4 podem andar **em paralelo**, porque não compartilham arquivos.
- US4: T035 e T036 em paralelo.
- US3: T040, T041 e T044 em paralelo.
- US5: T049, T050, T051 e T052 em paralelo.
- US7: T056, T060 e T061 em paralelo, e T060–T062 podem até adiantar-se a US3.
- Polish: T068–T072 em paralelo.

---

## Parallel Example: User Story 4

```bash
# Testes primeiro, em paralelo:
Task: "diagnostic-config.test.ts em apps/web/features/diagnostic/"
Task: "diagnostic-store.test.ts em apps/web/features/diagnostic/"
# Depois, em sequência: T037 (schema) → T038 (store) → T039 (execução)
```

## Parallel Example: User Story 3

```bash
Task: "Bloco 'controles' em apps/web/e2e/diagnostic-page.spec.ts"
Task: "apps/web/e2e/scene.spec.ts (render sob demanda, navegações)"
Task: "canUseWebGL2 em apps/web/features/diagnostic/scene/webgl-support.ts"
```

---

## Implementation Strategy

### MVP First (US1)

1. Fase 1 (Setup) → Fase 2 (Foundational) → Fase 3 (US1).
2. **Parar e validar**: um clone limpo instala, falha em Node incompatível e abre a app mínima seguindo o README.

### Incremental Delivery

1. Setup + Foundational + US1 → ambiente reproduzível.
2. US2 ∥ US4 → interface convencional + estado validado.
3. US3 → cena 3D integrada ao painel (primeira demonstração visual).
4. US5 → resiliência gráfica.
5. US7 → segurança.
6. US6 → CI comprovada no GitHub.
7. Polish → documentação, ADRs e validação final (Definition of Done).

A fundação só é considerada estável quando **todas** as fases estiverem concluídas (Constitution,
Princípio I). Cada fase termina com as verificações locais verdes e um commit Conventional
(`chore:`, `feat:`, `test:`, `docs:`, `ci:`).

---

## Notes

- [P] = arquivos diferentes e sem dependências pendentes.
- Nenhuma verificação ou teste pode ser desabilitado ou enfraquecido para passar (FR-094).
- T067 publica a branch no GitHub e exige confirmação explícita do responsável antes da execução.
- C-1 (unidade canônica) e C-5 (Figma) foram resolvidas pela emenda Constitution 1.0.1. Não há
  acompanhamento constitucional pendente para esta spec.
- O design já foi importado: tokens, fonte e logo estão em `docs/design/`. A T016 só confirma as
  capturas em `references/` e revisa o README.

---

## Phase 11: Convergence

- [x] T076 Restringir o matcher de `apps/web/proxy.ts` para excluir só os assets reais (`_next/static/…`, `_next/image` e `/icon.svg` exatos, com o `.` escapado), de modo que toda página HTML receba a CSP. Cobrir antes, em `apps/web/e2e/security-headers.spec.ts`, `/icon.svgabc`, `/icon.svg/x`, `/iconXsvg`, `/_next/staticabc` e `/_next/imagex`, que hoje devolvem a 404 sem CSP per SC-013, SEC-001 (partial)
- [x] T077 Definir o estado ativo dos controles e o hover do rádio e do switch em `apps/web/components/ui/`, só com tokens existentes e contraste AA. Cobrir com teste E2E e atualizar `docs/design-system.md`, que hoje registra a ausência do estado ativo per US2/AC2 (partial)
- [x] T078 Validar a página de diagnóstico no Safari 17+ e no Edge (cena, controles, teclado, CSP e console), registrar a evidência em `specs/001-project-foundation/validation/` e atualizar a tabela de navegadores do `README.md` per NFR-003, FR-073, plan: research R-08 (partial)
- [x] T079 Remover `minimumReleaseAgeExclude` de `pnpm-workspace.yaml` quando `pnpm install --frozen-lockfile` passar sem ele, ou registrar em `SECURITY.md` por que `eslint-scope`, `eslint` e `lucide-react` dispensam a espera mínima após a publicação per Constitution V, FR-004 (unrequested)
- [x] T080 Corrigir o hover da variante `destructive` em `apps/web/components/ui/button.tsx`, que deixa o texto branco em 4,3:1, para no mínimo 4,5:1, e retirar a pendência de `docs/design-system.md` per FR-034 (partial)
- [x] T081 Ajustar o resumo textual da região "Cena 3D" para não instruir a girar e aproximar a câmera quando a alternativa visual estiver no lugar da cena, com verificação em `apps/web/e2e/scene-fallback.spec.ts` per US5/AC1 (partial)
- [x] T082 Usar `--input` no contorno da variante `outline` de `apps/web/components/ui/button.tsx`, que hoje usa `--border` (1,2:1), conforme a convenção de contorno de controles de `docs/design-system.md` per FR-031 (partial)

---

## Phase 12: Convergence

- [x] T083 Corrigir a restauração da câmera em `apps/web/features/diagnostic/scene/diagnostic-scene.tsx`: `controls.reset()` volta ao alvo `[0, 0, 0]`, guardado na criação dos controles, e não ao alvo inicial `SCENE.target`, e assim o objeto muda de lugar na tela. Cobrir antes, em `apps/web/e2e/scene.spec.ts`, que a imagem da cena após "Restaurar configuração inicial" é igual à inicial, com e sem mover a câmera per FR-063, SC-006, US3/AC5 (partial)
- [x] T084 Corrigir `specs/001-project-foundation/validation/us3-scene.md` (item 5) e a linha SC-006 de `specs/001-project-foundation/validation/README.md`, que afirmam que o enquadramento volta ao inicial, e registrar a medição feita depois da T083 per FR-124, Constitution IX (contradicts)
