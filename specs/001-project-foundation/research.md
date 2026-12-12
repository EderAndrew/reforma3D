# Research — SPEC-001 Project Foundation

**Data**: 2026-12-11 · **Plano**: [plan.md](./plan.md) · **Spec**: [spec.md](./spec.md)

Cada decisão segue o formato _Decisão / Justificativa / Alternativas consideradas_. Versões foram
consultadas no registro npm, no calendário oficial de releases do Node.js
(`nodejs/Release/schedule.json`), na documentação do pnpm e na documentação empacotada do Next.js
instalado (`node_modules/next/dist/docs`) na data acima.

---

## R-01 — Runtime Node.js (D-01, FR-001)

**Decisão**: Node.js **26.x** (Active LTS desde 2026-10-28; manutenção a partir de 2027-10-20; fim
em 2029-04-30). `engines.node: ">=26 <27"` na raiz e `.nvmrc` com `26`.

**Justificativa**: o template declarava `>=24`, mas o Node 24 entrou em _Maintenance LTS_ em
2026-10-20. Uma fundação nova deveria começar na linha Active LTS. Todas as ferramentas escolhidas
aceitam Node 26 (Next `>=20.9.0`, Vitest `^22.12 || ^24 || >=26`, Playwright `>=20`). Uma única
linha suportada evita prometer compatibilidade não testada na CI (NFR-002).

**Alternativas consideradas**:

- _Node 24 (manter)_: ainda é suportado até 2028-04, mas está em manutenção. Foi rejeitado por
  oferecer uma janela menor e nenhum ganho.
- _Faixa `^24 || ^26`_: exigiria uma matriz de CI para cumprir NFR-002. Foi rejeitada por
  aumentar a complexidade sem ganho (Princípio I).

**Observação**: a máquina de desenvolvimento atual roda Node v22.23.2, uma linha que o `engines`
atual (`>=24`) não bloqueia na prática. A troca para Node 26 é pré-requisito da implementação.

## R-02 — Gerenciador de pacotes e bloqueio de versões (D-01, D-02, FR-001, FR-002, EC-01, EC-02)

**Decisão**:

- pnpm **11.29.1** (linha 11, ainda com patches), fixado em `packageManager: "pnpm@11.29.1"`.
- `pnpm-workspace.yaml` com `engineStrict: true`. A instalação **falha** quando o Node não
  satisfaz `engines.node`, com mensagem indicando a faixa esperada (EC-01).
- `pmOnFail` permanece no padrão `download`: o pnpm baixa e executa a versão declarada em
  `packageManager`. Isso cumpre o EC-02 ("orientação explícita para usar a versão fixada")
  sem exigir instalação manual da versão exata.
- CI: `pnpm install --frozen-lockfile`, que falha se o lockfile divergir dos manifestos (FR-002,
  SEC-032).
- `.npmrc` (vazio) é removido. No pnpm 11, o `.npmrc` só lê autenticação e registry, e todas as
  configurações vão para `pnpm-workspace.yaml`.

**Justificativa**: este mecanismo é nativo do pnpm e não adiciona dependência nem script de
pré-instalação.

**Alternativas consideradas**:

- _pnpm 12.29.0 (latest)_: a linha 12 é a atual. A migração foi adiada porque traz possíveis
  mudanças de lockfile e de configuração, e a compatibilidade com o Turborepo instalado não foi
  verificada. A reavaliação fica para uma spec futura (risco registrado).
- _`devEngines.runtime` com download automático do Node_: foi rejeitado por ser implícito demais.
  O desenvolvedor passaria a rodar um Node diferente do próprio sem perceber.
- _Script `preinstall` próprio_: duplicaria um recurso nativo.

## R-03 — TypeScript (D-01, C-4, FR-090, FR-092)

**Decisão**: TypeScript **6.0.3** (estável, a última linha baseada em JavaScript), em vez da 7.0.2
fixada no template.

**Justificativa**: o `typescript-eslint` 8.75.0 (latest) declara o peer `typescript: ">=4.8.4
<6.1.0"`, ou seja, não suporta TS 7. Por isso o template substituiu o parser TypeScript pelo
`@babel/eslint-parser`, o que impede regras TypeScript-aware como `no-explicit-any`, `no-unused-vars`
com tipos e lint com informação de tipos. Isso torna FR-090 (detectar `any`) e FR-092 inviáveis.
Manter TS 7 exigiria silenciar um conflito de peer, o que o EC-03 proíbe. O TS 6.0 é compatível
com Next.js 16 e mantém o mesmo modo `strict`.

**Alternativas consideradas**:

- _TS 7 + parser Babel (estado atual)_: não cumpre FR-090 nem FR-092. Rejeitada.
- _TS 7 para `tsc` + TS 6 para o ESLint (duas versões)_: duas fontes de verdade de tipagem, com
  risco de divergência. Rejeitada (Princípio I).

**Reavaliação**: migrar para o TS 7 quando o `typescript-eslint` publicar suporte (registrar em
"Limitações conhecidas" no README).

## R-04 — Matriz de compatibilidade da stack web/3D (D-01, EC-03)

| Pacote                             | Versão  | Restrição relevante verificada                                |
| ---------------------------------- | ------- | ------------------------------------------------------------- |
| next                               | 16.5.1  | peer `react ^19.0.0`; `engines.node >=20.9.0`                 |
| react / react-dom                  | 19.3.1  | **teto imposto pelo R3F: `>=19 <19.4`**                       |
| three / @types/three               | 0.187.0 | R3F `>=0.156`; Drei `>=0.159`; requer **WebGL 2**             |
| @react-three/fiber                 | 9.8.2   | linha 9 estável (v10 ainda alpha/beta, rejeitada)             |
| @react-three/drei                  | 10.7.9  | peer `@react-three/fiber ^9.0.0`, `react ^19`                 |
| zustand                            | 5.1.0   | peer `react >=18`                                             |
| zod                                | 4.6.7   | sem peers                                                     |
| tailwindcss / @tailwindcss/postcss | 4.3.5   | —                                                             |
| radix-ui                           | 1.8.4   | peer `react ^19` (primitivas do shadcn/ui)                    |
| lucide-react                       | 1.90.0  | peer `react ^19`                                              |
| shadcn (CLI, não instalada)        | 4.24.1  | usada via `pnpm dlx` com versão fixa                          |
| typescript                         | 6.0.3   | ver R-03                                                      |
| eslint                             | 10.17.0 | typescript-eslint `^10` ✔; react-hooks 7.1.1 `^10` ✔          |
| typescript-eslint                  | 8.75.0  | `typescript <6.1.0`                                           |
| prettier                           | 3.10.2  | —                                                             |
| vitest                             | 5.1.2   | **peer obrigatório `vite ^6.4 \|\| ^7 \|\| ^8`** → vite 8.4.2 |
| @playwright/test                   | 1.66.0  | Next declara peer opcional `^1.51.1` ✔                        |
| @axe-core/playwright               | 4.14.1  | peer `playwright-core >=1`                                    |
| turbo                              | 2.11.14 | já instalado                                                  |

**Regra**: as versões são exatas, sem `^` ou `~`, nos manifestos (configurado com `saveExact`).
Conflitos de peer na instalação NÃO são silenciados: nada de `strictPeerDependencies: false`,
nem de `overrides` para mascarar conflitos (EC-03).

**Alternativas consideradas**: manter o React 19.2.8 do template. Ele também é compatível, mas a
19.3.1 é a estável mais recente dentro do teto do R3F. Fica registrado que **atualizar o React para
19.4 exige antes uma versão do R3F que a suporte**.

## R-05 — Organização do monorepo e destino dos artefatos do template (D-03, C-3, FR-010–FR-012)

**Decisão**:

- `apps/docs`: **removida**. Não tem responsabilidade nesta spec.
- `packages/ui`: **removido**. Os componentes shadcn/ui ficam em `apps/web/components/ui`. Com uma
  única aplicação consumidora, um pacote de UI compartilhado é abstração prematura (Princípio I). A
  extração para `packages/ui` fica prevista quando houver um segundo consumidor (FR-015).
- `packages/eslint-config` + `packages/typescript-config`: **fundidos em `packages/config`**
  (`@repo/config`), que exporta `tsconfig/base.json`, `tsconfig/nextjs.json`, `eslint/base.js` e
  `eslint/next.js`.
- Também removidos: `turbo gen` (`generate:component`), `page.module.css`, os assets de demonstração
  em `apps/web/public` e o `README` de `apps/web`.

**Justificativa** de manter um pacote de configuração: FR-091 exige lint e formatação aplicados a
**todo o monorepo**, e a raiz também tem código (o script de licenças, ver R-11). Com o pacote, a
raiz e `apps/web` compartilham as mesmas regras sem duplicação, e os futuros
`packages/{domain,geometry,…}` herdam o mesmo `strict` sem reorganização (FR-015). Um único pacote,
em vez de dois, segue a estrutura conceitual da Constitution (`packages/config`).

**Alternativas consideradas**:

- _Manter os dois pacotes de configuração_: são dois pacotes para uma só responsabilidade.
  Rejeitada.
- _Configuração inline em `apps/web` e na raiz_: duplicaria regras entre os dois lugares.
  Rejeitada.
- _Manter `packages/ui`_: viola FR-011 (sem responsabilidade concreta além de uma app). Rejeitada.

## R-06 — Lint e formatação (FR-091, FR-092, FR-094)

**Decisão**:

- ESLint flat config com `@eslint/js` recommended, `typescript-eslint` em
  `strictTypeChecked` + `stylisticTypeChecked` (lint com tipos), `@next/eslint-plugin-next`
  (recommended + core-web-vitals), `eslint-plugin-react-hooks` e `eslint-config-prettier`, que vem
  por último para desativar regras de estilo e evitar conflito com o Prettier.
- Regras explícitas: `@typescript-eslint/no-explicit-any: error`, `no-unused-vars` (TS) como erro,
  `no-unreachable` e `linterOptions.reportUnusedDisableDirectives: "error"`.
- Supressões sem justificativa: `@eslint-community/eslint-plugin-eslint-comments` com
  `require-description` e `no-unlimited-disable`. Isso obriga toda diretiva `eslint-disable` a
  trazer um motivo (FR-092).
- `eslint-plugin-turbo`: mantido. A regra `no-undeclared-env-vars` sobe de `warn` para `error` e
  garante que as variáveis de ambiente que influenciam o build estejam em `turbo.json` (FR-014).
- **Removidos**: `@babel/*` (o parser deixa de ser necessário, ver R-03) e `eslint-plugin-only-warn`,
  que rebaixava erros a avisos. Mesmo com `--max-warnings 0`, isso mascarava a severidade real e
  contraria o FR-094.
- Prettier 3.10.2 com `.prettierignore`. Os scripts são `format` (`prettier --write .`) e
  `format:check` (`prettier --check .`, sem alterar arquivos).
- Dependências circulares: são evitadas por convenção documentada (fluxo de imports unidirecional,
  ver `docs/architecture.md`). Nenhum plugin de detecção é adicionado: com dois módulos de feature,
  o custo (`eslint-plugin-import-x` e resolver) supera o benefício. A detecção automática fica
  prevista para quando existirem `packages/domain` e `packages/geometry`.

**Alternativas consideradas**: o Biome substituiria ESLint e Prettier, mas a Constitution impõe
ESLint e Prettier. Rejeitado.

## R-07 — Testes unitários (FR-100, FR-103)

**Decisão**: Vitest 5.1.2 + `vite` 8.4.2 (peer obrigatório), em `apps/web`, no ambiente **`node`**.
Os testes ficam junto do código (`*.test.ts`) e cobrem o schema Zod e a store Zustand **vanilla**
(`zustand/vanilla`, sem React). Não há jsdom nem testes de componente. Os comportamentos de
componente são cobertos pelos testes E2E.

**Justificativa**: o FR-100 pede execução sem navegador e sem GPU. Testar a store vanilla isola as
regras do React. Evitar o jsdom e o `@vitejs/plugin-react` elimina duas dependências sem
responsabilidade.

**Alternativas consideradas**: adicionar o Testing Library + jsdom para componentes. Isso
duplicaria o que o Playwright já verifica em navegador real. Rejeitada nesta spec.

## R-08 — Testes E2E e validação gráfica em CI headless (D-06, FR-101, FR-102, EC-15)

**Decisão**:

- Playwright 1.66.0, projeto único **Chromium**, executado contra o **build de produção**
  (`next build && next start`) via `webServer`. Assim os cabeçalhos de produção e a CSP são
  testados de verdade (SEC-004, SC-013).
- O WebGL em headless roda via SwiftShader (`--use-angle=swiftshader --enable-unsafe-swiftshader`).
  Isso permite exercitar a cena, mas **não** é tratado como prova de renderização visual (FR-102).
- Verificações caixa-preta, sem acesso a internals de bibliotecas (FR-103):
  - **Sem WebGL** (US-005): `page.addInitScript` faz `getContext('webgl2')` retornar `null`. O teste
    verifica o fallback e os controles convencionais.
  - **Perda de contexto** (EC-06): a extensão `WEBGL_lose_context` é usada para
    `loseContext()`/`restoreContext()`. O teste verifica a mensagem e a recuperação.
  - **Renderização sob demanda** (SC-010): um init script conta chamadas de
    `drawElements`/`drawArrays` em `WebGL2RenderingContext.prototype`. Com 5 s de cena estática, o
    contador não muda.
  - **Liberação de recursos** (SC-011): um init script registra contextos criados e eventos
    `webglcontextlost`. Após 10 idas e voltas (`/` → página não encontrada → link "voltar ao
    início"), os contextos vivos são ≤ 1.
  - **Sem requisições a terceiros** (SC-012): todas as requisições observadas têm a mesma origem.
  - **Violações de CSP** (SC-013): o listener de `securitypolicyviolation` registra zero eventos.
  - **Acessibilidade** (SC-009): `@axe-core/playwright` com as tags `wcag2a`, `wcag2aa`, `wcag21aa`
    e `wcag22aa`, aplicadas às superfícies convencionais. O canvas é excluído e as limitações são
    documentadas (NFR-004).
  - **Console** (SC-008): zero `console.error` e zero `pageerror`, incluindo erros de hidratação.
- A evidência visual real (FR-102) é registrada manualmente em `validation/` com captura e
  gravação no Chrome e no Firefox com aceleração de hardware.

**Navegadores suportados (FR-073, NFR-003)**: desktop, nas 2 últimas versões estáveis de Chrome,
Edge e Firefox, e no Safari 17+ (macOS). É requisito ter **WebGL 2** (o three r163+ não suporta
WebGL 1). Os demais ambientes recebem a alternativa visual. A CI automatiza apenas o Chromium; os
outros são validados manualmente na entrega. A documentação não promete compatibilidade universal.

**Alternativas consideradas**:

- _Matriz Chromium + Firefox + WebKit na CI_: o WebGL no Firefox e no WebKit headless em runners
  sem GPU é instável. Foi rejeitada para preservar a reprodutibilidade (FR-103).
- _Testes de screenshot (visual regression)_: frágeis com a renderização por software. Rejeitados.

## R-09 — CSP e cabeçalhos de segurança (D-04, SEC-001–SEC-004)

**Decisão**: **CSP com nonce por requisição** gerada em `apps/web/proxy.ts` (o substituto do
middleware no Next 16), conforme o guia oficial empacotado (`01-app/02-guides/content-security-policy.md`).
Os demais cabeçalhos estáticos ficam em `next.config.ts` → `headers()`. O contrato completo está em
[contracts/security-headers.md](./contracts/security-headers.md).

- Produção: `script-src 'self' 'nonce-…' 'strict-dynamic'`, `style-src 'self' 'nonce-…'`, sem
  `unsafe-eval`, sem `unsafe-inline` e sem curingas.
- Desenvolvimento: `'unsafe-eval'` em `script-src` (exigido pelo React em dev, segundo a documentação
  do Next) e `'unsafe-inline'` em `style-src` (injeção de estilos do HMR). Esses relaxamentos estão
  registrados como exceção **EXC-001**, restrita a `NODE_ENV=development`.
- O WebGL não depende de nenhuma diretiva de CSP. A cena não usa workers, blobs, `eval` nem recursos
  remotos. Por isso componentes do Drei que buscam recursos externos são **proibidos**, como
  `Environment` com presets, `Text` com fontes de CDN e loaders de GLTF/HDR (FR-064, SEC-050).
- HSTS só é enviado quando `NODE_ENV=production`. O `next dev` nunca o envia (SEC-002). Navegadores
  ignoram HSTS recebido por HTTP, então o `next start` local é inócuo.
- `upgrade-insecure-requests` **não** é incluído: quebraria o `next start` local em HTTP usado
  pelos testes E2E. Fica registrado para o primeiro ambiente HTTPS (risco futuro em `SECURITY.md`).

**Consequência aceita**: o nonce exige **renderização dinâmica** de todas as páginas (sem SSG, ISR
ou PPR). Para uma página de diagnóstico sem deploy, o custo é nulo. A decisão é registrada em ADR
(ver R-14) porque condiciona o futuro deploy.

**Alternativas consideradas**:

- _CSP estática em `next.config` com `'unsafe-inline'` em script-src_: viola o SEC-003. Rejeitada.
- _CSP por hash (SRI experimental do Next)_: experimental, e a solicitação proíbe versões
  experimentais sem aprovação. Rejeitada.

**Risco**: as primitivas Radix podem emitir o atributo `style` no HTML do SSR, bloqueado por
`style-src` sem `unsafe-inline`. Mitigação: o teste E2E de violações de CSP detecta o problema. Se
ele ocorrer, a correção mínima é `style-src-attr 'unsafe-inline'`, registrada como exceção EXC-002
com justificativa e data de revisão. Não se relaxa `style-src` inteiro.

## R-10 — Varredura de vulnerabilidades de dependências (D-05, SEC-030, SEC-033)

**Decisão**: `pnpm audit --audit-level high` na CI, que reprova em vulnerabilidade crítica ou alta
em dependências diretas e transitivas. Também há um **Dependabot** (`.github/dependabot.yml`) para
os ecossistemas `npm` e `github-actions`, semanal, que monitora manutenção e atualizações sem
dependência adicional. As exceções vão para a tabela de exceções de `SECURITY.md`.

**Alternativas consideradas**:

- _`actions/dependency-review-action`_: depende de GitHub Advanced Security em repositórios
  privados. A visibilidade do repositório não está definida. Rejeitada por ora.
- _Snyk/Socket_: serviço externo com conta. Rejeitado (SEC-050, Princípio I).

## R-11 — Licenças (D-05, SEC-031)

**Decisão**: um script `scripts/check-licenses.mjs` (sem dependências, ~40 linhas, com `// @ts-check`)
consome `pnpm licenses list --json` e falha em licenças fora de uma allowlist compatível com uso
comercial: MIT, ISC, Apache-2.0, BSD-2-Clause, BSD-3-Clause, 0BSD, BlueOak-1.0.0, CC0-1.0,
CC-BY-4.0, Python-2.0 e Unlicense. As licenças copyleft fracas (MPL-2.0) e as desconhecidas são
**sinalizadas** para revisão manual registrada em `SECURITY.md`. A LGPL-3.0-or-later só é sinalizada nos
binários `@img/sharp-*` (dependência opcional do Next, achada na implementação); em qualquer outro
pacote, reprova. O comando precisa de `pnpm -r`, porque sem ele só a raiz é listada. A fonte Inter (SIL OFL-1.1), versionada em
`apps/web/app/fonts/` e fora do `pnpm licenses`, é avaliada e registrada manualmente.

**Justificativa**: o `pnpm licenses` é nativo, e o script é a menor lógica que transforma a lista em
verificação.

**Alternativas consideradas**: `license-checker-rseidelsohn` é uma dependência a mais e não entende
o layout do pnpm tão bem quanto o comando nativo. Rejeitada.

## R-12 — Varredura de segredos (D-05, SEC-023)

**Decisão**: **gitleaks** na CI via imagem de contêiner oficial (`ghcr.io/gitleaks/gitleaks`),
fixada por **digest**, com `git` em profundidade total (`fetch-depth: 0`), cobrindo todo o histórico.
O `.gitleaks.toml` é criado apenas se surgir falso positivo, com a justificativa registrada.

**Justificativa**: open source e sem licença de uso. A `gitleaks-action` exige licença para contas
de organização. Rodar o binário em contêiner evita instalar ferramentas globais localmente
(FR-003). A execução local é opcional e está documentada.

**Alternativas consideradas**: _GitHub Secret Scanning / push protection_, gratuito apenas em
repositórios públicos. Fica recomendado como camada adicional no README, se o repositório for
público.

## R-13 — CI (FR-110–FR-112, SEC-040–SEC-043, D-05)

**Decisão**: um workflow `.github/workflows/ci.yml`, acionado em `push` para `main` e em
`pull_request` (nunca `pull_request_target`, SEC-041). Ele tem `permissions: contents: read` no nível
do workflow, `concurrency` que cancela execuções obsoletas e `timeout-minutes` por job. Os jobs são:

1. **quality**: install `--frozen-lockfile` → `format:check` → `lint` → `check-types` → `test` → `build`.
2. **e2e**: install → `playwright install --with-deps chromium` → `test:e2e` (inclui o build). O
   relatório é publicado como artefato apenas em caso de falha.
3. **security**: install `--frozen-lockfile` → `audit` → `licenses:check` → gitleaks.

As ações externas (`actions/checkout`, `actions/setup-node`, `pnpm/action-setup`,
`actions/upload-artifact`) são **fixadas por SHA de commit completo**, com a tag em comentário, e
atualizadas pelo Dependabot (SEC-042). O workflow não tem segredos, deploy nem publicação (FR-112,
SEC-043).

## R-14 — ADRs a criar (D-09, FR-123)

| Avaliado                        | Cria ADR?          | Motivo                                                                                                                                                                           |
| ------------------------------- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Organização do monorepo         | **Sim — ADR-0001** | Remove artefatos do template, funde os pacotes de configuração e adota TS 6 em vez de 7. Decisões não fixadas pela Constitution e com impacto duradouro.                         |
| Fronteira cliente/servidor      | Não                | Já determinada pela Constitution ("Backend exclusivamente NestJS") e pelos padrões do App Router. Documentada em `docs/architecture.md`.                                         |
| Integração da stack 3D          | **Sim — ADR-0002** | Cena client-only com carregamento sob demanda, `frameloop="demand"`, detecção de WebGL 2 e tratamento de perda de contexto: o padrão que futuras specs de renderização herdarão. |
| Estratégia inicial de segurança | **Sim — ADR-0003** | A CSP com nonce força a renderização dinâmica e condiciona o futuro deploy.                                                                                                      |
| Unidade canônica                | Não (adiada, C-1)  | Decisão do responsável pelo produto (2026-12-11).                                                                                                                                |

## R-15 — Design Reforma3D (Figma) como tokens do shadcn/ui (D-07, FR-030–FR-036, C-5)

**Contexto**: o responsável pelo produto forneceu o design no Figma Make, decidido em 2026-12-11.
O código do protótipo foi exportado do Figma Make em 2026-12-11. Antes disso, as cores tinham sido
medidas por pixel em capturas de tela e ficaram próximas dos tokens reais (ex.: primária `#5a786f`
medida contra `#52796f` real).

**Decisão**:

- **Fonte da verdade**: os arquivos de tema e tokens exportados do Figma Make, versionados em
  `docs/design/` com `docs/design/README.md` de procedência (FR-036). O app gerado pelo Figma Make,
  incluindo os componentes, é **descartado**. Os componentes vêm da CLI do shadcn/ui, e o design entra
  só pelas variáveis CSS (FR-032). As capturas **são versionadas** em `docs/design/references/`
  (≈ 3,5 MB), decisão de 2026-12-11, como **referência de direção visual**. As telas futuras não
  precisam reproduzi-las exatamente (FR-036).
- **Onde**: CSS variables em `apps/web/app/globals.css`, no padrão de tema do shadcn/ui com Tailwind
  v4 (`@theme inline`), apenas no tema claro. A tabela, com os valores medidos e os contrastes, está
  em [data-model.md § Design tokens](./data-model.md#design-tokens), e o mapeamento completo está em
  `docs/design/README.md`.
- **Primária**: o sálvia `#52796f` fica exato em preenchimentos (texto branco a 4,86:1). Para
  **texto** sálvia usa-se o `--primary-hover` do próprio design (`#41645c`, 5,8–6,6:1), exposto como
  `--primary-text`. Não há cor inventada.
- **Aviso**: o `#b7791f` do design reprova em todos os fundos (3,2–3,6:1). Ele é ajustado para
  `#8a6317` em texto e preenchimento, e o original fica só como `--warning-decorative` em ícones e
  bordas (FR-035).
- **Texto colorido sobre `--secondary`**: muted, primária, sucesso e erro reprovam por pouco
  (4,27–4,47). Em vez de alterar as cores, vale uma regra de uso: sobre `secondary`, o texto usa
  `--foreground` ou `--primary-text`, e as cores de status aparecem só como ícone ou borda.
  Fiscalizado pelo axe.
- **Conflitos design × acessibilidade**: menor ajuste que passa no WCAG 2.2 AA, com o original e o
  ajustado documentados lado a lado em `docs/design-system.md` (FR-035).
- **Tipografia**: **Inter**, identificada visualmente no protótipo e confirmada com o export, via
  `next/font/local` a partir de `apps/web/app/fonts/InterVariable.woff2`, versionado (release oficial
  `rsms/inter`, SIL OFL-1.1). Cobre os pesos 400–700, inclusive o 650 do design. Sem rede no build nem
  no navegador (FR-003, FR-020, SC-012) e sem dependência nova. Os arquivos Geist do template são
  removidos. A escala segue o padrão do Tailwind, com corpo de 16 px e títulos grandes com tracking negativo, como no protótipo.
- **Raio e sombras**: vêm do export. Nas capturas, cards e painéis têm raio grande (≈ 16–24 px),
  botões e inputs médio (≈ 8–12 px) e sombras muito suaves. O valor inicial provisório é
  `--radius: 0.75rem`.
- **Logo**: no Make ele é desenhado em CSS (`.logo-mark`). Foi recriado como SVG com a mesma
  geometria em `docs/design/reforma3d-logo.svg`, que vira o componente estático `apps/web/components/brand/reforma3d-logo.tsx`,
  revisado para não conter `<script>`, handlers nem referências externas (SEC-011), e
  `apps/web/app/icon.svg` (favicon por convenção do Next), substituindo `favicon.ico`.
- **Foco, movimento e status**: anel de foco de 2 px com ≥ 3:1. Sem animações automáticas, e
  transições desativadas sob `prefers-reduced-motion` (EC-16). Os status sempre trazem ícone e texto
  (FR-034). Não se instala o `tw-animate-css`.

**Alternativas consideradas**:

- _Manter a paleta neutra genérica e deixar o design para depois_: rejeitada, porque o design já
  existe e o responsável pelo produto decidiu adotá-lo.
- _Usar os componentes gerados pelo Figma Make_: código sem controle de versão de dependências e fora
  do lint estrito, que viola FR-004 e FR-032. Rejeitada.
- _Inter via `@fontsource-variable/inter`_: seria uma dependência a mais para algo que o `next/font`
  faz nativamente. Rejeitada.
- _Inter via `next/font/google`_: exige rede no build e no primeiro `next dev`, o que conflita com
  FR-003 e NFR-002 (build reprodutível sem serviços externos). Rejeitada.

## R-16 — Renderização sob demanda e carregamento sob demanda (D-08, FR-080–FR-082)

**Decisão**:

- `<Canvas frameloop="demand">` (R3F). O `OrbitControls` do Drei invalida o quadro em `change`.
  `enableDamping={false}`, porque o damping exigiria quadros contínuos após cada interação. A
  mudança de cor e a restauração chamam `invalidate()` implicitamente (mudança de props) ou
  explicitamente (reset da câmera).
- O código 3D (three, R3F, Drei) fica num chunk separado via `next/dynamic(..., { ssr: false })`,
  importado **somente depois** de a detecção de WebGL 2 dar resultado positivo. Enquanto isso, um
  placeholder estático com as mesmas dimensões evita CLS. A interface convencional não espera pelo
  chunk.
- Liberação de recursos: o R3F descarta o renderer e as geometrias e materiais declarados em JSX
  na desmontagem. Nenhum objeto three é criado fora do JSX, o que dispensa `dispose` manual.
- Limites da câmera: `minDistance`/`maxDistance` vêm da configuração validada, com
  `maxPolarAngle < π/2`, que impede passar por baixo do chão. O objeto é uma `RoundedBox`
  procedural.

**Alternativas consideradas**: `frameloop="always"` viola o FR-080 sem justificativa. Rejeitada.

## R-17 — Estado de diagnóstico e reset da câmera (FR-040–FR-044, FR-063)

**Decisão**: a store **Zustand vanilla** (`createStore`) é criada por instância num Provider de
cliente. Isso evita estado compartilhado entre requisições no SSR, conforme a recomendação do Zustand
para Next.js. Os componentes leem a store com seletores granulares. A câmera **não** fica na store
(FR-043): o `OrbitControls` a altera de forma imperativa, sem re-render da UI. O reset de câmera é
comunicado por um contador `cameraResetRequest`, incrementado pela ação `reset()`. A cena observa o
contador e chama `controls.reset()`, que restaura o estado salvo na criação dos controles.

**Alternativas consideradas**:

- _Guardar a posição da câmera na store_: provocaria re-render a cada quadro de órbita, o que viola
  o FR-043.
- _Ref global para os controles_: acoplaria o painel à cena. Rejeitada.

## R-18 — Variáveis de ambiente (SEC-010, SEC-020, SEC-021, EC-11)

**Decisão**: nesta spec **nenhuma variável de ambiente é necessária**. Ainda assim existe o
`apps/web/.env.example`, documentado e sem valores, explicando a diferença entre variáveis públicas
(`NEXT_PUBLIC_*`, embutidas no bundle) e privadas. Não se cria módulo de validação de env sem
variáveis (YAGNI). O padrão para a primeira variável fica documentado em `docs/architecture.md`:
schema Zod lido uma vez e falha com mensagem que nomeia a variável sem expor o valor. No
`turbo.json`, `build` declara `env: ["NEXT_PUBLIC_*"]`, e o `.gitignore` ignora `.env*` exceto
`.env.example`.
