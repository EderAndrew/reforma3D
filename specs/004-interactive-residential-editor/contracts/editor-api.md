# Contrato: `@repo/editor`

**Status**: pacote **aprovado** em 2026-12-13 (R-01). Funções puras. Só importa `@repo/geometry/*`, `zod` e módulos próprios. Sem React, `three`, navegador, Node, relógio ou acaso, por lint e por tipos.

| Subcaminho      | Símbolos                                                                                                                                                                     | Para quê                                         |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `/house`        | `House`, `OpenHouseResult`, `openHouse(project, appearance)`                                                                                                                 | O conjunto validado de projeto e aparência       |
| `/appearance`   | `Appearance`, `WallColor`, `FloorColor`, `Color`, `EMPTY_APPEARANCE`, `parseColor`, `isColor`, `checkAppearance`, `paintWalls`, `paintFloor`, `reverseWallIn`, `WallStretch` | Cores, e a troca de lados ao inverter uma parede |
| `/edits`        | `Edit`, `EditResult`, `proposeEdit(house, edit)`                                                                                                                             | Alterar, com as duas conferências                |
| `/history`      | `History`, `HistoryStep`, `startHistory(house)`, `record`, `undo`, `redo`, `charactersIn`                                                                                    | Desfazer e refazer                               |
| `/house-file`   | `readHouse(text)`, `writeHouse(house)`                                                                                                                                       | [Formato](house-file.md)                         |
| `/length-input` | `parseMeters(text)`                                                                                                                                                          | Texto digitado → milímetros                      |
| `/limits`       | `MAX_HISTORY_STEPS`, `MAX_HISTORY_CHARACTERS`, `MAX_HOUSE_CHARACTERS`, `MAX_HOUSE_FILE_BYTES`, `MAX_COLORS`                                                                  | Limites                                          |

## `House`

`{ project: Project; analysis: Analysis; appearance: Appearance }`. Só `openHouse`, `proposeEdit` e `readHouse` criam uma, sempre depois de validar. O tipo tem uma marca que não pode ser montada fora do pacote. Ela evita engano, e **não** prova dado vindo de fora.

## `Edit`

| `type`             | Campos                                        | Confere a intenção                                                                                                                              |
| ------------------ | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `wall-size`        | `wallId`, `height` ou `thickness`, em mm      | Só esse campo muda                                                                                                                              |
| `all-walls-height` | `heightMm`                                    | Só a altura das paredes que diferem. As iguais mantêm origem e confirmação. Um passo                                                            |
| `opening-size`     | `openingId`, `width`, `height` ou `elevation` | Só esse campo muda. A posição não muda. Alargar diante de um limite virtual pode alcançar o ambiente vizinho: é aceito e informado em `effects` |
| `opening-gap`      | `openingId`, `gapMm`                          | Só a posição muda. Ligações iguais (P-26)                                                                                                       |
| `move-wall`        | `wallId`, `side`, `distanceMm`                | G1. Só o que está em `changed`. Ligações iguais                                                                                                 |
| `room-name`        | `roomId`, `name`                              | Só o nome. Ao menos um caractere que não seja espaço                                                                                            |
| `project-name`     | `name`                                        | Só o nome do projeto, com as regras do `room-name`                                                                                              |
| `dimension-value`  | `dimensionId`, `valueMm`                      | Só essa cota, com origem `user` e não confirmada                                                                                                |
| `confirm`          | `items`: referência e o **valor mostrado**    | Aceita também cotas. Só `status`. Recusa tudo se um valor diferir, não existir ou já estiver confirmado                                         |
| `wall-color`       | `targets`: trechos, e `color` ou `null`       | Só a aparência. `null` restaura o padrão. Vários trechos são um passo                                                                           |
| `floor-color`      | `roomId`, `color` ou `null`                   | Só a aparência                                                                                                                                  |

## `proposeEdit(house, edit): EditResult`

```text
edit ─► faixa e forma ─► candidato ─► validateProject ─► analyzeProject ─► intenção ─► { ok: true, house, effects }
                                └─ qualquer falha ─► { ok: false, rejection }, e a casa recebida continua igual
```

- **Intenção**: compara o projeto antes e depois, entidade por entidade, com o que a operação declara, e chama G2. Uma diferença a mais dá `unintended-change`.
- **Cor**: não passa por `validateProject` nem por `analyzeProject`.
- **Sem efeito**: um valor igual devolve `{ ok: true, unchanged: true }`, e nada entra no histórico.
- `effects`: `kind` (`geometry`, `data` ou `appearance`), ambientes com área diferente, aberturas recalculadas, medidas que perderam a confirmação e cotas que passaram a divergir.
- `rejection`: `reason`, elemento em conflito, limite quando houver, e `issues` completas do Geometry Core para diagnóstico.

`proposeEdit` não tem efeito: a prévia do deslocamento é a mesma chamada, sem registrar o resultado. As distâncias antes e depois vêm de `clearancesOf`, sobre a casa atual e a proposta.

A aplicação ainda gera a cena quando `kind` é `geometry`, e só então registra o passo (FR-085).

## Histórico

`record(history, house, label)`, `undo(history)` e `redo(history)` devolvem um histórico novo, com a casa atual em `present`. `undo` e `redo` devolvem `null` quando não há passo. Guarda até 100 passos e 16.777.216 caracteres. `undo` e `redo` devolvem projeto e aparência já validados, e a análise é refeita.

## `parseMeters(text)`

Aceita espaços nas pontas, dígitos e **um** separador, vírgula ou ponto, com até 3 casas. Recusa sinal, expoente, milhar, texto e vazio. O resultado é em milímetros inteiros, montado pelos dígitos, sem conta binária: `2,75` → 2750.

# Contrato: acréscimos em `@repo/renderer`

**Status**: **aprovados** em 2026-12-13. Só acrescentam.

| #   | Símbolo                                                   | Motivo                                                                               |
| --- | --------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| S1  | `describeProject(project, analysis)`, em `/open-project`  | Classifica um projeto já validado, sem validar de novo. `openProject` passa a usá-la |
| S2  | `origin` opcional em `buildHouseScene`                    | A cena não se desloca quando a casa muda de tamanho                                  |
| S3  | `keepsViewpoint(position, room, origin)`, em `/viewpoint` | Diz se a câmera interna ainda tem 300 mm de folga                                    |

S1 e S2 confiam em quem chama, como `buildHouseScene` já faz hoje. A única entrada de dados não confiáveis continua a ser `openProject`.
