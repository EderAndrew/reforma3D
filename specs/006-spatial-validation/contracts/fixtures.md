# Contract: Fixtures e valores esperados

> **Regra (V-03).** Os valores foram **feitos à mão**, pelas medidas da Casa F e do catálogo, e não mudam para acompanhar o código. Um protótipo descartável, escrito à parte, chegou aos mesmos números nos casos marcados com ●. Divergência na implementação é defeito a investigar.

Posição é o centro, em mm. `g` é o giro, `z` a elevação. Sem outra indicação: Casa F, `g` 0, `z` 0 e medidas padrão do catálogo. Medidas entre parênteses são largura × profundidade × altura. "Nada" quer dizer nenhum resultado.

**Casa F, o que importa aqui**: sala `x` 0 a 5900, `y` 0 a 3800. Cozinha `y` 3800 a 6100. Quarto `x` 6000 a 10000, `y` 0 a 3500. Parede `middle` `x` 5900 a 6000. Divisória `partition` `x` 1500 a 1600, até `y` 1200. Paredes de 2700 de altura. Porta do quarto em `middle`, `y` 500 a 1300, até 2100. Passagem da lavanderia em `middle`, `y` 4000 a 4900, até 2100. Janela da sala em `south`, `x` 3000 a 5000, altura de 900 a 2100.

## B. Contato e sobreposição (SC-002)

Dois armários (800 × 550 × 850), o primeiro em (2500, 1900) e o segundo em (3300 + folga, 1900). Repetir com o par girado em 45°, 90° e 359°, com o deslocamento no sentido da largura, e na vertical, com o segundo em cima.

| Folga (mm)     | Relação    | Resultado                                |
| -------------- | ---------- | ---------------------------------------- |
| 1,1            | separados  | Nada ●                                   |
| 1; 0,9; 0,5; 0 | encostados | Nada ●                                   |
| −0,5; −0,9; −1 | encostados | Nada ●                                   |
| −1,1           | colisão    | K-01, afastar 1,1 ●                      |
| −300           | colisão    | K-01, afastar 300, altura em comum 850 ● |

O valor exato de 1 mm só é exigido em 0°, 90° e na vertical (SC-002).

## A, C. Separados e girados

| Caso                                                                                | Esperado                                                                   |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Duas cômodas (1000 × 450) a 45°, com os centros a 500 mm no sentido da profundidade | Nada: 50 mm livres, embora as caixas alinhadas se cruzem ●                 |
| Dois sofás iguais em (3000, 1900)                                                   | Um K-01, afastar 900, altura em comum 850 ●                                |
| `sameType`                                                                          | Zero K-01 e zero K-04                                                      |
| `overlapping`                                                                       | 3 K-01 e 3 K-03. Sofá e mesa de centro: afastar 650 ●, altura em comum 400 |

## D, I. Verticais e intencionais

| Caso                                                                   | Esperado                                                                |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Rack e televisão em (3000, 300), `g` 180, televisão com `z` 550        | Nada. Encostada no rack ●                                               |
| A mesma, com `z` 400                                                   | K-01, afastar 265 ●, altura em comum 150                                |
| `stacked`                                                              | Só um K-11, do quadro, com 1200 até o chão. A planta encosta na mesa    |
| Mesa em (3000, 1900) e cadeira em (3000, `y`), `y` = 2500, 2300 e 2100 | Nada. No painel: em parte no espaço da mesa, sem partes que se cruzam ● |
| A mesma, `y` = 2050: o encosto entra no tampo                          | K-01, afastar 500 ●, altura em comum 750                                |
| Guarda-roupa (2000 × 550 × 2750) em (8000, 300), `g` 180               | K-10, topo 2750, parede 2700                                            |
| Os casos da "Regra do tapete" da spec, um a um                         | O resultado da tabela da spec                                           |

## E. Paredes

| Caso                                                                                                             | Esperado                                           |
| ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `throughWalls`: sofá em (5950, 2000)                                                                             | K-04, `middle` 1050. Ocupa sala e quarto ●         |
| Armário em (350, 2000)                                                                                           | K-04, `west` 50. Sem K-08: está dentro da parede ● |
| Armário em (5550, 2500)                                                                                          | K-04, `middle` 50 ●                                |
| Armário em (1150, 700)                                                                                           | K-04, `partition` 50 ●                             |
| Armário em (1550, 1300), em volta da ponta da divisória                                                          | K-04, `partition` 175 ●                            |
| Armário em (350, 5875), no canto                                                                                 | **Um** K-04, `north` 50 e `west` 50 ●              |
| Armário em (400, 2000)                                                                                           | Nada. Encostado em `west` ●                        |
| Quadro em (5950, 900), `z` 2200, na verga da porta                                                               | K-04, `middle` 350. Sem K-05 ●                     |
| Casa só com uma parede de (0, 0) a (3000, 3000), 100 mm; armário a 45°, de costas, com o centro a 275 mm do eixo | K-04, 50. Sem K-08 nem K-09 (`no-rooms`) ●         |
| O mesmo, com o centro a 325 mm do eixo                                                                           | Nada. Encostado ●                                  |
| Parede de base 1000 e armário (850 de altura) embaixo                                                            | Nada                                               |

## F. Vãos

| Caso                                                        | Esperado                                                             |
| ----------------------------------------------------------- | -------------------------------------------------------------------- |
| Cômoda (1000 × 500) em (5950, 1050), `g` 180                | K-05 em parte, livre 300. Sem K-04 ●                                 |
| Cômoda (1000 × 450) em (5950, 1225), `g` 180                | K-05 em parte, livre 500, **e** K-04, `middle` 150 ●                 |
| Mesas de centro (1000 × 450) em (5950, 4225) e (5950, 4675) | **Um** K-05 por inteiro, livre 0, com as duas ●                      |
| Tapete (2000 × 800) em (5950, 4450)                         | Só K-12. Sem K-05                                                    |
| O mesmo, com `z` 200                                        | K-05 em parte, livre 50 ●, e K-11, a 200 do chão: nada encosta nele  |
| Sofá em (4000, 450), sob o peitoril                         | Nada ●                                                               |
| Armário em (4000, 225), `g` 180, `z` 900                    | K-06, largura ocupada 800, altura 850. Sem K-11: encosta no peitoril |
| Armário em (6325, 900), `g` 90. Porta do quarto selecionada | Quarto: 50, pelo armário. Sala: 4300, pela divisória                 |
| O mesmo, com 600 mm pedidos                                 | **Um** K-07, do lado do quarto, 50 e 600                             |

## G, H. Limites

| Caso                                                                                                                                        | Esperado                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Sofá em (4000, −150), atravessando a parede externa                                                                                         | K-04, `south` 450, e K-08 ●                                                                |
| `outsideRooms`                                                                                                                              | K-04 no primeiro (`middle` 600 ●) e K-09 nos outros dois                                   |
| Casa em L: ambiente (0,0) (4000,0) (4000,2000) (2000,2000) (2000,4000) (0,4000), paredes de 150. Sofá (2800 × 500) em (2100, 2100), `g` 315 | K-08, com os quatro cantos dentro do ambiente, e K-04 com as duas paredes da reentrância ● |
| Sofá em (3000, 3800), sobre o limite entre sala e cozinha                                                                                   | Nada. Ocupa as duas                                                                        |

## Distâncias (US-006)

Sofá em (3000, 1900), `g` 0:

| Lado     | Distância | Obstáculo                                       |
| -------- | --------- | ----------------------------------------------- |
| Frente   | 1450      | Parede `south`                                  |
| Trás     | 3750      | Parede `north`, passando pelo limite virtual    |
| Direita  | 1900      | Parede `middle`                                 |
| Esquerda | 2000      | Parede `west`: a divisória acaba antes da faixa |

## J. Casa mobiliada

`furnishedHouse`: zero conflitos, zero atenções e **uma** informação: K-11 do quadro (`objeto-8`), a 1200 do chão. Ele está a 5 mm da parede, e por isso não conta como encostado. As fixtures das specs anteriores não mudam.

## K. Desempenho

| Caso | Conteúdo                                                   |
| ---- | ---------------------------------------------------------- |
| K1   | 200 objetos dentro da Casa F, em grade, com giros variados |
| K2   | 200 coincidentes sobre uma parede da Casa F                |
| K3   | 200 coincidentes numa malha de 200 paredes com 200 vãos    |
| K4   | 200 coincidentes sobre um muro com 200 vãos                |
| K5   | 200 coincidentes na grade de 1.000 junções                 |

`atLimit` não serve ao K1: os 200 objetos dela ficam espalhados fora da casa. É usada só no custo de tela.

## L. Hostis

Identidades iguais entre objeto, parede e vão; coordenadas junto a ±100.000; nomes com marcação ou que imitam avisos; corpo de parede não convexo (R-03); falha simulada de `shapeOf` em um objeto (K-02 e `incomplete`) e da análise inteira. Os arquivos inválidos da SPEC-005 continuam recusados antes da análise.

## Propriedades geradas

Simetria; ausência de repetição; independência da ordem; mover e girar a casa inteira sem mudar categoria, fora da faixa de 0,01 mm do NFR-003; partes nunca acusam o que os volumes descartam; a soma das áreas das peças é a do contorno; e "quanto afastar" de fato separa, e 0,1 mm a menos na mesma direção não separa.
