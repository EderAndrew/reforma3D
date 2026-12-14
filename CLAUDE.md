# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Reforma3D (by NativCode) is a web app for home-renovation planning by non-experts: turn floor plans into interactive 3D, try finishes/furniture, check dimensions, estimate material costs (never labor). Project docs and the constitution are written in Brazilian Portuguese.

**Current state:** the technical foundation (SPEC-001) is implemented. `apps/web` serves a temporary diagnostic page that proves the stack works together. There is no API, persistence, editing or AI yet. SPEC-002 (Geometry Core, `packages/geometry`) is complete and was formally approved on 2026-12-13 (see `specs/002-geometry-core/tasks.md`, and `validation/traceability.md` for requirement → test): its math foundation, wall model, rooms, virtual boundaries, partitions, openings, surfaces, dimensions and project serialization exist (units, primitives, relations, faces, junctions, rooms, opening validation, gross/opening/net wall areas, total usable area, declared vs. calculated dimensions, confirmation of derived measures, `analyzeProject` in `/analysis`, `validateProject` in `/validation`, `validateDraft` for unfinished work, JSON writing and reading of projects and drafts in `/serialization`; a draft only becomes a project through `validateProject`, a reference house in `/fixtures/reference-house` and invalid projects in `/fixtures/invalid`). SPEC-003 is complete and was formally approved on 2026-12-13, with SC-026 still pending (see `specs/003-procedural-3d-rendering/validation/`, with `traceability.md` for requirement → test): `packages/renderer` has `openProject`, the scene transform, `buildHouseScene`, `frameOverview`, `frameTop`, `viewpointOf` and `hiddenWalls`, and `/visualizacao` shows the reference house with its final look, room names and areas, in three view modes (3D, top and interior), with the camera moved by pointer and by buttons, with switches for hiding the front walls (3D only) and for shadows, with notices about unconfirmed or mismatched measurements, and with a clear message for each project that can't be shown. The "Verificação" region, which opens other test houses, is temporary. Don't assume the target architecture below already exists.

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
- CI (`.github/workflows/ci.yml`) runs `quality`, `e2e` and `security`. All three are required to merge into `main`. Pin actions by commit SHA.
- Don't upgrade TypeScript to 7 (`typescript-eslint` limit) or React to 19.4+ (React Three Fiber 9 limit). See ADR-0001 and ADR-0002.
- Turborepo's and Next.js's behavior may differ from your training data. Read the `docs/` inside the installed `turbo` package and `next/dist/docs/` before changing their configuration (see `AGENTS.md` and `apps/web/AGENTS.md`). Keep their managed blocks committed.

## Workspace layout

- `apps/web`: `app/` (routes), `features/<name>/`, `components/` (`ui/` is shadcn/ui), `lib/`, `e2e/`, `proxy.ts` (nonce CSP). Imports go one way: `app → features → components → lib`. `@/` maps to `apps/web`.
- `packages/config` (`@repo/config`): shared `tsconfig/{base,nextjs}.json` and `eslint/{base,next}`. No build step.
- `packages/renderer` (`@repo/renderer`): pure functions from project to scene data, no React, browser or Node (ADR-0007). Its README example is a real test (`tests/readme-example.test.ts`), and `tests/public-contract.test.ts` pins the exported symbols.
- `features/diagnostic/` is temporary and is not a domain contract. Reuse its patterns, not its schema or store.
- `turbo.json`: `build`/`lint`/`check-types` depend on dependencies' tasks (`^`), and `test:e2e` depends on `build`. Env vars that affect the build must be declared there.
- The CSP blocks `eval` and unknown inline scripts. Client modules that use Zod need `z.config({ jitless: true })`, currently set in `diagnostic-config.ts`.

## Spec-driven workflow (mandatory)

The project constitution at `.specify/memory/constitution.md` overrides specs, plans, tasks and templates. Read it before any non-trivial work. Feature work follows GitHub Spec Kit (skills `speckit-*`):

Constitution → `/speckit-specify` → `/speckit-clarify` (if needed) → `/speckit-plan` → `/speckit-tasks` → `/speckit-analyze` (required before implement) → `/speckit-implement` → validate (quality gates + `/speckit-converge`).

- No relevant feature is implemented without a spec. Significant architecture decisions go in ADRs under `docs/adr/`: DB/backend, AI provider, geometry model, canonical unit, persistence, auth, queues, payments.
- Feature artifacts live in `specs/NNN-short-name/` (`spec.md`, then `plan.md`, `tasks.md`, `checklists/`). The active feature is the one named in `.specify/feature.json`, which currently points to `specs/004-interactive-residential-editor` (SPEC-004: plan approved on 2026-12-13, 106 tasks; stage 004.0, the geometry extension, is implemented and waits for PR 0 approval. `packages/editor` does not exist yet. The UI says "revisada" for the domain's `confirmed`). That file is git-ignored, so check it in a fresh clone. The skills drive helper scripts in `.specify/scripts/bash/` and templates in `.specify/templates/`. ADRs so far: 0001 (monorepo), 0002 (3D stack), 0003 (nonce CSP), 0004 (coordinates, millimeters, tolerances), 0005 (walls, junctions, rooms), 0006 (schema, drafts, dimensions), 0007 (renderer split from drawing), 0008 (wall bodies and openings), 0009 (edits and history), 0010 (appearance and house file), 0011 (local saving).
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
