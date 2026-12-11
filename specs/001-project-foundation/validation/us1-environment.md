# Evidência — US1: Inicializar o ambiente de desenvolvimento

Data: 2026-12-11 · Branch: `001-project-foundation` · SO: macOS (Darwin 27.2.0, arm64)

## T022 — Versões incompatíveis falham cedo (EC-01, EC-02)

### EC-01: Node fora da faixa `>=26 <27`

Comando executado na raiz, com o Node 22 e depois o Node 24 do nvm à frente no `PATH`:

```sh
PATH="$HOME/.nvm/versions/node/<versão>/bin:$PATH" pnpm install
```

Node **v22.23.2** (pnpm global 10.33.0, que delega para 11.29.1): código de saída **1**.

```text
[ERR_PNPM_UNSUPPORTED_ENGINE] Unsupported environment (bad pnpm and/or Node.js version)

Your Node version is incompatible with "/Volumes/Portable/projects/reforma3D".

Expected version: >=26 <27
Got: v22.23.2

This is happening because the package's manifest has an engines.node field specified.
To fix this issue, install the required Node version.
```

Node **v24.23.0** (pnpm via Corepack, que baixa o 11.29.1 de `packageManager`): código de saída **1**.

```text
[ERR_PNPM_UNSUPPORTED_ENGINE] Unsupported environment (bad pnpm and/or Node.js version)

Your Node version is incompatible with "/Volumes/Portable/projects/reforma3D".

Expected version: >=26 <27
Got: v24.23.0
```

Nos dois casos a falha acontece antes de qualquer resolução. `git status --porcelain` continuou
vazio: nem o lockfile nem os manifestos foram alterados.

### EC-02: outra versão do pnpm

Com o Node 26 ativo, foi executado o binário do pnpm **10.33.0** (instalação global do Node 22):

```sh
P10=$HOME/.nvm/versions/node/v22.23.2/lib/node_modules/pnpm/bin/pnpm.cjs
(cd /fora/do/repositorio && node $P10 -v)   # 10.33.0
node $P10 -v                                # 11.29.1
node $P10 install --frozen-lockfile
```

```text
Scope: all 3 workspace projects
Already up to date
Done in 162ms using pnpm v11.29.1
```

Fora do repositório o binário responde 10.33.0. Dentro dele, adota a versão de `packageManager`
(`pnpm@11.29.1`) e instala com ela. O mesmo vale pelo Corepack (caso do Node 24 acima). EC-02 é
atendido pela adoção automática da versão fixada, que é a alternativa prevista na spec
("orientação explícita para usar a versão fixada").

## T026 — Reprodutibilidade e execução sem `.env` (SC-002, US-001 cenários 1–3 e 5)

Node v26.15.0 · pnpm 11.29.1. Nenhum arquivo `.env*` local: em `apps/web/` só existe o
`.env.example`, e não há nenhum na raiz.

### Duas instalações limpas consecutivas

```sh
shasum -a 256 pnpm-lock.yaml
rm -rf node_modules apps/web/node_modules packages/config/node_modules
pnpm install --frozen-lockfile
shasum -a 256 pnpm-lock.yaml && git status --porcelain pnpm-lock.yaml
# (repetido uma segunda vez)
```

| Momento           | SHA-256 do `pnpm-lock.yaml`                                        | `git status` do lockfile | Resultado                           |
| ----------------- | ------------------------------------------------------------------ | ------------------------ | ----------------------------------- |
| Antes             | `fdc83d7eb1804e21767390f52d183adfc63b9184d6f3495c4049d49b4e15a0e4` | limpo                    | —                                   |
| Após instalação 1 | `fdc83d7eb1804e21767390f52d183adfc63b9184d6f3495c4049d49b4e15a0e4` | limpo                    | `Done in 13.9s using pnpm v11.29.1` |
| Após instalação 2 | `fdc83d7eb1804e21767390f52d183adfc63b9184d6f3495c4049d49b4e15a0e4` | limpo                    | `Done in 11s using pnpm v11.29.1`   |

As duas instalações resolveram a mesma árvore e não alteraram o lockfile. A comparação com a CI
fica para a validação da US6 (pipeline).

### `pnpm dev` sem `.env`

```text
web:dev: $ next dev --port 3000
web:dev: ▲ Next.js 16.5.1 (Turbopack)
web:dev: - Local:         http://localhost:3000
web:dev: ✓ Ready in 258ms
```

`curl http://localhost:3000/` → **HTTP 200**, com `lang="pt-BR"`,
`<title>Reforma3D — Diagnóstico da fundação</title>` e `<h1>Diagnóstico da fundação</h1>`. Nenhum
erro no log. Não foi usado banco de dados, contêiner, serviço externo nem credencial (cenário 3).

### Pendente fora deste registro

- **SC-001** (clone até a página aberta em ≤ 15 min, seguindo só o README, numa máquina limpa):
  precisa de outra pessoa ou outra máquina. Fica para a validação final (T075, quickstart V1).
