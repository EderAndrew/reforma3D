# Contract: extensão do `@repo/editor`

É a E-01, aceita em princípio no P-20. Contrato aprovado na revisão do plano, em 2026-12-26 (A-02) (FR-191). Nada existente muda de nome nem de sentido.

## O que muda

| Subcaminho    | Mudança                                                                                                                                       |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `/house`      | `House.budget`; quarto parâmetro opcional em `openHouse(project, appearance?, objects?, budget?)`; falha `invalid-budget` com `BudgetProblem` |
| `/edits`      | As operações abaixo; `effects.kind` ganha `"budget"`; `effects.budget`; motivos novos de recusa                                               |
| `/history`    | A cópia de estado e o custo ganham `budget`                                                                                                   |
| `/house-file` | Versão 3 ([house-file-v3.md](house-file-v3.md))                                                                                               |
| Lint          | O editor passa a poder importar `@repo/materials-budget/{budget,limits}`. O cálculo continua proibido para ele                                |

Quem chama `openHouse` com três argumentos continua igual, com orçamento vazio.

## Operações novas

| Operação                 | Campos                                                     | Passo                                                   |
| ------------------------ | ---------------------------------------------------------- | ------------------------------------------------------- |
| `budget-material-add`    | material sem `id`                                          | Cria, com a menor identidade livre                      |
| `budget-material-edit`   | `materialId`, material inteiro sem `id`                    | Troca os parâmetros. Mudar o `type` é recusado (FR-016) |
| `budget-material-remove` | `materialId`                                               | Remove o material, as aplicações e as ligações (P-17)   |
| `budget-apply-walls`     | `materialId`, trechos, `areaMm2` opcional com um só trecho | Aplica, trocando o do mesmo tipo                        |
| `budget-apply-room`      | `materialId`, `roomId`                                     | Aplica piso ou rodapé, trocando o do mesmo tipo         |
| `budget-clear-walls`     | trechos, `materialType`                                    | Retira                                                  |
| `budget-clear-room`      | `roomId`, `materialType`                                   | Retira                                                  |
| `budget-link`            | `auxiliaryId`, `materialId`, `linked`                      | Liga ou desliga                                         |
| `budget-object-price`    | `objectId`, `priceCents` ou `null`                         | Informa ou retira, e encerra "a conferir"               |
| `budget-object-reviewed` | `objectId`                                                 | Mantém o preço e encerra "a conferir"                   |
| `budget-object-buying`   | `objectId`, `buying`                                       | Liga ou desliga "Não vou comprar"                       |

- **Conferência**: candidato inteiro por `checkBudget`, depois a intenção: projeto, análise, aparência e objetos são **as mesmas referências**, e no orçamento só muda o que a operação cita (ADR-0009).
- **Sem efeito** devolve `unchanged`. **Recusa** mantém a casa.
- `effects.budget`: material citado, o que foi substituído e quantas aplicações e ligações saíram.
- Motivos novos: `invalid-material`, `too-many-materials`, `too-many-applications`, `too-many-links`, `house-too-large` ([A-10](limits.md)), `wrong-material-type`. `not-found` continua valendo.

## Operações existentes

| Operação                                     | No orçamento, no mesmo passo                                                           |
| -------------------------------------------- | -------------------------------------------------------------------------------------- |
| `object-remove`                              | Sai o preço do objeto                                                                  |
| `object-duplicate`                           | A cópia recebe o preço e as marcas                                                     |
| `object-size`, `object-restore-size`         | Se largura, profundidade ou altura mudou, e há preço: "a conferir"                     |
| Demais `object-*`, cores, nomes, confirmação | Nada: a mesma referência                                                               |
| Geometria                                    | Nada, salvo a proteção do FR-028: aplicação sem superfície sai, e o efeito diz quantas |

`checkObjectIntent` passa a conferir também o orçamento. O `effects.kind` dessas operações não muda.
