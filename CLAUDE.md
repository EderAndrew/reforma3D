# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Reforma3D (by NativCode) is a web app for home-renovation planning by non-experts: turn floor plans into interactive 3D, try finishes/furniture, check dimensions, estimate material costs (never labor). Project docs and the constitution are written in Brazilian Portuguese.

**Current state:** the repo is still the unmodified `create-turbo` starter (`apps/web`, `apps/docs`, `packages/ui`, `packages/eslint-config`, `packages/typescript-config`). The constitution notes that `apps/docs`, `eslint-config` and `typescript-config` diverge from the target structure and are to be addressed in the "Fundação" plan. Don't assume the target architecture below already exists.

## Commands

pnpm workspaces + Turborepo (pnpm 11, Node ≥ 24, TypeScript 7). Run from the repo root:

```sh
pnpm install
pnpm dev                       # all apps (web :3000, docs :3001)
pnpm build | pnpm lint | pnpm check-types
pnpm format                    # prettier on ts/tsx/md
pnpm exec turbo <task> --filter=web   # one workspace
```

- `lint` runs ESLint with `--max-warnings 0`, so any warning fails.
- `check-types` in the Next apps runs `next typegen && tsc --noEmit`.
- No test runner is set up yet. The constitution specifies **Vitest** (unit/domain) and **Playwright** (e2e).
- Turborepo's behavior may differ from your training data. Read `docs/` inside the installed `turbo` package before changing `turbo.json` or turbo commands (see AGENTS.md). Keep the turbo-managed block in AGENTS.md committed.

## Workspace layout

- `packages/ui` exports raw source (`"./*": "./src/*.tsx"`) and has no build step; apps consume it via `@repo/ui/<name>`. Generate a component with `pnpm --filter @repo/ui generate:component`.
- Shared ESLint configs are `@repo/eslint-config/{base,next-js,react-internal}`. Shared tsconfigs are in `@repo/typescript-config` (`base`, `nextjs`, `react-library`).
- `turbo.json`: `build`/`lint`/`check-types` depend on dependencies' tasks (`^`). Build outputs are `.next/**`, and `.env*` files are build inputs.

## Spec-driven workflow (mandatory)

The project constitution at `.specify/memory/constitution.md` overrides specs, plans, tasks and templates. Read it before any non-trivial work. Feature work follows GitHub Spec Kit (skills `speckit-*`):

Constitution → `/speckit-specify` → `/speckit-clarify` (if needed) → `/speckit-plan` → `/speckit-tasks` → `/speckit-analyze` (required before implement) → `/speckit-implement` → validate (quality gates + `/speckit-converge`).

- No relevant feature is implemented without a spec. Significant architecture decisions go in ADRs under `docs/adr/`: DB/backend, AI provider, geometry model, canonical unit, persistence, auth, queues, payments.
- Feature artifacts live in `specs/NNN-short-name/` (`spec.md`, then `plan.md`, `tasks.md`, `checklists/`). The active feature is the one named in `.specify/feature.json`, which currently points to `specs/001-project-foundation` (SPEC-001, which has a spec but no plan yet). The skills drive helper scripts in `.specify/scripts/bash/` and templates in `.specify/templates/`. `docs/adr/` does not exist yet.
- Plans run a "Constitution Check" against Principles I–X before Phase 0 and after Phase 1.
- When the tasks template marks tests as "OPTIONAL", the constitution still requires tests for critical domain rules. Specs must record their security/privacy controls under Requirements/Edge Cases, because the spec template has no dedicated section for them.
- Done means acceptance criteria met, tests passing, and lint + typecheck + build passing. Never claim tests pass without running them. Never add dependencies without justification.
- Use Conventional Commits. Keep changes small, on branches tied to specs.

## Architectural rules from the constitution

- **Simplicity first (KISS/YAGNI):** add packages, services and tech only on demonstrated need. Target structure (direction, not obligation): `apps/web`, `apps/api` (only when server processing is needed), `packages/{domain,geometry,renderer,schemas,ui,config}`, `docs/adr`, `specs`.
- **Framework-free domain:** business rules must not depend on React, Next.js, Three.js/R3F or AI SDKs. A versioned, structured project model is the single source of truth, and 2D, 3D, budget and validations derive from it. Keep persistent project state separate from UI/camera/selection/async state. Camera updates must not re-render the UI. Design history for undo/redo.
- **Deterministic precision:** metric units with a documented canonical internal unit (ADR pending) and explicit conversions. Money must not use floating point (ADR pending). Unknown prices are never zero, and budgets distinguish known, estimated and incomplete values.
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
