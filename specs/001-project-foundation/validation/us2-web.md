# Validação — US2: Validar a aplicação web (T027–T034)

Data: 2026-12-11 · macOS (Darwin 27.2, arm64) · Node 26.15.0 · pnpm 11.29.1 · Next 16.5.1 ·
Playwright 1.66.0 (Chrome Headless Shell 160.0.8195.19)

## Testes E2E (T027, T028, T034)

`pnpm --filter web test:e2e` (build de produção + `next start`):

| Etapa                                     | Resultado                                                                                             |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Vermelho (antes de T029–T033)             | 2 falhas esperadas: favicon `/icon.svg` ausente e 404 sem heading `Página não encontrada`. Axe passou |
| Verde (depois de T029–T033)               | **3 passed** (`errors.spec.ts` 1, `diagnostic-page.spec.ts` "estrutura" 2)                            |
| Fixture (console, pageerror, rede, CSP)   | Zero ocorrências em `/`                                                                               |
| Axe `wcag2a/2aa/21aa/22aa` (sem `canvas`) | Zero violações (SC-009)                                                                               |

**Exceção registrada em `errors.spec.ts`**: o Chrome registra a resposta 404 do próprio documento como
`console.error` ("Failed to load resource: … 404"). É o resultado que o teste exige, então essa
mensagem exata é removida só nesse teste, depois de o teste confirmar que ela foi registrada. Qualquer
outro `console.error` continua reprovando.

Gates: `pnpm format:check`, `pnpm lint`, `pnpm check-types` e `pnpm build` com saída 0.

## Erro controlado (quickstart V3 passo 6, US-002 cenário 5, FR-022, SEC-012)

`diagnostic-panel.tsx` só será criado na US3, então o erro foi inserido num componente client
temporário (`throw new Error("teste")`) renderizado em `page.tsx`, com `pnpm dev`. Resultado
(`us2-error-boundary.png`):

- Heading `Algo deu errado`, texto em pt-BR e botão `Tentar novamente`.
- O texto do `<main>` não contém "teste", stack, `digest` nem caminho de arquivo (verificado por script).
- O selo "2 Issues" na captura é a ferramenta de desenvolvimento do Next, presente só em `pnpm dev`.
- O componente temporário foi removido e `page.tsx` restaurado (`git status` confirma).

## Desvios em relação a tasks.md

| Item | Desvio                                                                                                                                                                                                                                                        |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T029 | A CLI `shadcn@4.24.1` resolveu o alias `utils` para um **pacote npm chamado `cn`** (0.5.2, com binário) e o adicionou às dependências. O pacote foi removido (`pnpm remove cn`, lockfile restaurado) e os imports apontam para `@/lib/utils`                  |
| T029 | Código gerado ajustado: removidas as variantes `dark:` (só tema claro); removido o anel `ring-ring/50` (contraste < 3:1, FR-033) em favor do contorno global de 2 px; `transition-all` → `transition-colors`; `destructive` usa `text-destructive-foreground` |
| T032 | `error.tsx` e `global-error.tsx` usam **`retry()`** em vez de `reset()`: a documentação do Next 16.5 instalado recomenda `retry` (estável desde 16.3), que busca de novo e re-renderiza                                                                       |
| T033 | As regiões usam `aria-labelledby` com `<h2>` (o da cena é `sr-only`), que dá o mesmo nome acessível do contrato com um rótulo real                                                                                                                            |

SEC-011: os SVGs (`app/icon.svg`, `components/brand/reforma3d-logo.tsx`) não têm `<script>`,
atributos `on*`, `<foreignObject>` nem `href` (verificado com `grep`).

## Verificação de design (CLAUDE.md § Design and front-end verification)

### 1. `gemini-frontend-design`

| Achado                                                             | Ação                                                                                                     |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Eyebrow com 12 px acima da dobra (mínimo 13 px)                    | **Corrigido**: `text-[0.8125rem]`                                                                        |
| `transition-all` no `button` e no `switch` gerados                 | **Corrigido**: `transition-colors`                                                                       |
| Travessão nos títulos das páginas de erro escritos por nós         | **Corrigido**: `·`. O título da página principal é fixado pelo contrato e não mudou                      |
| Eyebrow em caixa alta acima do `<h1>` (a skill desaconselha)       | **Mantido**: exigido por T033 e pelo `.eyebrow` do brief (`docs/design/figma-tokens.css`)                |
| Formato de ferramenta: abre direto no conteúdo, sem hero           | Conforme                                                                                                 |
| Uma família (Inter), corpo em 3 tamanhos (13/14/16 px)             | Conforme (`<h1>` e wordmark isentos)                                                                     |
| Mobile: texto da cena dizia "no painel ao lado" com painel embaixo | **Corrigido**: "no painel Controles de diagnóstico". `us2-mobile.png` foi capturada antes desta correção |

### 2. `modern-web-guidance`

Guias consultados: `accessibility`, `typography`, `visually-stable-font-fallbacks`, `icons`,
`respect-os-text-scale`.

- Landmarks: o guia desaconselha nomear `<section>` (cria `region`). As duas regiões são exigidas pelo
  contrato (`Cena 3D`, `Controles de diagnóstico`) e foram mantidas.
- Nome acessível: `aria-labelledby` com rótulo visível ou `sr-only`, como o guia prefere a `aria-label`.
- Ícones decorativos com `aria-hidden`. O logo é uma única `img` com nome `Reforma3D`.
- Tipografia em `rem`, `text-wrap: balance` no `<h1>` e `pretty` nos parágrafos.
- Fallback de fonte estável: `next/font` gera `inter Fallback` (Arial com `size-adjust: 107.89%`,
  `ascent-override`, `descent-override`), confirmado no DevTools. CLS medido = 0.

### 3. Chrome DevTools MCP (build de produção, `next start`)

| Verificação                  | Resultado                                                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Console em `/`               | Nenhuma mensagem                                                                                                          |
| Rede em `/`                  | 14 requisições, todas a `localhost:3000`. Fonte: `/_next/static/media/InterVariable-….woff2` (woff2). Favicon `/icon.svg` |
| Lighthouse desktop           | Accessibility 100 · Best Practices 100 · SEO 100 · Agentic Browsing 100 (44/44 auditorias)                                |
| Lighthouse mobile            | Accessibility 100 · Best Practices 100 · SEO 100 · Agentic Browsing 100 (44/44 auditorias)                                |
| CWV (PerformanceObserver)    | LCP 76 ms (parágrafo de introdução) · CLS 0                                                                               |
| Overflow horizontal em 390px | Nenhum (viewport emulado 390×844, DPR 2)                                                                                  |
| 404 por teclado              | `Tab` leva ao link `Voltar ao início` com contorno de 2 px visível (`us2-not-found-focus.png`)                            |

O Lighthouse exclui a categoria Performance nesta ferramenta; por isso LCP e CLS foram medidos
diretamente.

Capturas: `us2-desktop.png` (1440×900), `us2-mobile.png` (390×844, página inteira),
`us2-not-found-focus.png`, `us2-error-boundary.png`.
