# Implementation Plan: SPEC-001 — Project Foundation

**Branch**: `001-project-foundation` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-project-foundation/spec.md`

## Summary

Transformar o starter `create-turbo` numa fundação reproduzível, segura e testável, com uma única
aplicação Next.js (`apps/web`) cuja página inicial é a **página de diagnóstico**. Essa página tem
uma cena R3F procedural renderizada sob demanda, um painel convencional acessível (cor,
visibilidade, restaurar) apoiado numa store Zustand validada por Zod e fallbacks para ausência ou
perda de WebGL. A fundação inclui ainda o pipeline de qualidade (Prettier, ESLint com tipos,
`tsc`, Vitest, Playwright, CI no GitHub Actions) e os controles de segurança proporcionais: CSP com
nonce, cabeçalhos, auditoria de dependências, licenças e segredos.

A pesquisa ([research.md](./research.md)) corrigiu três pontos herdados do template:
**TypeScript 7 → 6.0.3**, porque o `typescript-eslint` não suporta TS 7 e sem ele o FR-090 é
inviável; **Node ≥24 → 26 LTS**, porque o 24 entrou em manutenção; e a **remoção de `apps/docs`
e `packages/ui`**, com a fusão dos dois pacotes de configuração em `packages/config`.

**Design (atualização de 2026-12-11)**: a identidade visual inicial é o **design Reforma3D do Figma**
(spec FR-032, FR-035, FR-036, C-5). Ele entra só como tokens do tema shadcn/ui: primária sálvia
`#52796f`, fundo `#f7f8f6`, fonte **Inter** e logo em SVG. Os componentes continuam vindo da CLI do
shadcn. Os tokens vêm do export do Figma Make, com os trechos literais e o mapeamento em
`docs/design/` (research R-15).

## Technical Context

**Language/Version**: TypeScript 6.0.3 (`strict`, `noUncheckedIndexedAccess`) · Node.js 26.x LTS ·
pnpm 11.29.1

**Primary Dependencies**: Next.js 16.5.1 (App Router) · React 19.3.1 · three 0.187.0 ·
@react-three/fiber 9.8.2 · @react-three/drei 10.7.9 · Zustand 5.1.0 · Zod 4.6.7 · Tailwind CSS
4.3.5 · shadcn/ui (CLI 4.24.1, componentes copiados) + radix-ui 1.8.4 · lucide-react 1.90.0.
Matriz completa: [research R-04](./research.md#r-04--matriz-de-compatibilidade-da-stack-web3d-d-01-ec-03)

**Storage**: N/A. Nada é persistido (FR-042, FR-044).

**Testing**: Vitest 5.1.2 (ambiente `node`, unitário) · Playwright 1.66.0 (Chromium, contra o build
de produção) · @axe-core/playwright 4.14.1 (WCAG 2.2 AA)

**Target Platform**: navegadores desktop: as 2 últimas versões estáveis de Chrome, Edge e Firefox,
e Safari 17+, com **WebGL 2** obrigatório para a cena. Desenvolvimento em macOS, Linux e Windows
com Node 26. CI em `ubuntu-latest`.

**Project Type**: aplicação web (frontend Next.js) em monorepo Turborepo, sem backend nesta spec.

**Performance Goals**: zero quadros renderizados com a cena estática (SC-010). Mudança de cor
percebida como imediata, em um único quadro após o clique (SC-005). Memória gráfica estável após 10
navegações (SC-011). A interface convencional não espera o chunk 3D (FR-082).

**Constraints**: zero requisições a terceiros (SC-012). CSP sem `unsafe-eval` e sem
`unsafe-inline` em produção (SEC-003). Zero erros de hidratação (FR-024). Zero avisos de lint.
Nenhuma rota de API, Route Handler ou Server Action (FR-025). Nenhum diretório vazio para o futuro
(FR-011).

**Scale/Scope**: 1 app, 1 pacote de configuração, 1 página + 404 + erro, ~4 componentes shadcn,
1 store, 1 schema. Equipe de 1 pessoa.

## Constitution Check

_GATE: avaliado antes da Phase 0 e reavaliado após a Phase 1._

| Princípio                            | Verificação                                                                                                                                                                                                                                                                       | Pré-Phase 0 | Pós-Phase 1                                   |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | --------------------------------------------- |
| **I. Simplicidade (NN)**             | Sem pacotes ou diretórios vazios. Remove `apps/docs` e `packages/ui`. Cada dependência é justificada (tabela abaixo). Sem jsdom, sem plugin de ciclo de imports, sem `tw-animate-css`                                                                                             | ✅          | ✅ Desvios em _Complexity Tracking_           |
| **II. Domínio independente**         | Nenhuma regra de domínio nesta spec. A store e o schema de diagnóstico são isolados em `features/diagnostic`, marcados como temporários e não reutilizáveis (FR-042, FR-052). A câmera fica fora da store (FR-043)                                                                | ✅          | ✅ (data-model §4, R-17)                      |
| **III. Precisão**                    | Nenhuma medida de domínio, então nenhuma unidade de domínio é assumida. A ADR da unidade canônica não é exigida aqui: pela Constitution 1.0.1 ela cabe à primeira spec com medidas (C-1). O schema rejeita `NaN`/`Infinity`                                                       | ✅          | ✅                                            |
| **IV. IA**                           | Não há IA nesta spec. Nenhuma chave criada (SEC-022)                                                                                                                                                                                                                              | ✅ N/A      | ✅ N/A                                        |
| **V. Security by Design (NN)**       | CSP com nonce e cabeçalhos com teste automatizado. Audit, licenças e gitleaks na CI. Ações fixadas por SHA. `pull_request` sem segredos. `SECURITY.md` completo. Exceções com data de revisão                                                                                     | ✅          | ✅ (R-09–R-13, contracts/security-headers.md) |
| **VI. Privacidade / LGPD**           | Zero coleta, analytics, cookies e requisições a terceiros (SEC-050, testado por E2E). Não declara conformidade (SEC-062)                                                                                                                                                          | ✅          | ✅                                            |
| **VII. UX / A11y / Estética**        | Controles fora do canvas, WCAG 2.2 AA validado por axe, contrastes calculados, teclado, `prefers-reduced-motion`. Estética Minimalist 3D. Identidade visual própria (design Reforma3D) aplicada como tokens substituíveis. O design não prevalece sobre a acessibilidade (FR-035) | ✅          | ✅ (data-model § Design tokens, contracts/ui) |
| **VIII. Código e contratos tipados** | `strict` em todos os pacotes. `no-explicit-any` como erro (possível só com TS 6, ver R-03). Tipos derivados de Zod. Entradas de controles tratadas como `unknown` e validadas                                                                                                     | ✅          | ✅                                            |
| **IX. Testabilidade**                | Schema e store testados sem navegador. E2E caixa-preta. Evidência visual manual exigida (FR-102). Nenhum teste desabilitado                                                                                                                                                       | ✅          | ✅ (quickstart V2–V6)                         |
| **X. SDD (NN)**                      | Spec → plan → tasks → analyze → implement. ADRs 0001–0003 em `docs/adr/` (R-14). Conventional Commits                                                                                                                                                                             | ✅          | ✅                                            |

**Stack oficial**: todas as tecnologias impostas pela spec foram adotadas. Nenhuma tecnologia
"condicional" (NestJS, PostgreSQL, IndexedDB, GLTF) foi introduzida.
**Backend exclusivamente NestJS**: nenhuma rota de API ou Server Action. O `proxy.ts` só define
cabeçalhos de apresentação (CSP/nonce), que é necessidade legítima do Next.js e não lógica de
negócio.

**Resultado do gate**: **APROVADO** contra a Constitution **1.0.1**. Os desvios de complexidade
estão justificados em _Complexity Tracking_.

### Divergências com a Constitution registradas (Governance → "Conflitos")

- **C-1 — Unidade canônica**: **resolvida** pela emenda Constitution 1.0.1 (Princípio III). A ADR
  é exigida na primeira spec que introduza medidas de domínio, como decidido pelo responsável pelo
  produto em 2026-12-11.
- **C-3 — Estrutura do template**: resolvida em R-05 (remover `apps/docs` e `packages/ui`, fundir
  as configurações em `packages/config`).
- **C-5 — Ferramenta de design**: **resolvida** pela emenda Constitution 1.0.1 (Princípio VII), que
  adota o Figma.
- **TODO "Revisão de código / PRs" com time de 1 pessoa**: adotado o que a spec presume
  (auto-revisão assistida + CI obrigatória). Sugere-se ativar a proteção da branch `main` exigindo
  os 3 jobs da CI.

## Project Structure

### Documentation (this feature)

```text
specs/001-project-foundation/
├── spec.md
├── plan.md              # este arquivo
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1 (guia de validação)
├── contracts/
│   ├── commands.md          # scripts da raiz, turbo, CI
│   ├── ui-diagnostic-page.md# papéis/nomes acessíveis, estados da cena, páginas de erro
│   └── security-headers.md  # cabeçalhos e CSP (prod/dev)
├── validation/          # criado na implementação: saídas de comandos, evidências visuais, links da CI (FR-124)
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
.github/
├── workflows/ci.yml            # jobs quality · e2e · security (R-13)
└── dependabot.yml              # npm + github-actions, semanal
.nvmrc                          # 26
.prettierrc.json · .prettierignore
eslint.config.js                # lint da raiz (scripts/), usa @repo/config/eslint/base
package.json                    # scripts de contracts/commands.md; engines; packageManager
pnpm-workspace.yaml             # packages + engineStrict + saveExact
turbo.json                      # build · lint · lint:root · check-types · test · test:e2e · dev
README.md                       # reescrito (FR-120)
SECURITY.md                     # SEC-060/061/062, exceções EXC-NNN, reporte privado
scripts/check-licenses.mjs      # R-11
docs/
├── architecture.md             # monorepo, fronteiras cliente/servidor, cena, convenções de código (FR-093, FR-122)
├── design-system.md            # tokens, tipografia, espaçamento, estados, foco, original × ajustado (FR-031, FR-035)
├── design/                     # referências do design Reforma3D (FR-036)
│   ├── README.md               # procedência + "capturas = direção visual, não especificação exata"
│   ├── references/Figma make/  # capturas do protótipo (já presentes)
│   └── (tema/tokens exportados do Figma Make, quando disponíveis)
└── adr/
    ├── 0001-organizacao-do-monorepo.md
    ├── 0002-integracao-da-stack-3d.md
    └── 0003-csp-com-nonce.md

packages/config/                # @repo/config (fusão de eslint-config + typescript-config)
├── package.json
├── tsconfig/{base.json,nextjs.json}
└── eslint/{base.js,next.js}

apps/web/
├── package.json · next.config.ts · tsconfig.json · eslint.config.js
├── postcss.config.mjs · components.json (shadcn) · .env.example
├── vitest.config.ts · playwright.config.ts
├── proxy.ts                    # nonce + CSP por requisição
├── app/
│   ├── layout.tsx              # lang pt-BR, metadata, Inter (next/font/local), força renderização dinâmica
│   ├── page.tsx                # Server Component: cabeçalho com logo + página de diagnóstico
│   ├── not-found.tsx · error.tsx · global-error.tsx
│   ├── globals.css             # Tailwind v4 + tokens do design Reforma3D (data-model § Design tokens)
│   ├── fonts/InterVariable.woff2  # Inter OFL-1.1, versionada (sem rede no build)
│   └── icon.svg                # favicon a partir do logo (substitui favicon.ico)
├── components/ui/              # shadcn (CLI): button, radio-group, switch, label
├── components/brand/reforma3d-logo.tsx  # SVG do logo exportado, estático e revisado (SEC-011)
├── lib/utils.ts                # cn()
├── features/diagnostic/        # TEMPORÁRIO — não é domínio (FR-042)
│   ├── diagnostic-config.ts    # schemas Zod + DIAGNOSTIC_CONFIG + normalizeHexColor
│   ├── diagnostic-config.test.ts
│   ├── diagnostic-store.ts     # createDiagnosticStore (zustand/vanilla)
│   ├── diagnostic-store.test.ts
│   ├── diagnostic-store-provider.tsx  # "use client": store por instância + hook com seletor
│   ├── diagnostic-panel.tsx    # "use client": radiogroup, switch, botão, status
│   └── scene/
│       ├── scene-slot.tsx      # "use client": detecção WebGL2 → dynamic(ssr:false) → boundary/fallback
│       ├── webgl-support.ts    # canUseWebGL2()
│       ├── scene-error-boundary.tsx
│       ├── scene-fallback.tsx
│       └── diagnostic-scene.tsx# Canvas frameloop="demand", luzes, chão, RoundedBox, OrbitControls, perda de contexto
└── e2e/
    ├── diagnostic-page.spec.ts # carga, controles, cor, restaurar, teclado, axe, console, rede
    ├── scene.spec.ts           # render sob demanda, navegações/contextos, perda de contexto
    ├── scene-fallback.spec.ts  # sem WebGL simulado
    ├── errors.spec.ts          # 404 e erro
    └── security-headers.spec.ts# contrato de cabeçalhos + violações de CSP
```

**Removidos**: `apps/docs/`, `packages/ui/`, `packages/eslint-config/`, `packages/typescript-config/`,
`apps/web/app/page.module.css`, `apps/web/public/*` de demonstração, `apps/web/README.md`,
as fontes Geist de `apps/web/app/fonts/`, `apps/web/app/favicon.ico`, `.npmrc` e as dependências `@babel/*` e
`eslint-plugin-only-warn`. O app gerado pelo Figma Make **não** entra no repositório (FR-036).

**Structure Decision**: monorepo com uma app (`apps/web`) e um pacote de configuração
(`packages/config`). Nenhum `packages/{domain,geometry,renderer,schemas,ui}` é criado. A extração
acontece na spec que trouxer a primeira necessidade concreta (FR-015). O código de diagnóstico fica
inteiro em `features/diagnostic/`, para que a futura remoção seja uma única exclusão de diretório.
Fluxo de imports unidirecional: `app → features → components/ui → lib`.

### Fronteiras cliente/servidor (FR-023)

| Arquivo                                                 | Execução                       | Motivo                                                              |
| ------------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------- |
| `layout.tsx`, `page.tsx`, `not-found.tsx`               | Servidor                       | Sem APIs de navegador                                               |
| `error.tsx`, `global-error.tsx`                         | Cliente                        | Exigência do Next (boundary)                                        |
| `diagnostic-store-provider.tsx`, `diagnostic-panel.tsx` | Cliente                        | Estado interativo e eventos                                         |
| `scene-slot.tsx` e `scene/*`                            | Cliente; cena com `ssr: false` | WebGL só existe no navegador. Evita mismatch de hidratação (FR-024) |
| `proxy.ts`                                              | Servidor (proxy)               | Apenas cabeçalhos                                                   |

## Justificativa de dependências diretas (FR-004, SEC-031, SEC-033)

Todas as versões são exatas. "Mantida" significa release nos últimos 6 meses (verificado no npm em
2026-12-11). As licenças ficam registradas em `SECURITY.md` pelo `licenses:check`.

| Pacote                                                           | Onde                            | Responsabilidade concreta nesta spec                                           |
| ---------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------ |
| next, react, react-dom                                           | web                             | Framework imposto (App Router)                                                 |
| three, @react-three/fiber, @react-three/drei                     | web                             | Cena de diagnóstico. Drei fornece `OrbitControls` e `RoundedBox` (procedural)  |
| zustand                                                          | web                             | Store de diagnóstico (FR-040)                                                  |
| zod                                                              | web                             | Schemas de diagnóstico (FR-050)                                                |
| tailwindcss, @tailwindcss/postcss                                | web (dev)                       | Estilos e tokens (FR-030)                                                      |
| radix-ui                                                         | web                             | Primitivas acessíveis dos componentes shadcn (RadioGroup, Switch, Label, Slot) |
| class-variance-authority, clsx, tailwind-merge                   | web                             | Variantes e `cn()` exigidos pelos componentes shadcn                           |
| lucide-react                                                     | web                             | Ícones (botão restaurar, alertas)                                              |
| @types/three, @types/react, @types/react-dom, @types/node (26.x) | web (dev)                       | Tipagem                                                                        |
| typescript 6.0.3                                                 | raiz, web, config (dev)         | Typecheck (R-03)                                                               |
| eslint, typescript-eslint, @eslint/js, eslint-config-prettier    | config (+ eslint na raiz e web) | Lint (R-06)                                                                    |
| @next/eslint-plugin-next, eslint-plugin-react-hooks              | config                          | Regras de Next e Hooks                                                         |
| eslint-plugin-turbo                                              | config                          | Variáveis de ambiente declaradas no turbo (FR-014)                             |
| @eslint-community/eslint-plugin-eslint-comments                  | config                          | Supressões com justificativa obrigatória (FR-092)                              |
| globals                                                          | config                          | Globals de browser/node no flat config                                         |
| prettier                                                         | raiz                            | Formatação (FR-091)                                                            |
| turbo                                                            | raiz                            | Orquestração de tarefas                                                        |
| vitest, vite                                                     | web (dev)                       | Testes unitários. `vite` é peer obrigatório do Vitest 5                        |
| @playwright/test                                                 | web (dev)                       | Testes E2E                                                                     |
| @axe-core/playwright                                             | web (dev)                       | Verificação automática de WCAG (SC-009)                                        |

**Usados sem instalar**: `shadcn@4.24.1` via `pnpm dlx` (geração única dos componentes, versão
fixa) e a imagem do gitleaks fixada por digest (CI).

## Riscos e mitigações

| Risco                                                 | Mitigação                                                                                                                                                                                                   |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Radix emite `style` inline no SSR, bloqueado pela CSP | O teste de violações de CSP detecta. A correção mínima é a EXC-002 (`style-src-attr` apenas) (R-09)                                                                                                         |
| WebGL via SwiftShader instável na CI                  | Asserções caixa-preta, sem screenshot. Evidência visual manual (FR-102)                                                                                                                                     |
| Nonce força renderização dinâmica                     | Aceito e registrado na ADR-0003. Sem deploy nesta spec                                                                                                                                                      |
| R3F limita React a `<19.4`                            | Registrado em R-04. Atualizar o React exige antes atualizar o R3F                                                                                                                                           |
| TS 7 adiado                                           | README → "Limitações conhecidas". Reavaliar quando o `typescript-eslint` suportar                                                                                                                           |
| pnpm 12 não adotado                                   | Reavaliar numa spec de manutenção (R-02)                                                                                                                                                                    |
| Máquina local em Node 22                              | `engineStrict` falha com mensagem clara. O README orienta `nvm use`                                                                                                                                         |
| Valores do design reprovam em contraste               | Menor ajuste AA, com original × ajustado documentado (FR-035). Aplicado: `--warning` ajustado, `--input` derivado e `--primary-text` = `--primary-hover` do Figma. Regras de uso em `docs/design/README.md` |
| SVG do logo com conteúdo ativo                        | Componente estático revisado: sem `<script>`, handlers, `xlink:href` externo nem `<foreignObject>` (SEC-011)                                                                                                |

## Complexity Tracking

| Desvio                                            | Por que é necessário                                                                                                        | Alternativa mais simples rejeitada porque                          |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `packages/config` com um único app consumidor     | Lint e formatação de **todo** o monorepo, incluindo `scripts/` da raiz (FR-091). Base estrita para pacotes futuros (FR-015) | Configuração inline: duplica regras entre raiz e app               |
| CSP com nonce → todas as páginas dinâmicas        | SEC-003 proíbe `unsafe-inline` em produção. Nonce é o mecanismo estável oficial do Next                                     | CSP estática: exige `unsafe-inline`. Hash/SRI: experimental        |
| Script próprio `check-licenses.mjs`               | SEC-031 na CI sem dependência adicional                                                                                     | Pacote de terceiros: mais uma dependência com pior suporte ao pnpm |
| `@eslint-community/eslint-plugin-eslint-comments` | FR-092 exige detectar supressões sem justificativa, e o ESLint core não o faz                                               | Revisão manual: não é automática                                   |
