# Contrato: casos de edição e valores esperados

Valores **feitos à mão em 2026-12-13**, antes do código. Não podem ser alterados para acompanhar a saída: se um teste divergir, primeiro se confere a conta, e uma correção aqui precisa de justificativa. As fixtures da
[SPEC-002](../../002-geometry-core/contracts/fixtures.md) e da [SPEC-003](../../003-procedural-3d-rendering/contracts/fixtures.md) são a partida e não mudam.

Medidas em metros, salvo indicação. Toda casa de partida está toda confirmada. "Lado" é o da pessoa, e entre parênteses, o do projeto.

## E1 — Deslocar `middle` 0,10 para o quarto (direita)

| O que           | Conta                                             | Antes | Depois       |
| --------------- | ------------------------------------------------- | ----- | ------------ |
| Sala            | 6,00 × 3,80 − 1,20 × 0,10                         | 22,30 | **22,68 m²** |
| Cozinha         | 6,00 × 2,30                                       | 13,57 | **13,80 m²** |
| Quarto          | 3,90 × 3,50                                       | 14,00 | **13,65 m²** |
| Banheiro        | Não muda                                          | 5,00  | 5,00 m²      |
| Lavanderia      | 1,80 × 2,50                                       | 4,75  | **4,50 m²**  |
| Total           | Soma                                              | 59,62 | **59,63 m²** |
| Perímetros      | 22,00 · 16,60 · 14,80 · 9,00 · 8,60               |       | m            |
| `bath-door`     | 2,55 − 0,10. Continua de 8,50 a 9,20 na casa      | 2,55  | **2,45**     |
| `bedroom-width` | Desenho: 3,90. Declarada: 4,00. Divergência +0,10 | 4,00  | Divergente   |

**Perdem a confirmação**, e só elas: as duas pontas de `middle` (origem usuário), o início de `bedroom-north`, o fim de `living-kitchen` e a posição de `bath-door` (origem derivada). Os cinco ambientes ficam não
confirmados. As posições de `bedroom-door` e `laundry-passage`, que vão com a parede, não mudam.

## E2 — Deslocar `south` 0,20 para fora (direita)

| O que                             | Conta                                                  | Esperado                    |
| --------------------------------- | ------------------------------------------------------ | --------------------------- |
| Sala                              | 5,90 × 4,00 − 1,40 × 0,10. A divisória estica até 1,40 | 23,46 m²                    |
| Quarto                            | 4,00 × 3,70                                            | 14,80 m²                    |
| Demais                            | Não mudam                                              | 13,57, 5,00 e 4,75 m²       |
| `bedroom-door`, `laundry-passage` | O início de `middle` recua 0,20                        | 0,775 e 4,275, derivadas    |
| `bedroom-window`, `bath-window`   | O início de `east` recua 0,20                          | 1,275 e 4,775, derivadas    |
| `kitchen-window`                  | Em `west`, só o **fim** anda                           | 0,475, **ainda confirmada** |
| `front-door`, `living-window`     | Vão com a parede                                       | 0,375 e 3,075, confirmadas  |
| `bedroom-width`                   | Não muda                                               | 4,00, sem divergência       |

## E3 — Deslocar `bath-west` 0,10 para o banheiro (direita)

Banheiro 1,90 × 2,50 = **4,75 m²**. Lavanderia 2,00 × 2,50 = **5,00 m²**. Só mudam as duas pontas da parede: ela desliza sobre as vizinhas.

## E4 — Válidos que contrariam a intenção (SC-019)

| Parede          | Pedido                 | No caminho                                                           | Recusa cita      |
| --------------- | ---------------------- | -------------------------------------------------------------------- | ---------------- |
| `bath-west`     | 1,50 para o banheiro   | Porta do banheiro, de 8,50 a 9,20. A parede iria a 9,45              | `bath-door`      |
| `bath-west`     | 1,60 para a lavanderia | Porta de serviço, de 6,50 a 7,30. A parede iria a 6,35               | `service-door`   |
| `middle`        | 1,60 para o quarto     | Porta de serviço. A parede iria a 7,55                               | `service-door`   |
| `bedroom-north` | 3,20 para o quarto     | Janela do quarto, de 1,00 a 2,50, vem antes da porta, de 0,50 a 1,30 | `bedroom-window` |

Cada um também é entregue direto ao Geometry Core, sem as regras, e **precisa** ser aceito por `validateProject`. É a prova de que a segunda conferência é necessária.

**No limite**: `middle` para o quarto, com 0,50 a face chega a 6,50 e encosta no vão: aceito. Com 0,501, recusado.

## E5 — Outras recusas

| Caso                                                       | Recusa                                                      |
| ---------------------------------------------------------- | ----------------------------------------------------------- |
| `partition` para qualquer lado. Fixture J, `partition`     | `free-end`                                                  |
| Fixture D, `diagonal`                                      | `not-orthogonal`                                            |
| Fixture D, `east` e `north`                                | `not-perpendicular`, cita `diagonal`                        |
| Altura de `south` para 2,00                                | Não cabem `front-door` e `living-window`, que chegam a 2,10 |
| `bedroom-door` com largura de 3,20, do início em 0,575     | Invade o encontro com `bedroom-north`, em 3,60              |
| `living-window` com distância do chão de 1,60              | Chega a 2,80, acima de 2,70                                 |
| `bedroom-door` levada ao trecho entre cozinha e lavanderia | Trocaria os ambientes que liga (P-26)                       |
| Nome vazio e nome só com espaços                           | Nome inválido                                               |

## E6 — Operações simples na Fixture F

| Alteração                                        | Conta                                                                                        | Esperado                                                               |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Altura de `middle`: 3,00                         | Trecho do quarto: 3,50 × 3,00                                                                | 10,50 m² brutos. Áreas úteis iguais                                    |
| Espessura de `middle`: 0,15                      | Sala 5,875 × 3,80 − 0,12. Cozinha 5,875 × 2,30. Quarto 3,975 × 3,50. Lavanderia 1,875 × 2,50 | 22,205 · 13,5125 · 13,9125 · 4,6875 m². Cota: 3,975, diverge em +0,025 |
| Espessura de `middle`: 0,12                      | 4,00 − 0,01                                                                                  | Cota: 3,99, **compatível**, e a espessura não confirmada (EC-34)       |
| `bedroom-door`: largura 0,90                     | 0,90 × 2,10                                                                                  | Vão de 1,89 m². Posição 0,575, **confirmada**. De 0,50 a 1,40 na casa  |
| `bedroom-width`: de 4,00 para 4,05, depois do E1 | 4,05 − 3,90                                                                                  | Diverge em +0,15, não confirmada, **e continua no aviso principal**    |

## E7 — Deslocar a parede em outras casas, 0,20

| Fixture e parede                 | Conta                                     | Esperado         |
| -------------------------------- | ----------------------------------------- | ---------------- |
| A, `east` para fora              | 4,20 × 5,00                               | 21,00 m²         |
| B, `shared` para a direita       | 3,20 × 4,00 e 2,30 × 4,00                 | 12,80 e 9,20 m²  |
| C (em L), `inner-east` para fora | 16,00 + 0,20 × 2,00                       | 16,40 m²         |
| D, `south` para fora             | 24,00 + 0,20 × 5,00                       | 25,00 m²         |
| H, `south` para fora             | 14,00 + 0,20 × 3,50 e 10,00 + 0,20 × 2,50 | 14,70 e 10,50 m² |

## E8 — Distâncias livres e posição pelo canto, Fixture F

| Parede          | Voltada para                  | Até                                   | Distância   |
| --------------- | ----------------------------- | ------------------------------------- | ----------- |
| `middle`        | Quarto                        | `east`                                | 4,00        |
| `middle`        | Lavanderia                    | `bath-west`                           | 1,90        |
| `middle`        | Sala, Cozinha                 | `west`                                | 5,90        |
| `south`         | Sala                          | `north`, através da cozinha integrada | 6,10        |
| `south`         | Quarto                        | `bedroom-north`                       | 3,50        |
| `bedroom-north` | Lavanderia, Banheiro          | `north`                               | 2,50        |
| `partition`     | Sala, lado esquerdo e direito | `west` e `middle`                     | 1,50 e 4,30 |

| Abertura          | Canto com       | Distância | Abertura         | Canto com       | Distância |
| ----------------- | --------------- | --------- | ---------------- | --------------- | --------- |
| `front-door`      | `west`          | 0,30      | `bath-door`      | `bath-west`     | 0,50      |
| `living-window`   | `partition`     | 1,40      | `service-door`   | `bath-west`     | 0,60      |
| `bedroom-door`    | `south`         | 0,50      | `bedroom-window` | `south`         | 1,00      |
| `laundry-passage` | `bedroom-north` | 0,40      | `bath-window`    | `bedroom-north` | 0,90      |
| `kitchen-window`  | `north`         | 0,40      |                  |                 |           |

## E9 — Confirmar posição, na tela "Revisar posição" (SC-024)

**Uma parede**: depois do E1, a lista de `middle`:

| Item                      | Compartilhada com | Começa         | Distâncias mostradas                                |
| ------------------------- | ----------------- | -------------- | --------------------------------------------------- |
| Início de `middle`        | `south`           | **Desmarcado** | `middle`: quarto 3,90. `south`: quarto 3,50         |
| Fim de `middle`           | `north`           | **Desmarcado** | `middle`: lavanderia 1,80. `north`: lavanderia 2,50 |
| Início de `bedroom-north` | `middle`          | **Desmarcado** | `bedroom-north`: quarto 3,50. `middle`: quarto 3,90 |
| Fim de `living-kitchen`   | —                 | Marcado        | `middle`: sala 6,00                                 |
| Posição de `bath-door`    | —                 | Marcado        | 0,50 do canto com `bath-west`                       |

Nenhuma outra parede tem outra ponta pendente, e por isso não há aviso adicional. Confirmar só os marcados deixa três pendências e os cinco ambientes não confirmados. Marcar e confirmar todos devolve "confirmado" aos cinco, mas a cota continua divergente.

**Ponta já confirmada**: depois do E1, confirmar só o início de `bedroom-north`. A lista de `middle` passa a ter quatro itens, e a posição de `bath-door` **continua** nela.

**Duas paredes**: depois do E1, deslocar `bedroom-north` 0,10 para cima (esquerda), gravar e ler. A lista de `middle` é igual à de antes de gravar, com os mesmos cinco itens. O início de `bedroom-north` agora mostra quarto 3,60 e quarto 3,90, e traz o aviso, porque o
fim dessa parede também está pendente. Confirmar todos os itens de `middle` deixa pendentes o fim de `bedroom-north` e o início de `bath-west`.

**Desatualizada**: montar a lista, desfazer o segundo deslocamento e confirmar a lista antiga. Recusa tudo, porque o início de `bedroom-north` mudou.

## E12 — Altura em todas as paredes, Fixture F

| Partida                          | Pedido | Mudam  | Esperado                                                                                                         |
| -------------------------------- | ------ | ------ | ---------------------------------------------------------------------------------------------------------------- |
| Todas com 2,70                   | 3,00   | 8 de 8 | Áreas úteis iguais. Trecho do quarto em `middle`: 3,50 × 3,00 = 10,50 m² brutos. As oito alturas não confirmadas |
| `middle` com 3,00 **confirmada** | 3,00   | 7 de 8 | Intervalo de 2,70 a 3,00. `middle` continua confirmada                                                           |
| Todas com 2,70                   | 2,70   | 0      | Ação indisponível e nenhum passo                                                                                 |
| Todas com 2,70                   | 2,00   | 0      | Recusada inteira. As nove aberturas chegam a 2,10. Cita três e mais seis                                         |

## E13 — Prévia do deslocamento

Distâncias livres da parede deslocada, antes e depois, sem nenhuma mudança no projeto:

| Deslocamento                          | Antes → depois                                                                    |
| ------------------------------------- | --------------------------------------------------------------------------------- |
| E1: `middle`, 0,10 para o quarto      | Quarto 4,00 → 3,90. Lavanderia 1,90 → 1,80. Sala 5,90 → 6,00. Cozinha 5,90 → 6,00 |
| E2: `south`, 0,20 para fora           | Quarto 3,50 → 3,70. Sala, até `north`: 6,10 → 6,30                                |
| E3: `bath-west`, 0,10 para o banheiro | Banheiro 2,00 → 1,90. Lavanderia 1,90 → 2,00                                      |
| Os quatro de E4                       | A mesma recusa de aplicar, e nenhuma distância                                    |

## E10 — Cores

- `middle`, lado do quarto, `#c3d9e8`, e lado da sala, `#f2cdb4`. Nenhuma medida muda. O lado da lavanderia e o da cozinha continuam no padrão.
- Pintar o quarto: os quatro trechos que ele cita, em um passo.
- `south`, lado da sala: os dois pedaços, separados pela divisória, com a mesma cor.
- Depois do E1, e de inverter `middle`, cada cor continua voltada para o mesmo ambiente.

## E11 — Histórico

- 100 alterações na Fixture F: desfazer 100 vezes devolve o início. Refazer 100, o fim.
- 101: desfazer 100 vezes devolve o estado **depois da primeira**.
- Teto de caracteres: com um limite de teste menor, saem só os passos mais antigos, e o total fica dentro dele.
