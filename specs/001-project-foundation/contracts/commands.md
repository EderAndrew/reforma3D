# Contrato — Comandos do repositório (FR-013)

Todos são executados **da raiz** com `pnpm <script>`. O código de saída ≠ 0 em qualquer falha
(EC-12, EC-13, FR-111). As verificações não alteram arquivos, exceto `format`. Zero avisos
tolerados (FR-091).

| Script (raiz)    | Executa                                                             | Turbo: dependências / cache                                                                          | Usado na CI |
| ---------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------- |
| `dev`            | `next dev` em `apps/web` (porta 3000)                               | persistente, `cache: false`                                                                          | —           |
| `build`          | `next build`                                                        | `dependsOn: ["^build"]`, outputs `.next/**` (exceto cache/dev), `env: ["NODE_ENV", "NEXT_PUBLIC_*"]` | quality     |
| `start`          | `next start` (porta 3000)                                           | —                                                                                                    | (via e2e)   |
| `lint`           | `eslint --max-warnings 0` em cada workspace + raiz (`//#lint:root`) | `dependsOn: ["^lint"]`                                                                               | quality     |
| `check-types`    | `next typegen && tsc --noEmit` (web), `tsc --noEmit` (config)       | `dependsOn: ["^check-types"]`                                                                        | quality     |
| `format`         | `prettier --write .`                                                | raiz, sem turbo                                                                                      | —           |
| `format:check`   | `prettier --check .`                                                | raiz, sem turbo                                                                                      | quality     |
| `test`           | `vitest run` (ambiente node, sem navegador nem GPU)                 | outputs vazios                                                                                       | quality     |
| `test:e2e`       | `playwright test` (constrói e sobe `next start` via `webServer`)    | `dependsOn: ["build"]`, `cache: false`                                                               | e2e         |
| `audit`          | `pnpm audit --audit-level high`                                     | raiz, sem turbo                                                                                      | security    |
| `licenses:check` | `node scripts/check-licenses.mjs`                                   | raiz, sem turbo                                                                                      | security    |

> Use `pnpm run audit`, com `run`. `pnpm audit` chama o comando nativo do pnpm, que ignora o script da
> raiz e reprova em qualquer severidade.

**Não scriptado na raiz**: a varredura de segredos (gitleaks), que roda em contêiner na CI. A
execução local opcional é `docker run --rm -v "$PWD:/repo" ghcr.io/gitleaks/gitleaks:<versão> git
/repo`, documentada no README.

**Instalação**: `pnpm install` local e `pnpm install --frozen-lockfile` na CI. A instalação falha se
o Node estiver fora de `>=26 <27` (`engineStrict`, EC-01). O pnpm adota automaticamente a versão de
`packageManager` (EC-02).

**Comando único de validação** (documentado no README, mesma ordem da CI):

```sh
pnpm format:check && pnpm lint && pnpm check-types && pnpm test && pnpm build && pnpm test:e2e && pnpm run audit && pnpm licenses:check
```
