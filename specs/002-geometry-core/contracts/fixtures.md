# Contrato: fixtures e resultados esperados

Valores **calculados à mão em 2026-12-12**, antes da implementação. O código não pode alterá-los. Se um teste
divergir, primeiro se confere a conta. Uma correção aqui precisa de justificativa registrada.

Coordenadas em milímetros, no **eixo** das paredes. Todas as paredes têm 2.700 mm de altura. As fixtures A a E, G a L e
suas contas estão no [FR-130 da spec](../spec.md). Este documento detalha a F.

## Fixture F — residência de referência

Casa fictícia de um pavimento, com 10,00 × 6,10 m internos, do lado de dentro das paredes externas.

```text
y=6100 ┌──────────────────────┬─────────┬───────────┐
       │ Cozinha              │ Lavand. │ Banheiro  │
       │ 5,90 × 2,30      passagem 1,90 │ 2,00×2,50 │
y=3800 ├┄┄┄┄ limite virtual ┄┄┤  × 2,50 │           │
       │                      ├─────────┴──porta────┤  y=3500 a 3600
       │ Sala de estar        │ Quarto              │
       │ 5,90 × 3,80        porta 4,00 × 3,50       │
       │       ┃ divisória    │                     │
y=0    └─porta─┸──────────────┴─────────────────────┘
      x=0                   5900                 10000
```

### Paredes

| Id              | Início        | Fim           | Espessura | Papel                              |
| --------------- | ------------- | ------------- | --------- | ---------------------------------- |
| `south`         | (−75; −75)    | (10075; −75)  | 150       | Externa                            |
| `east`          | (10075; −75)  | (10075; 6175) | 150       | Externa                            |
| `north`         | (10075; 6175) | (−75; 6175)   | 150       | Externa                            |
| `west`          | (−75; 6175)   | (−75; −75)    | 150       | Externa                            |
| `middle`        | (5950; −75)   | (5950; 6175)  | 100       | Compartilhada por quatro ambientes |
| `bedroom-north` | (5950; 3550)  | (10075; 3550) | 100       | Interna                            |
| `bath-west`     | (7950; 3550)  | (7950; 6175)  | 100       | Interna                            |
| `partition`     | (1550; −75)   | (1550; 1200)  | 100       | Divisória parcial                  |

**Limite virtual** `living-kitchen`: de (−75; 3800) a (5950; 3800), entre `living` e `kitchen`.

### Aberturas

| Id                | Tipo     | Parede          | Posição | Largura | Altura | Elevação | Área    |
| ----------------- | -------- | --------------- | ------- | ------- | ------ | -------- | ------- |
| `front-door`      | Porta    | `south`         | 375     | 900     | 2100   | 0        | 1,89 m² |
| `living-window`   | Janela   | `south`         | 3075    | 2000    | 1200   | 900      | 2,40 m² |
| `bedroom-door`    | Porta    | `middle`        | 575     | 800     | 2100   | 0        | 1,68 m² |
| `laundry-passage` | Passagem | `middle`        | 4075    | 900     | 2100   | 0        | 1,89 m² |
| `kitchen-window`  | Janela   | `west`          | 475     | 1200    | 1000   | 1100     | 1,20 m² |
| `bath-door`       | Porta    | `bedroom-north` | 2550    | 700     | 2100   | 0        | 1,47 m² |
| `service-door`    | Porta    | `north`         | 2775    | 800     | 2100   | 0        | 1,68 m² |
| `bedroom-window`  | Janela   | `east`          | 1075    | 1500    | 1200   | 900      | 1,80 m² |
| `bath-window`     | Janela   | `east`          | 4575    | 600     | 600    | 1500     | 0,36 m² |

Total: 4 portas, 4 janelas e 1 passagem.

### Resultados por ambiente

| Ambiente   | Conta da área             | Área         | Perímetro | Parcela virtual | Bruta         | Aberturas    | Líquida       |
| ---------- | ------------------------- | ------------ | --------- | --------------- | ------------- | ------------ | ------------- |
| Sala       | 5,90 × 3,80 − 1,20 × 0,10 | 22,30 m²     | 21,80 m   | 5,90 m          | 42,93 m²      | 5,97 m²      | 36,96 m²      |
| Cozinha    | 5,90 × 2,30               | 13,57 m²     | 16,40 m   | 5,90 m          | 28,35 m²      | 3,09 m²      | 25,26 m²      |
| Quarto     | 4,00 × 3,50               | 14,00 m²     | 15,00 m   | 0               | 40,50 m²      | 4,95 m²      | 35,55 m²      |
| Banheiro   | 2,00 × 2,50               | 5,00 m²      | 9,00 m    | 0               | 24,30 m²      | 1,83 m²      | 22,47 m²      |
| Lavanderia | 1,90 × 2,50               | 4,75 m²      | 8,80 m    | 0               | 23,76 m²      | 3,57 m²      | 20,19 m²      |
| **Total**  |                           | **59,62 m²** |           |                 | **159,84 m²** | **19,41 m²** | **140,43 m²** |

Contas do perímetro:

- **Sala**: 2 × (5,90 + 3,80) = 19,40. A divisória tira 0,10 na junção e acrescenta 1,20 + 1,20 + 0,10 = 2,50. Total
  21,80, com 15,90 de parede.
- **Cozinha**: 2 × (5,90 + 2,30) = 16,40, com 10,50 de parede.

A bruta é a parte com parede × 2,70. Cada abertura interna aparece nos dois ambientes que ela liga. Por isso, a soma da
coluna é maior que a área dos vãos.

| Ambiente   | Aberturas descontadas     |
| ---------- | ------------------------- |
| Sala       | 1,89 + 2,40 + 1,68 = 5,97 |
| Cozinha    | 1,20 + 1,89 = 3,09        |
| Quarto     | 1,68 + 1,47 + 1,80 = 4,95 |
| Banheiro   | 1,47 + 0,36 = 1,83        |
| Lavanderia | 1,89 + 1,68 = 3,57        |

**Divisória**: cada face 1,20 × 2,70 = 3,24 m². Ponta livre 0,10 × 2,70 = 0,27 m². Já incluídas na bruta da sala.

**Cota de referência**: largura do quarto, entre `middle` (direita) e `east` (esquerda), 4.000 mm confirmados e sem
divergência.

## Fixture G — projetos inválidos

Um caso por linha. Cada um parte de uma fixture válida e muda só o necessário.

| Caso                                       | Erro esperado                                   |
| ------------------------------------------ | ----------------------------------------------- |
| Parede de comprimento zero                 | `wall.too_short`                                |
| Duas paredes iguais                        | `wall.duplicate`                                |
| Polígono autointersectante, nas primitivas | `polygon.self_intersecting`                     |
| Dois ambientes com as mesmas faces         | `room.overlap`                                  |
| Abertura além da parede                    | `opening.out_of_bounds`                         |
| Aberturas sobrepostas                      | `opening.overlap`                               |
| Identificador repetido                     | `entity.duplicate_id`, com todas as ocorrências |
| Abertura em parede inexistente             | `reference.not_found`                           |
| `NaN` em memória e `1e999` no texto        | `number.not_finite`                             |
| `schemaVersion: 2`                         | `schema.unsupported_version`                    |
| 201 paredes                                | `limit.exceeded`                                |
| Limite virtual sobre parede                | `virtual_boundary.overlaps_wall`                |
| Abertura associada a limite virtual        | `opening.virtual_boundary_host`                 |
| Ambiente aberto sem limite virtual         | `room.boundary_open`                            |
| Cota com parede inexistente                | `reference.not_found`                           |
| Parede isolada dentro de ambiente          | `room.hole_unsupported`                         |
| Pilar isolado dentro de ambiente           | `room.hole_unsupported`                         |
| Abertura de tipo desconhecido              | `schema.invalid_value`                          |
| Porta com elevação de 1,00 m               | `opening.elevation_not_zero`                    |
| Passagem com elevação de 1,00 m            | `opening.elevation_not_zero`                    |
