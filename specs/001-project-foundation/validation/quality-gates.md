# Evidência — US6: Verificar qualidade automaticamente

Data: 2026-12-12 · Branch: `001-project-foundation` · macOS (Darwin 27.2.0, arm64) · Node 26.15.0 ·
pnpm 11.29.1

## T064–T065: workflow da CI

`actionlint .github/workflows/ci.yml`: nenhum problema. A execução real no GitHub é a T067, registrada
em `ci.md`.

| Referência                | Tag     | Origem do valor fixado                                                |
| ------------------------- | ------- | --------------------------------------------------------------------- |
| `actions/checkout`        | v7.0.1  | `git ls-remote --tags`, commit com assinatura verificada              |
| `actions/setup-node`      | v7.2.0  | idem                                                                  |
| `pnpm/action-setup`       | v6.1.1  | idem (commit apontado pela tag anotada, `^{}`)                        |
| `actions/upload-artifact` | v7.0.2  | idem                                                                  |
| `gitleaks/gitleaks`       | v8.30.1 | Digest do índice no `ghcr.io`, igual ao SHA-256 calculado do conteúdo |

O daemon do Docker estava parado, então o contêiner do gitleaks **não foi executado localmente**. O
binário da mesma versão varreu os 14 commits do histórico e não achou vazamentos.

## T066: prova de falha (6 de 6, SC-004)

Feita em um clone descartável do commit `1018b2d`, com `pnpm install --frozen-lockfile` e `CI=1`. Cada
violação foi aplicada sozinha, rodou contra as 6 verificações e foi revertida. Os números são códigos de
saída, e o comando esperado está em negrito.

| Violação                                    | `format:check` | `lint` | `check-types` | `test` | `build` | `test:e2e` |
| ------------------------------------------- | -------------- | ------ | ------------- | ------ | ------- | ---------- |
| Nenhuma (linha de base)                     | 0              | 0      | 0             | 0      | 0       | 0          |
| Formatação: indentação errada no painel     | **1**          | 0      | 0             | 0      | 0       | 0          |
| Lint: `eval("1")`                           | 0              | **1**  | 0             | 0      | 0       | 1          |
| Tipo: `export const n: number = "a"`        | 0              | 0      | **2**         | 0      | 1       | 1          |
| Teste unitário: asserção de `NaN` invertida | 0              | 0      | 0             | **1**  | 0       | 0          |
| Build: import de módulo inexistente         | 0              | 0      | 2             | 1      | **1**   | 1          |
| E2E: texto do botão de restaurar trocado    | 0              | 0      | 0             | 0      | 0       | **1**      |

Trechos das saídas:

```text
format:check  [warn] apps/web/features/diagnostic/diagnostic-panel.tsx
lint          diagnostic-config.ts  202:1  error  `eval` can be harmful  no-eval
check-types   features/diagnostic/diagnostic-config.ts(202,14): error TS2322: Type 'string' is not assignable to type 'number'.
test          FAIL  diagnostic-config.test.ts > ... > NaN em camera.position[0]   (3 failed | 66 passed)
build         ./apps/web/features/diagnostic/diagnostic-config.ts:1:1  Module not found: Can't resolve './modulo-inexistente'
test:e2e      diagnostic-page.spec.ts:97  locator.click: Test timeout of 30000ms exceeded.   (6 failed, 18 passed)
```

Diferenças em relação à quickstart V2:

- **Nem toda violação reprova uma única verificação.** O `next build` também confere tipos, um módulo
  inexistente quebra tipos e testes, e a CSP bloqueia o `eval` no navegador. Em todos os casos, a
  verificação esperada reprovou.
- **O `format:check` aponta o arquivo, mas não a linha.** É o comportamento do Prettier.

## Instabilidade encontrada e corrigida

A última linha de base, sem violação, **reprovou** no `test:e2e`: no teste de teclado (EC-17), o foco foi
para "Madeira", mas a opção não foi selecionada.

- **Causa**: o Radix move o foco em um `setTimeout` e só seleciona a opção se a seta ainda estiver
  pressionada. `keyboard.press` solta a tecla no mesmo instante e às vezes perde a corrida.
- **Correção**: o teste mantém a seta pressionada até o foco chegar. O código da aplicação não mudou, e
  não foram adicionadas novas tentativas nem esperas fixas.
- **Antes**: 9 falhas em 60 repetições. **Depois**: 200 de 200, e a suíte completa repetida 5 vezes
  passou em 120 de 120.

Em tese, um toque de seta mais curto que esse `setTimeout` também moveria o foco sem selecionar em uso
real. Nesse caso, a barra de espaço seleciona a opção focada.

## Comando de auditoria

`pnpm audit` chama o comando nativo do pnpm, não o script da raiz, e assim ignora `--audit-level high`.
A CI e a documentação passaram a usar `pnpm run audit`.
