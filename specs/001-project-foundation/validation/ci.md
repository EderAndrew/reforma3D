# Evidência — US6: CI no GitHub (T067, quickstart V8)

Data: 2026-12-12 · PR: [#1](https://github.com/EderAndrew/reforma3D/pull/1) · Evento: `pull_request` ·
Node 26.13.1 no runner

| Etapa               | Commit    | `quality` | `e2e`   | `security` | Execução                                                                        |
| ------------------- | --------- | --------- | ------- | ---------- | ------------------------------------------------------------------------------- |
| Fase 9 completa     | `14c90af` | success   | success | success    | [48986051249](https://github.com/EderAndrew/reforma3D/actions/runs/48986051249) |
| Violação proposital | `fcc70f2` | failure   | failure | success    | [48986241667](https://github.com/EderAndrew/reforma3D/actions/runs/48986241667) |
| Revert              | `bf053ab` | success   | success | success    | [48986353496](https://github.com/EderAndrew/reforma3D/actions/runs/48986353496) |

Na primeira execução: 69 testes unitários e 24 E2E passaram, nenhuma vulnerabilidade conhecida, 342
pacotes com licença permitida e 15 commits varridos pelo gitleaks no contêiner, sem vazamentos. A
execução completa levou menos de 2 minutos.

A violação foi um erro de tipo. O job `quality` parou em `check-types`, e o `e2e` falhou porque o
`next build` também confere tipos:

```text
features/diagnostic/diagnostic-config.ts(203,14): error TS2322: Type 'string' is not assignable to type 'number'.
```

Depois do revert, o conteúdo da branch é idêntico ao de `14c90af`.

## Limites desta evidência

- **O envio do relatório do Playwright não foi comprovado.** A falha aconteceu no build, antes de existir
  um relatório, e por isso nenhum artefato foi gerado.
- O gatilho de `push` na `main` só roda depois do merge.

## Proteção da `main`

Ativada em 2026-12-12, com autorização do responsável, e conferida pela API. O merge exige `quality`,
`e2e` e `security` verdes, vindos do GitHub Actions, e a regra vale também para administradores. Force
push e exclusão da branch estão bloqueados. Não há exigência de revisão nem de branch atualizada com a
`main`. O bloqueio de um merge reprovado não foi testado na prática.
