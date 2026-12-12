# Evidência — Instalação do workspace (T007, EC-03)

Data: 2026-12-11 · Branch: `001-project-foundation`

## Ambiente

| Item | Valor                           |
| ---- | ------------------------------- |
| Node | v26.15.0 (nvm, `.nvmrc` = `26`) |
| pnpm | 11.29.1 (`packageManager`)      |
| SO   | macOS (Darwin 27.2.0, arm64)    |

## Comandos e resultados

1. `pnpm install`: atualizou o `pnpm-lock.yaml` para os manifestos novos (T004–T006). Removeu
   `typescript` 7.0.2 e `prettier` 3.9.6 e adicionou `@repo/config`.
2. Instalação limpa com o lockfile congelado:

   ```sh
   rm -rf node_modules apps/web/node_modules packages/config/node_modules
   pnpm install --frozen-lockfile
   ```

   Saída (trechos):

   ```text
   Lockfile is up to date, resolution step is skipped
   Packages: +362
   Progress: resolved 362, reused 362, downloaded 0, added 362, done
   Done in 9.6s using pnpm v11.29.1
   ```

   O único aviso foi sobre o local do cache do pnpm (outro volume de disco, sem relação com
   dependências):
   `The store at ~/Library/pnpm/store/v11 is not used because packages cannot be hard linked from it
into this project. Using the store at /Volumes/Portable/.pnpm-store/v11 instead.`

3. `pnpm peers check` → `No peer dependency issues found` (código de saída 0).
4. Scripts de build bloqueados: nenhum pacote com `requiresBuild` no lockfile, e nenhum
   `ignoredBuilds` em `node_modules/.modules.yaml`.

## Conclusão (EC-03)

Não há conflito de peer, nem silenciado nem pendente. O `pnpm-workspace.yaml` não usa
`strictPeerDependencies: false`, `overrides` nem `peerDependencyRules`. Todas as versões diretas são
exatas e iguais às da research R-04 (`pnpm ls -r --depth 0`: 41 pacotes em 3 projetos).

## Fonte Inter (T003)

`apps/web/app/fonts/InterVariable.woff2` veio do `Inter-4.1.zip` da release oficial
[`rsms/inter` v4.1](https://github.com/rsms/inter/releases/tag/v4.1). Essa release não publica
checksum: o campo `digest` do arquivo no GitHub vem nulo. Para conferir a integridade, o arquivo
extraído do zip foi comparado com o versionado no repositório da fonte na mesma tag
(`docs/font-files/InterVariable.woff2`):

| Verificação                       | Valor                                                              |
| --------------------------------- | ------------------------------------------------------------------ |
| Git blob (zip)                    | `5a8d3e72ad7ffb62af3b146e1b1f54ab5813a212`                         |
| Git blob (repo `rsms/inter@v4.1`) | `5a8d3e72ad7ffb62af3b146e1b1f54ab5813a212` ✔                       |
| SHA-256                           | `693b77d4f32ee9b8bfc995589b5fad5e99adf2832738661f5402f9978429a8e3` |
| Tamanho                           | 352 240 bytes, assinatura `wOF2`                                   |

A licença SIL OFL-1.1 acompanha a fonte em `apps/web/app/fonts/Inter-LICENSE.txt`, como a OFL
exige na redistribuição.
