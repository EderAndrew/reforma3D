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

### Pendências desta etapa

- **O PR 2 não pode ser integrado sem a Fase 6 (T043, T044).** Remover um objeto com preço deixa o preço solto, e a casa gravada assim não abre de novo. Nenhuma tela informa preço ainda, mas um arquivo importado pode trazê-lo.
- O texto novo da gravação não foi conferido com as três ferramentas de design: está na T046 (`design-pr2.md`).
- README, contrato público, `SECURITY.md`, `docs/architecture.md` e `CLAUDE.md`: T045.
