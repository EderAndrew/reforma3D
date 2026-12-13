# Contrato: fixtures gráficas e valores esperados

Valores **feitos à mão em 2026-12-13**, antes do código. Não podem ser alterados para acompanhar a saída: se um teste divergir, primeiro se confere a conta, e uma correção aqui precisa de
justificativa. As fixtures da SPEC-002 são reutilizadas com seus próprios [valores](../../002-geometry-core/contracts/fixtures.md).

Coordenadas em mm, no eixo. Altura de 2.700 mm e base zero, salvo indicação. Todas fictícias.

## Fixture F na cena

| O que                        | Conta                                                                           | Esperado             |
| ---------------------------- | ------------------------------------------------------------------------------- | -------------------- |
| Região das paredes em planta | 10,30 × 6,40 − 59,62                                                            | 6,30 m²              |
| Volume sem vãos              | 6,30 × 2,70                                                                     | 17,0100 m³           |
| Vãos em paredes de 0,15 m    | (1,89 + 2,40 + 1,20 + 1,68 + 1,80 + 0,36) × 0,15 = 9,33 × 0,15                  | 1,3995 m³            |
| Vãos em paredes de 0,10 m    | (1,68 + 1,89 + 1,47) × 0,10 = 5,04 × 0,10                                       | 0,5040 m³            |
| **Volume das paredes**       | 17,0100 − 1,3995 − 0,5040                                                       | **15,1065 m³**       |
| Soleiras                     | 0,90 × 0,15 + 0,80 × 0,15 + (0,80 + 0,90 + 0,70) × 0,10 = 0,135 + 0,120 + 0,240 | 0,495 m², em 5       |
| Molduras e vidros            | 4 portas e 4 janelas. 1 passagem sem nada                                       | 8 molduras, 4 vidros |
| Paredes externas             | `south`, `east`, `north`, `west`                                                | 4 de 8               |
| Ocultas ao abrir             | Câmera a −45°, entre a direita e a frente                                       | `south` e `east`     |

## M — Junção em cruz (`crossingWalls`)

`a`: (−2000; 0) a (2000; 0), 150. `b`: (0; −2000) a (0; 2000), 100.

| O que            | Conta                                                           | Esperado                 |
| ---------------- | --------------------------------------------------------------- | ------------------------ |
| Corpos           | `a` é mais grossa e fica com o miolo                            | `a` com 1, `b` com 2     |
| Área dos corpos  | 4,00 × 0,15. 2 × (2,00 − 0,075) × 0,10                          | 0,600 m² e 2 × 0,1925 m² |
| Região em planta | 0,600 + 0,385. Confere com 0,60 + 0,40 − 0,015                  | 0,985 m²                 |
| Volume           | 0,985 × 2,70                                                    | 2,6595 m³                |
| Superfícies      | Faces 2 × 3,90 + 2 × 3,85, pontas 2 × 0,15 + 2 × 0,10 = 16,00 m | 43,20 m²                 |

## N — Alturas diferentes em um T

Passante `host`: (0; 0) a (4000; 0), 150. Ramo `branch`: (2000; 0) a (2000; 2000), 100. O ramo mede 2,000 − 0,075 = 1,925 m.

| Caso                | Alturas                    | Parte exposta                           | Volume                                   |
| ------------------- | -------------------------- | --------------------------------------- | ---------------------------------------- |
| `lowHostTallBranch` | `host` 1,00, `branch` 2,70 | No ramo: 0,10 × (2,70 − 1,00) = 0,17 m² | 0,60 × 1,00 + 0,1925 × 2,70 = 1,11975 m³ |
| `tallHostLowBranch` | `host` 2,70, `branch` 1,00 | No passante: 0,10 × 1,70 = 0,17 m²      | 0,60 × 2,70 + 0,1925 × 1,00 = 1,8125 m³  |

## O — Base elevada (`raisedWall`)

(0; 0) a (3000; 0), 150, base 500, altura 1.000. Janela: posição 1000, largura 600, altura 400, elevação 300.

| O que               | Conta                            | Esperado           |
| ------------------- | -------------------------------- | ------------------ |
| Elevações           | 0,50 e 0,50 + 1,00               | De 0,50 a 1,50 m   |
| Janela              | 0,50 + 0,30 e + 0,40             | De 0,80 a 1,20 m   |
| Superfície de baixo | 3,00 × 0,15                      | 0,45 m², desenhada |
| Volume              | 0,45 × 1,00 − 0,60 × 0,40 × 0,15 | 0,414 m³           |

## P — Medida não confirmada (`unconfirmedRoom`)

Como a Fixture A, de 4,00 × 5,00 m internos e paredes de 150, com a **espessura de uma parede** inferida e não confirmada, com o mesmo valor. Esperado: situação `ready`, `hasUnconfirmed` verdadeiro, `hasInconsistency` falso, área de
20,00 m² com `isConfirmed` falso e desenho idêntico ao da versão confirmada.

## Q — Aberturas empilhadas e de altura total (`stackedOpenings`)

(0; 0) a (4000; 0), 150. `lower`: janela em 1000, 1000 × 800, elevação 200. `upper`: janela em 1000, 1000 × 600, elevação 1600. `full`: passagem em 2500, 800 × 2700.

| O que               | Conta                      | Esperado                |
| ------------------- | -------------------------- | ----------------------- |
| Faixa entre janelas | De 0,20 + 0,80 a 1,60      | Parede de 1,00 a 1,60 m |
| Líquida por face    | 10,80 − 0,80 − 0,60 − 2,16 | 7,24 m²                 |
| Volume              | 7,24 × 0,15                | 1,086 m³                |
| Topo                | (4,00 − 0,80) × 0,15       | 0,48 m², em 2 partes    |
