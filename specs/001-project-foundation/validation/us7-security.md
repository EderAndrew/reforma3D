# Evidência — US7: Estabelecer uma fundação segura

Data: 2026-12-12 · Branch: `001-project-foundation` · macOS (Darwin 27.2.0, arm64) · Node 26.15.0 ·
pnpm 11.29.1

## T056: teste escrito primeiro (vermelho)

Antes da implementação, `security-headers.spec.ts` falhou: nenhum cabeçalho do contrato estava presente.

## T057–T059: CSP, cabeçalhos e renderização dinâmica (verde)

`pnpm test:e2e`: **24 passed**. `pnpm build` mostra `/` e `/_not-found` como `ƒ (Dynamic)`.

Com a CSP ativa e antes dos ajustes, **18 dos 24** testes falharam por duas causas:

| Violação          | Origem                                                                   | Correção                                                  |
| ----------------- | ------------------------------------------------------------------------ | --------------------------------------------------------- |
| `style-src-attr`  | Atributos `style` do Radix (RadioGroup e Switch) no HTML do servidor     | EXC-002, prevista em research R-09: só `style-src-attr`   |
| `script-src eval` | O Zod testa `Function("")` para decidir se gera código. Não era prevista | `z.config({ jitless: true })`. A CSP **não** foi relaxada |

Em `next dev`: CSP com os relaxamentos da EXC-001, sem HSTS, cena carregada e zero violações. O Chromium
avisa no console que não reconhece `browsing-topics` na `Permissions-Policy`. É só um aviso, e o valor
segue o contrato.

## T060–T063: varreduras

| Comando                           | Resultado                                                                                      |
| --------------------------------- | ---------------------------------------------------------------------------------------------- |
| `pnpm audit`                      | Antes: 8 (1 crítica, 6 altas, 1 moderada). Depois: nenhuma conhecida                           |
| `pnpm licenses:check`             | Código 0: 343 pacotes permitidos, 5 sinalizados e avaliados em `SECURITY.md`                   |
| Prova negativa das licenças       | Com a MIT fora da allowlist (cópia temporária do script): código 1                             |
| `gitleaks git` 8.30.1 (histórico) | 13 commits, nenhum vazamento                                                                   |
| `gitleaks dir` (árvore atual)     | Nenhum vazamento, incluindo os arquivos ainda sem commit. `.claude/` e `.agents/` ficaram fora |

O gitleaks rodou pelo binário local, porque o daemon do Docker estava parado.

As vulnerabilidades estavam em dependências transitivas e saíram só com a atualização do lockfile:
`cross-spawn` 7.1.2, `picomatch` 2.3.2, `nanoid`, `source-map-js` e `zod` (a cópia do ESLint). Nenhum
manifesto mudou e nenhuma exceção foi criada.

`install --frozen-lockfile`, `format:check`, `lint`, `check-types`, `test` e `build`: código **0**.

## Desvios em relação às tarefas

- **T057**: em dev, `'unsafe-inline'` **substitui** o nonce em `style-src`, em vez de se somar a ele. Com
  os dois, o navegador ignora `'unsafe-inline'`. O contrato foi corrigido.
- **T058**: `NODE_ENV` foi declarada no `build` do `turbo.json`, exigência do lint (FR-014).
- **T060**: o script usa `pnpm -r`, porque sem ele só a raiz é listada. A LGPL-3.0-or-later, não prevista
  em R-11, é sinalizada só nos pacotes `@img/sharp-*`. Nos demais, reprova.

## Reporte privado de vulnerabilidades

Estava desativado no repositório do GitHub. Foi ativado em 2026-12-12, com autorização do responsável, e
a API confirmou `enabled: true`. O procedimento de `SECURITY.md` está disponível.
