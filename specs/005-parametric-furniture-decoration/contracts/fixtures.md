# Fixtures da SPEC-005

Valores esperados feitos à mão antes do código. Como nas SPECs 002 a 004, **nunca** são mudados para acompanhar a saída do código: uma diferença é defeito do código ou da fixture, decidido com o responsável. Todas as fixtures anteriores, inclusive a F, ficam sem mudança.

Os objetos ficam em `@repo/furniture/fixtures` como dados puros (lista de objetos e o que se espera deles), sem importar o editor. As casas usadas são públicas do Geometry Core: a Fixture A (`@repo/geometry/fixtures/rooms`, `rectangularRoom`) e a Casa F (`@repo/geometry/fixtures/reference-house`).

Convenções: mm; ponto `(x, y)` da planta; cantos na ordem frente-esquerda, frente-direita, trás-direita, trás-esquerda; tolerância 0 nos múltiplos de 90° e 10⁻⁶ mm nos demais giros.

## Polígonos internos usados (feitos à mão a partir das fixtures)

| Casa | Ambiente   | Polígono interno                                                                    |
| ---- | ---------- | ----------------------------------------------------------------------------------- |
| A    | `room`     | Retângulo de (0, 0) a (4000, 5000)                                                  |
| F    | `living`   | De (0, 0) a (5900, 3800), menos a ponta da divisória, de x 1500 a 1600 e y 0 a 1200 |
| F    | `kitchen`  | De (0, 3800) a (5900, 6100)                                                         |
| F    | `bedroom`  | De (6000, 0) a (10000, 3500)                                                        |
| F    | `bathroom` | De (8000, 3600) a (10000, 6100)                                                     |
| F    | `laundry`  | De (6000, 3600) a (7900, 6100)                                                      |

## O1 — Sofá padrão na Fixture A

Objeto: `sofa`, L 2000, P 900, A 850, elevação 0, centro `C = (2000, 2500)`.

### Cantos por giro

| Giro | Frente                | Frente-esquerda            | Frente-direita             | Trás-direita               | Trás-esquerda             |
| ---- | --------------------- | -------------------------- | -------------------------- | -------------------------- | ------------------------- |
| 0°   | (0, −1)               | (1000, 2050)               | (3000, 2050)               | (3000, 2950)               | (1000, 2950)              |
| 90°  | (1, 0)                | (2450, 1500)               | (2450, 3500)               | (1550, 3500)               | (1550, 1500)              |
| 180° | (0, 1)                | (3000, 2950)               | (1000, 2950)               | (1000, 2050)               | (3000, 2050)              |
| 270° | (−1, 0)               | (1550, 3500)               | (1550, 1500)               | (2450, 1500)               | (2450, 3500)              |
| 45°  | (0,707107; −0,707107) | (1611,091270; 1474,695167) | (3025,304833; 2888,908730) | (2388,908730; 3525,304833) | (974,695167; 2111,091270) |

Base 0, topo 850 em todos. Ambiente de referência: `room`.

### Medidas (P-08)

| Giro | Mudança                                                                       | Centro depois                                                 |
| ---- | ----------------------------------------------------------------------------- | ------------------------------------------------------------- |
| 0°   | Largura 2000 → 2400                                                           | (2000, 2500)                                                  |
| 0°   | Profundidade 900 → 1000                                                       | (2000, 2450)                                                  |
| 90°  | Profundidade 900 → 1000                                                       | (2050, 2500)                                                  |
| 45°  | Profundidade 900 → 1000                                                       | (2035,355339; 2464,644661)                                    |
| 0°   | Altura 850 → 1000                                                             | (2000, 2500), base 0, topo 1000                               |
| 0°   | Restaurar, de L 2400, P 1000, A 1000 (todas "informada"), centro (2000, 2450) | (2000, 2500), L 2000, P 900, A 850, todas "catálogo"          |
| 0°   | Largura 2000 → 2000 com origem "catálogo"                                     | Centro igual, origem da largura "informada", um passo (EC-56) |

### Cópia (P-13): centro da cópia

| Giro | Centro da cópia            |
| ---- | -------------------------- |
| 0°   | (4100, 2500)               |
| 90°  | (2000, 4600)               |
| 180° | (−100, 2500)               |
| 270° | (2000, 400)                |
| 45°  | (3484,924240; 3984,924240) |

### Mover (P-09)

| Giro | Direção e passo | Centro depois |
| ---- | --------------- | ------------- |
| 0°   | Frente, 100     | (2000, 2400)  |
| 0°   | Trás, 100       | (2000, 2600)  |
| 0°   | Direita, 10     | (2010, 2500)  |
| 0°   | Esquerda, 10    | (1990, 2500)  |
| 90°  | Frente, 100     | (2100, 2500)  |
| 90°  | Direita, 100    | (2000, 2600)  |
| 270° | Direita, 100    | (2000, 2400)  |

### Giro (P-07)

| Antes | Pedido           | Depois          |
| ----- | ---------------- | --------------- |
| 0     | Girar à esquerda | 90              |
| 0     | Girar à direita  | 270             |
| 300   | Girar à esquerda | 30              |
| 0     | 370              | 10              |
| 0     | −90              | 270             |
| 0     | 720              | 0               |
| 0     | 360              | 0               |
| 0     | 45,5             | `invalid-value` |
| 90    | 90               | `unchanged`     |

## O2 — Ambiente de referência

| Casa | Ponto        | Esperado  | Por quê                                                            |
| ---- | ------------ | --------- | ------------------------------------------------------------------ |
| A    | (2000, 2500) | `room`    | Dentro                                                             |
| A    | (4000, 2500) | `room`    | Na borda                                                           |
| A    | (4075, 2500) | `null`    | Dentro da parede leste                                             |
| A    | (−10, −10)   | `null`    | Fora da casa                                                       |
| F    | (3000, 3800) | `kitchen` | No limite virtual, borda dos dois; `kitchen` vem antes de `living` |
| F    | (1550, 600)  | `null`    | Dentro da divisória                                                |
| F    | (5950, 2000) | `null`    | Dentro da parede do meio                                           |
| F    | (7000, 4000) | `laundry` | Dentro                                                             |

**Ponto de inserção**: em cada ambiente de A e F, `insertionPointOf` é igual a `innermostPoint` do polígono interno, está dentro dele (`locatePoint` = `inside`) e fica a pelo menos a distância esperada menos 10 mm dos lados: A `room`, 2000; F `kitchen`, 1150; F `bedroom`, 1750; F `bathroom`, 1000; F `laundry`, 950. Em `living`, que tem a ponta da divisória, o ponto está dentro e fora da ponta (V-04).

## O3 — Limites e envelope

| Caso                                             | Esperado                                                             |
| ------------------------------------------------ | -------------------------------------------------------------------- |
| Sofá largura 799 / 800 / 4000 / 4001             | recusa / aceita / aceita / recusa (`out-of-range`, faixa 800 a 4000) |
| Tapete altura 4 / 5                              | recusa / aceita                                                      |
| Qualquer medida 0, −1, `NaN`, `Infinity`, 2000,5 | recusa                                                               |
| Televisão elevação 550, altura 720               | topo 1270                                                            |
| Televisão elevação 9280 / 9281, altura 720       | aceita / `top-too-high`                                              |
| Guarda-roupa altura 2800, elevação 7200 / 7201   | aceita / `top-too-high`                                              |
| Elevação −1                                      | recusa                                                               |
| Sofá 0°, centro x 99.000                         | aceita (canto em 100.000)                                            |
| Sofá 0°, centro x 99.000,5                       | `outside-envelope`                                                   |
| Sofá 90°, centro x 99.550                        | aceita                                                               |
| Sofá 90°, centro x 99.500, girar para 0°         | `outside-envelope` (EC-39)                                           |
| Sofá 0°, centro y −99.550                        | aceita (canto em −100.000)                                           |
| Sofá 45°, centro x 98.974 / 98.975               | aceita / `outside-envelope`                                          |
| Sofá 0°, centro x 99.000, largura 2000 → 2002    | `outside-envelope`                                                   |
| Sofá 0°, centro x 97.900, duplicar               | `outside-envelope` (EC-53)                                           |
| Sofá 0°, centro x 95.900, duplicar               | aceita, cópia em (98.000, y)                                         |
| Sofá 0°, centro (90.000, 0)                      | aceita (EC-60)                                                       |

## O4 — Identidades e nomes

| Sequência                                            | Esperado                                                    |
| ---------------------------------------------------- | ----------------------------------------------------------- |
| Inserir três sofás                                   | `objeto-1` "Sofá", `objeto-2` "Sofá 2", `objeto-3` "Sofá 3" |
| Remover `objeto-2`, inserir um sofá                  | `objeto-2` "Sofá 2"                                         |
| Renomear `objeto-1` para "Meu sofá", inserir um sofá | `objeto-4` "Sofá"                                           |
| Duplicar "Meu sofá"                                  | `objeto-5`, nome "Sofá 4" (FR-120 segue o FR-112)           |
| Inserir, desfazer, refazer                           | Mesma identidade e mesmo nome (EC-07)                       |

## O5 — Formas (adaptações e partes)

| Caso                                      | Esperado                                                                                                                                                                                                       |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sofá padrão (2000, 900, 850)              | Pés 40 × 40 de z 0 a 60 nos quatro cantos. Braços x [−1000, −850] e [850, 1000], y inteiro, z [60; 652,5]. Encosto x [−850, 850], y [250, 450], z [60, 850]. Assento x [−850, 850], y [−450, 250], z [60, 455] |
| Sofá largura 1099 / 1100                  | Sem braços / braços de 132                                                                                                                                                                                     |
| Poltrona largura 649 / 650                | Sem braços / com braços                                                                                                                                                                                        |
| Rack altura 299 / 300                     | Sem pés / pés de 60                                                                                                                                                                                            |
| Cama altura 599 / 600                     | Sem cabeceira / com cabeceira                                                                                                                                                                                  |
| Guarda-roupa largura 600, 750, 2000, 4000 | 1, 2, 4 e 8 portas                                                                                                                                                                                             |
| Cômoda altura 500, 850, 1300              | 2, 4 e 6 gavetas                                                                                                                                                                                               |
| Geladeira altura 1499 / 1500              | 1 / 2 portas                                                                                                                                                                                                   |
| Fogão largura 699 / 700                   | 4 / 5 bocas                                                                                                                                                                                                    |
| Quadro 600 × 400 / 100 × 100              | Moldura 30 / 10                                                                                                                                                                                                |
| Televisão 1000 × 80 × 900                 | Desenhada com essas medidas (EC-58)                                                                                                                                                                            |
| Mesa 1200 × 1500 (P > L)                  | Frente em (0, −1) no giro 0°; cópia à direita em +x (EC-59, SC-029)                                                                                                                                            |

Para todos: extensões exatas nas 27 combinações e nos quatro giros, como no [furniture-api.md](furniture-api.md) § Formas.

### `dimensionCases` — combinações extremas e pontos de corte (R-07)

Tabela de dados em `@repo/furniture/fixtures`, usada pela T010 (extensões e medidas) e pela T098 (triângulos). Ela só lista medidas de entrada; os valores esperados são regras, e não números a acompanhar a saída do código:

- **Casos**: para cada um dos 20 tipos, as 27 combinações de mínimo, padrão e máximo de largura, profundidade e altura (as oito extremas incluídas) e, para cada ponto de corte deste O5 e das simplificações do [furniture-api.md](furniture-api.md) § Formas, o valor 1 mm antes, no ponto e 1 mm depois, com as outras medidas no padrão. Um caso fora da faixa do tipo não entra.
- **Esperado em todos**: `extentsOf(shapeOf(o))` exatamente igual ao volume local; medidas guardadas do objeto sem mudança; toda primitiva com as três medidas positivas; até `MAX_OBJECT_TRIANGLES` (1.000) triângulos; e `MAX_OBJECTS` × o maior número encontrado ≤ `MAX_ALL_OBJECT_TRIANGLES` (100.000), isto é, pior caso ≤ 500.
- O pior caso real de cada tipo é registrado na evidência da 005.1, sem virar valor esperado.

## Casas mobiliadas

| Nome                    | Base | Conteúdo                                                                                                     | Estrutura válida | Conflito SPEC-006 |
| ----------------------- | ---- | ------------------------------------------------------------------------------------------------------------ | ---------------- | ----------------- |
| `furnishedHouse`        | F    | Um objeto de cada tipo, medidas padrão (tabela abaixo)                                                       | Sim              | Não¹              |
| `customSizes`           | A    | Um de cada tipo nas medidas mínimas, e outro nas máximas, com origem "informada"                             | Sim              | Não aplicável²    |
| `rotations`             | A    | Sofá em 0°, 90°, 180°, 270°, 45° e 359°                                                                      | Sim              | Não aplicável²    |
| `sameType`              | F    | Três cadeiras em volta da mesa                                                                               | Sim              | Não               |
| `againstWalls`          | F    | Armário com a face traseira em y 6100 e guarda-roupa com a traseira em y 0                                   | Sim              | Não               |
| `overlapping`           | F    | Dois sofás no mesmo ponto pelo "Levar para o ambiente…", tapete sob a mesa de centro                         | Sim              | Sim               |
| `throughWalls`          | F    | Sofá com o centro em (5950, 2000)                                                                            | Sim              | Sim               |
| `stacked`               | F    | Vaso de planta em elevação 750 sobre a mesa; quadro em elevação 1200 longe de paredes                        | Sim              | Sim               |
| `outsideRooms`          | F    | Sofá em (5500, 2000), metade fora; sofá em (−5000, −5000); sofá em (90.000, 0)                               | Sim              | Sim               |
| `editedWithObjects`     | F    | `furnishedHouse` depois de deslocar a parede do meio, engrossá-la, baixar todas as paredes e mover uma porta | Sim              | Depende do caso   |
| `atLimit` / `overLimit` | F    | 200 objetos, dez de cada tipo nas medidas máximas / 201                                                      | Sim / Não        | —                 |

¹ A televisão encosta no rack (topo 550, base 550), sem interseção de volume. ² Os objetos se sobrepõem de propósito; a fixture testa medidas e giros, e não posição.

### `furnishedHouse`

| Objeto           | Centro       | Giro | Elevação | Ambiente esperado |
| ---------------- | ------------ | ---- | -------- | ----------------- |
| Sofá             | (3000, 3300) | 0    | 0        | `living`          |
| Poltrona         | (1000, 2500) | 90   | 0        | `living`          |
| Rack             | (3000, 300)  | 180  | 0        | `living`          |
| Televisão        | (3000, 300)  | 180  | 550      | `living`          |
| Mesa de centro   | (3000, 1800) | 0    | 0        | `living`          |
| Tapete           | (4800, 2000) | 0    | 0        | `living`          |
| Planta           | (5600, 300)  | 0    | 0        | `living`          |
| Quadro           | (5880, 2000) | 270  | 1200     | `living`          |
| Cama             | (8000, 2450) | 0    | 0        | `bedroom`         |
| Criado-mudo      | (7000, 3200) | 0    | 0        | `bedroom`         |
| Guarda-roupa     | (8000, 300)  | 180  | 0        | `bedroom`         |
| Cômoda           | (9700, 1500) | 270  | 0        | `bedroom`         |
| Geladeira        | (400, 5700)  | 0    | 0        | `kitchen`         |
| Fogão            | (1200, 5750) | 0    | 0        | `kitchen`         |
| Armário          | (2100, 5800) | 0    | 0        | `kitchen`         |
| Mesa             | (3500, 4700) | 0    | 0        | `kitchen`         |
| Cadeira          | (2600, 4700) | 90   | 0        | `kitchen`         |
| Vaso sanitário   | (9000, 5750) | 0    | 0        | `bathroom`        |
| Gabinete com pia | (8500, 5850) | 0    | 0        | `bathroom`        |
| Máquina de lavar | (7000, 5750) | 0    | 0        | `laundry`         |

Nenhum par de volumes se cruza, e nenhum objeto atravessa parede: conferido à mão pelos cantos de cada um contra os polígonos acima.

`objectsByRoom(furnishedHouse)`: grupos na ordem de nome do ambiente — Banheiro (2), Cozinha (5), Lavanderia (1), Quarto (4), Sala de estar (8) — e nenhum em "Fora dos ambientes".

## Arquivos

| Nome          | Conteúdo                                                                   | Esperado                     |
| ------------- | -------------------------------------------------------------------------- | ---------------------------- |
| `v1House`     | Casa F na versão 1, como a SPEC-004 grava                                  | Abre, `objects: []`          |
| `v2Furnished` | `furnishedHouse` gravada                                                   | Ida e volta byte a byte      |
| Hostis        | Um por linha do [house-file-v2.md](house-file-v2.md) § Testes obrigatórios | Recusa com o motivo previsto |

## Histórico

Sequências geradas por `fast-check`, como em `history.properties.test.ts`, de até 100 operações misturando as 11 da SPEC-004 e as 11 de objeto, sobre `furnishedHouse`. Esperado: todo estado confirmado abre sem erro por `openHouse`, desfazer tudo devolve a casa inicial igual campo a campo, e refazer tudo devolve a final (SC-007).
