# Etapa 007.1: casa e arquivo (PR 2)

## Fase 5: User Story 11 (T026 a T042), em 2026-12-29

### Arquivos de teste alterados pela troca de versão (T040)

A versão desconhecida passa de 3 para 4, e a gravada, de 2 para 3.

| Arquivo                                                       | O que mudou                                                                                                                                                       |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/editor/src/house-file.test.ts`                      | Versões 2→3 e 3→4; `budget` na ordem das chaves; a proibição de `material` no texto passou a valer para a chave `"material"`, porque a versão 3 tem `"materials"` |
| `packages/editor/tests/hostile-house.test.ts`                 | Versão desconhecida 3→4                                                                                                                                           |
| `apps/web/features/house-viewer/editor/replace-house.test.ts` | Versão desconhecida, dois pontos                                                                                                                                  |
| `apps/web/e2e/editor-files.spec.ts`                           | Versão desconhecida 3→4; `budget` na ordem das chaves                                                                                                             |
| `apps/web/e2e/editor-storage.spec.ts`                         | Versão desconhecida 3→4; `budget` na ordem das chaves                                                                                                             |
| `apps/web/e2e/furniture-storage.spec.ts`                      | Versões 2→3 e 3→4; a versão 1 montada também retira `budget`                                                                                                      |
| `apps/web/e2e/furniture-files.spec.ts`                        | Versão 2→3; a versão 1 montada retira `budget`; a troca de `objects` deixou de supor que é a última chave                                                         |
| `apps/web/e2e/spatial-storage.spec.ts`                        | A versão 1 montada retira `budget`                                                                                                                                |

`spatial-storage.spec.ts` não estava na lista de seis do contrato.

### Desvio da T042

A casa acima do máximo não é montada com identidades longas: a malha do benchmark tem 188 trechos e não chega perto de 2.097.152 caracteres. O teste faz um nome de projeto valer mais que o máximo ao virar JSON (`JSON.stringify` substituído no navegador), e o resto é o caminho real. Uma casa de verdade nesse tamanho fica para a medição da T046 (V-04).

### Conferências

| Conferência                                            | Resultado                                                                                  |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `format:check`, `lint`, `check-types`, `test`, `build` | Passaram na raiz                                                                           |
| E2E no Chromium                                        | 403 testes anteriores passaram; depois, os 7 de `budget-storage.spec.ts`, rodados sozinhos |

### Fechamento (T045, T046)

As fases 5 e 6 foram integradas juntas pelo PR #94, em 2026-12-29, com as três verificações da CI verdes. O fechamento vem depois, sem mudar código de produção: documentação, contrato público, casas no limite e medições.

| Conferência, em 2026-12-29                             | Resultado                                                                                                                                 |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `format:check`, `lint`, `check-types`, `test`, `build` | Passaram na raiz. 4.828 testes, 657 deles do editor                                                                                       |
| E2E no Chromium, seis arquivos de gravação e arquivo   | 68 passaram. A suíte inteira não foi rodada de novo nesta máquina: fica para a CI do PR                                                   |
| Abertura contra a `main`                               | +1,0 ms, meta de 15 ms ([performance.md](performance.md))                                                                                 |
| Gravar e ler a versão 3                                | Dentro das metas da versão 2                                                                                                              |
| A-10                                                   | Medida com um e dois textos, sem meta                                                                                                     |
| V-04                                                   | Confirmada: as quatro casas no limite cabem e vão e voltam. São mais leves que as da sondagem do plano, e o motivo está em performance.md |
| Texto da gravação                                      | Conferido com as três ferramentas ([design-pr2.md](design-pr2.md))                                                                        |

### Pendências resolvidas

- O preço solto ao remover um objeto, que impedia integrar a Fase 5 sozinha: resolvido na Fase 6 (T043, T044), no mesmo PR.

### Não conferido

- Leitor de tela, Firefox, Safari e Edge.
- Operações na casa no limite com a tela aberta: PRs 3 e 7.
- O aviso ao exportar ainda não cita os preços (SEC-009): T068, no PR 3.
