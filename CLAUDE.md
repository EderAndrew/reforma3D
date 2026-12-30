# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Reforma3D (by NativCode) is a web app for home-renovation planning by non-experts: turn floor plans into interactive 3D, try finishes/furniture, check dimensions, estimate material costs (never labor). Project docs and the constitution are written in Brazilian Portuguese.

**Current state:** SPEC-001 to SPEC-006 are complete. SPEC-007 (materials and budget) is in progress: stages 007.0, the domain in `@repo/materials-budget`, and 007.1, the budget in the house (house file version 3, ADR-0015), are done; the only visible change is the message for a house too large to save. SPEC-005 (parametric furniture and decoration, branch `005-parametric-furniture-decoration`) was formally approved by the owner on 2026-12-21 (T097): the catalog and the object panel in `/visualizacao`, over `@repo/furniture`, the eleven `object-*` edits of `@repo/editor`, house file version 2 and the furniture meshes of `@repo/renderer`. SPEC-006 (spatial validation, branch `006-spatial-validation`) was formally approved by the owner on 2026-12-26 (T108): the "Conferência do espaço" in `/visualizacao`, over `@repo/spatial-validation`. Not measured in SPEC-006: the outside-person session (T104, SC-024), and real Firefox, Safari, Edge and touch devices (V-06). Not measured in SPEC-005: the outside-person session (`validation/session.md`, SC-022). The object E2E tests pass in Playwright's Firefox and WebKit (T105, `validation/browsers.md`), and so do the SPEC-003 and SPEC-004 tests that used to fail there, but CI runs only Chromium and the whole suite has not been run in those two browsers. The stages and PRs are in `specs/005-*/delivery-stages.md`. From SPEC-004, two checks were left for later verification by the owner (T107 outside-person session, so SC-014 and SC-031 are not measured; T108 keyboard in real Firefox and Safari), and Edge is recorded as not verified (T113). Each feature's state is in its `specs/NNN-*/tasks.md` and `validation/`, and each package's API is in its README. A draft only becomes a project through `validateProject`. `/visualizacao` is the editor. `/verificacao`, with the test houses, is temporary. Don't assume the target architecture below already exists.

Read before changing code: the README of the package you touch, `docs/architecture.md` (boundaries, import direction, code conventions), `docs/design-system.md` (tokens and states), `docs/adr/` (decisions) and `SECURITY.md` (controls and CSP exceptions).

## Commands

pnpm workspaces + Turborepo (pnpm 11.29.1, Node 26 as in `.nvmrc`, TypeScript 6.0.3). `pnpm install` fails on any other Node major. Run from the repo root:

```sh
pnpm install
pnpm dev                       # web on :3000
pnpm build | pnpm start
pnpm format:check | pnpm lint | pnpm check-types
pnpm test                      # Vitest (unit, node environment)
pnpm test:e2e                  # Playwright against the production build, needs port 3000 free
pnpm run audit                 # not `pnpm audit`, which runs the built-in and ignores the severity threshold
pnpm licenses:check
pnpm format                    # the only command that changes files
pnpm exec turbo <task> --filter=web                       # one workspace
pnpm --filter web exec vitest run <file>                  # one unit test file
pnpm --filter web exec playwright test <file> -g "<name>" # one E2E test
```

- `lint` runs ESLint with type information and `--max-warnings 0`, so any warning fails. `any`, unjustified `eslint-disable` and undeclared env vars are errors.
- `check-types` in `apps/web` runs `next typegen && tsc --noEmit`.
- After the Playwright tests for a task, once nothing else in that task needs them, delete what they left behind: `~/Library/Caches/ms-playwright` (the downloaded browsers) and `apps/web/test-results` and `apps/web/playwright-report`. The next E2E run needs the browsers again: `pnpm --filter web exec playwright install chromium` (add `firefox` or `webkit` only when a task tests them).
- CI (`.github/workflows/ci.yml`) runs `quality`, `e2e` and `security`. All three are required to merge into `main`. Pin actions by commit SHA.
- Don't upgrade TypeScript to 7 (`typescript-eslint` limit) or React to 19.4+ (React Three Fiber 9 limit). See ADR-0001 and ADR-0002.
- Turborepo's and Next.js's behavior may differ from your training data. Read the `docs/` inside the installed `turbo` package and `next/dist/docs/` before changing their configuration (see `AGENTS.md` and `apps/web/AGENTS.md`). Keep their managed blocks committed.

## Workspace layout

- `apps/web`: `app/` (routes), `features/<name>/`, `components/` (`ui/` is shadcn/ui), `lib/`, `e2e/`, `proxy.ts` (nonce CSP). Imports go one way: `app → features → components → lib`. `@/` maps to `apps/web`.
- `packages/config` (`@repo/config`): shared `tsconfig/{base,nextjs}.json` and `eslint/{base,next}`. No build step.
- `packages/geometry` (`@repo/geometry`): the geometry core (SPEC-002). Pure functions for units, lengths, areas, walls, rooms, openings, drafts and validation. It is the only source of product measurements. Benchmarks are in `bench/`.
- `packages/renderer` (`@repo/renderer`): pure functions from project to scene data, no React, browser or Node (ADR-0007). Its README example is a real test (`tests/readme-example.test.ts`), and `tests/public-contract.test.ts` pins the exported symbols.
- `packages/furniture` (`@repo/furniture`): the furniture catalog, object schema and checks, procedural shapes and test fixtures (SPEC-005). It may import only `@repo/geometry/limits`, `zod` and itself, with no `Date`, `Math.random` or `console`.
- `packages/spatial-validation` (`@repo/spatial-validation`): pure functions that check a furnished house and return a derived report (SPEC-006, ADR-0013). It may import only `@repo/geometry`, the `frame`, `shapes`, `object` and `catalog` subpaths of `@repo/furniture`, and itself. A finding never refuses an edit, never changes the house and is never saved. Expected fixture values are hand-computed. State and screens live in `apps/web/features/house-viewer/editor/spatial`.
- `packages/materials-budget` (`@repo/materials-budget`): pure functions for material quantities and cost, never labor (SPEC-007, ADR-0014). It may import only `@repo/geometry`, `@repo/furniture/catalog`, `zod` and itself, with no React, browser, `Date`, `Math.random` or `console`. Money is integer cents and unknown is `null`, never zero. Its README example is a real test (`tests/readme-example.test.ts`), and `tests/public-contract.test.ts` pins the exported symbols. So far only paint is calculated, no screen shows it, and `@repo/editor` uses only `/budget` and `/limits`. Expected fixture values are hand-computed.
- `packages/editor` (`@repo/editor`): pure functions for edits, history, appearance, furniture objects, the budget and the house file, with no React or browser (SPEC-004, SPEC-005, SPEC-007). It may import only `@repo/geometry`, `@repo/furniture`, `@repo/materials-budget/{budget,limits}`, `zod` and itself. Its README example is a real test (`tests/readme-example.test.ts`), and `tests/public-contract.test.ts` pins the exported symbols. State and screens live in `apps/web/features/house-viewer/editor`.
- `features/diagnostic/` is temporary and is not a domain contract. Reuse its patterns, not its schema or store.
- `turbo.json`: `build`/`lint`/`check-types` depend on dependencies' tasks (`^`), and `test:e2e` depends on `build`. Env vars that affect the build must be declared there.
- The CSP blocks `eval` and unknown inline scripts. Client modules that use Zod need `z.config({ jitless: true })`, set in `diagnostic-config.ts` and in each package schema module (`geometry`, `editor/appearance`, `furniture/object`), because import order must not matter. A missing one shows up only in E2E as a `script-src eval` CSP violation.

## Spec-driven workflow (mandatory)

The project constitution at `.specify/memory/constitution.md` overrides specs, plans, tasks and templates. Read it before any non-trivial work. Feature work follows GitHub Spec Kit (skills `speckit-*`):

Constitution → `/speckit-specify` → `/speckit-clarify` (if needed) → `/speckit-plan` → `/speckit-tasks` → `/speckit-analyze` (required before implement) → `/speckit-implement` → validate (quality gates + `/speckit-converge`).

- No relevant feature is implemented without a spec. Significant architecture decisions go in ADRs under `docs/adr/`: DB/backend, AI provider, geometry model, canonical unit, persistence, auth, queues, payments.
- Feature artifacts live in `specs/NNN-short-name/` (`spec.md`, then `plan.md`, `tasks.md`, `checklists/`). The active feature is the one named in `.specify/feature.json`, which currently points to `specs/007-materials-budget-engine`. That file is git-ignored, so check it in a fresh clone. In SPEC-005, furniture objects are house data stored alongside the project and its appearance. They do not go through the geometry core, so an object operation must not revalidate, reanalyze or rebuild the house (SC-013). SPEC-005 adds no new dependencies (R-19). The house file moved to version 2 in SPEC-005 (ADR-0012) and to version 3 in SPEC-007; versions 1 and 2 are still read (ADR-0015). In SPEC-004's UI, "revisada" stands for the domain's `confirmed`. The skills drive helper scripts in `.specify/scripts/bash/` and templates in `.specify/templates/`.
- SPEC-002 shipped as one spec in three PRs and nine stages (`specs/002-geometry-core/delivery-stages.md`). Expected fixture values in its `contracts/fixtures.md` are hand-computed: never change them to match code output. The same rule holds for SPEC-003, which shipped in five PRs and ten stages.
- Plans run a "Constitution Check" against Principles I–X before Phase 0 and after Phase 1.
- When the tasks template marks tests as "OPTIONAL", the constitution still requires tests for critical domain rules. Specs must record their security/privacy controls under Requirements/Edge Cases, because the spec template has no dedicated section for them.
- Done means acceptance criteria met, tests passing, and lint + typecheck + build passing. Never claim tests pass without running them. Never add dependencies without justification.
- Use Conventional Commits. Keep changes small, on branches tied to specs.

## Architectural rules from the constitution

- **Simplicity first (KISS/YAGNI):** add packages, services and tech only on demonstrated need. Target structure (direction, not obligation): `apps/web`, `apps/api` (only when server processing is needed), `packages/{domain,geometry,renderer,schemas,ui,config}`, `docs/adr`, `specs`.
- **Framework-free domain:** business rules must not depend on React, Next.js, Three.js/R3F or AI SDKs. A versioned, structured project model is the single source of truth, and 2D, 3D, budget and validations derive from it. Keep persistent project state separate from UI/camera/selection/async state. Camera updates must not re-render the UI. Design history for undo/redo.
- **Deterministic precision:** metric units with a documented canonical internal unit (fractional millimeters, ADR-0004) and explicit conversions. Money must not use floating point (ADR pending). Unknown prices are never zero, and budgets distinguish known, estimated and incomplete values.
- **AI is an untrusted interpreter:** outputs follow versioned schemas (Zod) and are validated deterministically. AI output is never executed as code. AI never computes final areas or budgets. Track the provenance of each measurement (confirmed vs. inferred). Credentials stay server-side.
- **Backend is NestJS only** (modular monolith). Next.js Route Handlers, API Routes and Server Actions must not stand in for a domain backend.
- **Local-first:** IndexedDB persistence with versioned, validated-on-read data and migrations. Invalid imports never silently overwrite projects.
- **3D:** Three.js + React Three Fiber + Drei. Use procedural geometry derived from dimensional parameters, avoid continuous render loops, dispose of GPU resources, and handle WebGL context loss.
- **Frontend stack:** Next.js, React, Tailwind CSS, shadcn/ui, Zustand, Lucide, Zod.
- Floor plans are private data (LGPD). Security follows OWASP, including the API and LLM Top 10.

## Design and front-end verification (mandatory)

Whenever you create or change design, fonts or images (UI components, styles, tokens, typography, icons, logos, raster or SVG assets), verify them against best practices with all three of these before calling the work done:

1. The `gemini-frontend-design` skill (a.k.a. "demolab"): check layout, color, typography and imagery against the design brief.
2. The `modern-web-guidance` skill: check the HTML/CSS/client-side patterns you used, including accessibility, font loading, image optimization and Core Web Vitals.
3. The Chrome DevTools MCP (`mcp__chrome-devtools__*`): open the running app and check the rendered result, console, network requests (fonts and images served from our own origin, correct formats and sizes) and a Lighthouse audit.

Record what you checked and the findings in the feature's `specs/NNN-*/validation/` evidence. If one of these tools is unavailable in the session, say so instead of skipping it silently.
