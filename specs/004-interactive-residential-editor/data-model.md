# Data Model: SPEC-004 — Interactive Residential Editor

Medidas em milímetros têm o sufixo `Mm`. O que é **gravado** está só em [house-file.md](contracts/house-file.md). O resto é derivado ou temporário.

## Conjunto da casa

```text
House                      sempre válida em conjunto
├── project: Project       SPEC-002, sem mudança de formato
├── appearance             só o que a pessoa escolheu
│   ├── walls[]            { wallId, side, roomId | null, color }
│   └── floors[]           { roomId, color }
└── analysis               derivada, nunca gravada
```

**Invariantes**: `project` passou por `validateProject`. Toda referência de `appearance` existe nele. `analysis` é a desse `project`. Nenhuma parte é trocada sozinha.

## Estados da aplicação (FR-120)

| Estado                        | Dono                       | Conteúdo                                                                                             | Dura                             |
| ----------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------- |
| Casa                          | Store                      | `House`, situação para os avisos e cena gerada                                                       | Gravada, menos o derivado        |
| Casa aberta                   | Store                      | Um número que muda ao abrir, importar, restaurar ou apagar, e a origem da cena                       | Enquanto a casa está aberta      |
| Histórico                     | Store                      | Passos para desfazer e refazer                                                                       | Sessão                           |
| Seleção                       | Store                      | `Selection` ou `null`                                                                                | Sessão                           |
| Visualização                  | Store, com `view-state.ts` | Modo, ambiente, ocultação e sombras                                                                  | Sessão                           |
| Edição temporária             | Store                      | Valores pendentes do elemento selecionado, um por campo: texto e erro. Itens marcados para confirmar | Até aplicar, descartar ou perder |
| Gravação                      | Store                      | `SaveStatus`                                                                                         | Sessão                           |
| Câmera, paredes ocultas       | Cena                       | —                                                                                                    | Enquanto a casa está aberta      |
| Sob o ponteiro, prévia de cor | Cena                       | —                                                                                                    | Um gesto                         |

## Seleção

| `kind`    | Identidade                         | Vem de                                  |
| --------- | ---------------------------------- | --------------------------------------- |
| `wall`    | `wallId`                           | Topo, marca no chão, ponta livre, lista |
| `face`    | `wallId`, `side`, `roomId \| null` | Face, lista                             |
| `room`    | `roomId`                           | Piso, lista                             |
| `opening` | `openingId`                        | Moldura, vidro, soleira, vão, lista     |

Nenhuma operação remove elementos, e por isso a seleção sobrevive a toda alteração. Ela é limpa ao trocar a casa.

## Ciclo de uma alteração

```text
digitando ─► pendente ─┬─ Aplicar ─► candidato ─┬─► confirmada ─► histórico ─► gravação
                       │                        └─► rejeitada ─► pendente, com o motivo
                       ├─ Descartar ─► valor atual
                       └─ ação que perderia o valor ─► aplicar · descartar · continuar editando
```

| Escolha no aviso   | A ação pedida                                                  |
| ------------------ | -------------------------------------------------------------- |
| Aplicar, aceito    | Acontece. Se era desfazer ou refazer, **não** acontece (EC-44) |
| Aplicar, recusado  | Não acontece. O campo mostra o motivo                          |
| Descartar          | Acontece                                                       |
| Continuar editando | Não acontece                                                   |

Pode haver um valor pendente por campo do elemento selecionado. "Aplicar" no aviso os aplica na ordem do painel, cada um como uma alteração e um passo. No primeiro recusado, para: os já aceitos ficam, os demais continuam pendentes, e a ação pedida não acontece. "Descartar" descarta todos.

Ações que perderiam o valor: trocar ou cancelar a seleção, desfazer, refazer, exportar, importar, restaurar e apagar.

## Passo do histórico

`{ project, appearance, label, cost }`. `cost` é o tamanho em JSON do que o passo não divide com o vizinho. Novo registro descarta o que havia para refazer. Abrir, importar, restaurar e apagar começam um histórico vazio.

## Medidas e confirmação

| Ação                             | Valor    | Origem    | Situação       |
| -------------------------------- | -------- | --------- | -------------- |
| Editar medida ou cota            | Novo     | `user`    | Não confirmada |
| Deslocar parede: as pontas dela  | Novo     | `user`    | Não confirmada |
| Deslocar parede: o que acompanha | Novo     | `derived` | Não confirmada |
| Deslocar parede: o que não muda  | Igual    | Igual     | Igual          |
| Confirmar                        | Igual    | Igual     | Confirmada     |
| Desfazer e refazer               | Do passo | Do passo  | Do passo       |

Cotas nunca recebem `derived`: o formato não aceita.

## Avisos principais

Estende `noticesOf` da SPEC-003. Os textos estão em [ui-editor.md](contracts/ui-editor.md#avisos-de-medidas).

| Aviso                            | Condição                                                               |
| -------------------------------- | ---------------------------------------------------------------------- |
| Diverge, com cota confirmada     | Como hoje: `dimension.divergent` ou `dimension.conflict`               |
| Diverge, com cota não confirmada | Alguma cota não confirmada com `classification: "divergent"`. **Novo** |
| Há medidas não confirmadas       | Como hoje                                                              |
| Medidas confirmadas              | Nenhum dos anteriores, e casa não vazia                                |

## Situação da gravação (`SaveStatus`)

```text
sem mudanças ─► não salva ─► salvando ─► salva ─► não salva …
                                 ├─► falhou ─► (tentar de novo, ou a próxima alteração) ─► salvando
                                 └─► outra aba ─► abrir a de lá · manter esta · exportar

desligada ─► apagar e começar, ou trocar de casa com confirmação ─► sem mudanças ou salva
```

`sem mudanças` é a casa original, ainda não gravada. `desligada` só ocorre depois de abrir a página com um dado danificado e escolher continuar sem salvar: nenhuma alteração a tira desse estado (EC-73). Com `outra aba`, nada é gravado até a pessoa escolher. "Manter esta" grava por cima, por escolha explícita.

## Abertura da página

| Registro no navegador         | O que abre                                                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Não existe                    | Cópia da Fixture F, sem gravar                                                                               |
| Válido                        | A casa gravada                                                                                               |
| Danificado ou de outra versão | Nenhuma casa. Escolhas: baixar os dados guardados, apagar e começar, ou continuar com a gravação `desligada` |
| Não dá para ler               | Cópia da Fixture F, com aviso fixo de que nada será guardado                                                 |

## Constantes

| Constante                                      | Valor                   | Uso             |
| ---------------------------------------------- | ----------------------- | --------------- |
| `MAX_HISTORY_STEPS`                            | 100                     | FR-115          |
| `MAX_HISTORY_CHARACTERS`                       | 16.777.216              | FR-115, SEC-004 |
| `MAX_HOUSE_FILE_BYTES`, `MAX_HOUSE_CHARACTERS` | 4.194.304 e 2.097.152   | SEC-013         |
| `MAX_COLORS`                                   | 5.000                   | SEC-004         |
| Movimento que ainda é clique                   | 5 px, ou 10 px no toque | FR-025          |

São limites de segurança e de uso, e não capacidade comprovada.
