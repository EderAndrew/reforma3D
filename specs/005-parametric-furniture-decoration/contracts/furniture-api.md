# Contrato: `@repo/furniture`

Pacote novo, puro, sem React, navegador, Node ou Three.js (R-01). Importa só `@repo/geometry/limits`, `zod` e ele mesmo. A lista exata de símbolos públicos é fixada por `tests/public-contract.test.ts`, e o exemplo do README é executado por `tests/readme-example.test.ts`, como no `@repo/editor`.

## Subcaminhos e símbolos

| Subcaminho  | Símbolos                                                                                                                                                                                                                                                                   |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/limits`   | `MAX_OBJECTS`, `MIN_OBJECT_SIZE_MM`, `MAX_OBJECT_SIZE_MM`, `MAX_OBJECT_ELEVATION_MM`, `MAX_OBJECT_TOP_MM`, `MAX_OBJECT_TRIANGLES`, `MAX_ALL_OBJECT_TRIANGLES`, `OBJECT_GAP_MM`, `MOVE_STEPS_MM`                                                                            |
| `/catalog`  | `CATALOG`, `CATEGORIES`, `typeOf(id)`, `isFurnitureTypeId(value)`, tipos `FurnitureType`, `FurnitureTypeId`, `Category`, `Range`                                                                                                                                           |
| `/object`   | `furnitureObjectSchema`, `checkObject(object)`, `normalizeRotation(deg)`, `isObjectName(text)`, tipos `FurnitureObject`, `SizeOrigin`, `ObjectIssue`                                                                                                                       |
| `/frame`    | `frameOf(object)`, `moveBy(object, direction, distanceMm)`, `resized(object, dimension, valueMm)`, `restoredSize(object)`, `copyPositionOf(object)`, tipo `ObjectFrame`                                                                                                    |
| `/shapes`   | `shapeOf(object)`, `extentsOf(shape)`, `TONES`, tipos `Shape`, `Primitive`, `Paint`, `Tone`                                                                                                                                                                                |
| `/fixtures` | As fixtures de objetos do [fixtures.md](fixtures.md) e a tabela `dimensionCases` (por tipo: as 27 combinações de mínimo, padrão e máximo e cada ponto de corte 1 mm antes, no ponto e 1 mm depois, R-07), só dados, para testes do pacote, do editor, do renderer e do app |

Nenhuma função recebe ou devolve casa, projeto ou análise. Tudo o que depende de ambiente fica no editor.

## Catálogo

Identificadores estáveis, todos na versão 1. Medidas em mm (mín · padrão · máx).

| `id`              | Nome             | `category`     | Largura           | Profundidade       | Altura             | Elevação inicial | Cor principal |
| ----------------- | ---------------- | -------------- | ----------------- | ------------------ | ------------------ | ---------------- | ------------- |
| `sofa`            | Sofá             | `living`       | 800 · 2000 · 4000 | 500 · 900 · 2000   | 400 · 850 · 1200   | 0                | `#6b6f72`     |
| `armchair`        | Poltrona         | `living`       | 500 · 800 · 1500  | 500 · 800 · 1500   | 500 · 900 · 1300   | 0                | `#c49a45`     |
| `tv-stand`        | Rack             | `living`       | 600 · 1800 · 3000 | 250 · 450 · 700    | 200 · 550 · 1000   | 0                | `#a0785a`     |
| `coffee-table`    | Mesa de centro   | `living`       | 400 · 1000 · 2000 | 300 · 600 · 1200   | 200 · 400 · 600    | 0                | `#a0785a`     |
| `television`      | Televisão        | `living`       | 400 · 1230 · 2500 | 20 · 80 · 200      | 250 · 720 · 1500   | 550              | `#2b2b2b`     |
| `bed`             | Cama             | `bedroom`      | 700 · 1450 · 2200 | 1500 · 2000 · 2300 | 300 · 1000 · 1500  | 0                | `#e8dfd0`     |
| `wardrobe`        | Guarda-roupa     | `bedroom`      | 600 · 2000 · 4000 | 400 · 550 · 800    | 1500 · 2200 · 2800 | 0                | `#eef0ec`     |
| `nightstand`      | Criado-mudo      | `bedroom`      | 250 · 450 · 800   | 250 · 350 · 600    | 300 · 550 · 800    | 0                | `#dcbf9c`     |
| `dresser`         | Cômoda           | `bedroom`      | 500 · 1000 · 2000 | 300 · 450 · 700    | 500 · 850 · 1300   | 0                | `#dcbf9c`     |
| `refrigerator`    | Geladeira        | `kitchen`      | 500 · 700 · 1000  | 550 · 720 · 900    | 800 · 1850 · 2100  | 0                | `#c9ccce`     |
| `stove`           | Fogão            | `kitchen`      | 450 · 550 · 1000  | 500 · 620 · 750    | 750 · 850 · 1100   | 0                | `#c9ccce`     |
| `cabinet`         | Armário          | `kitchen`      | 300 · 800 · 3000  | 300 · 550 · 700    | 400 · 850 · 2300   | 0                | `#eef0ec`     |
| `table`           | Mesa             | `kitchen`      | 600 · 1200 · 3000 | 600 · 800 · 1500   | 600 · 750 · 1100   | 0                | `#a0785a`     |
| `chair`           | Cadeira          | `kitchen`      | 350 · 450 · 700   | 350 · 500 · 700    | 700 · 900 · 1200   | 0                | `#a0785a`     |
| `toilet`          | Vaso sanitário   | `bath-laundry` | 300 · 370 · 500   | 450 · 650 · 800    | 350 · 780 · 900    | 0                | `#f4f4f2`     |
| `vanity`          | Gabinete com pia | `bath-laundry` | 400 · 600 · 2000  | 300 · 450 · 600    | 600 · 850 · 1000   | 0                | `#eef0ec`     |
| `washing-machine` | Máquina de lavar | `bath-laundry` | 500 · 600 · 800   | 500 · 650 · 800    | 800 · 1000 · 1200  | 0                | `#f4f4f2`     |
| `rug`             | Tapete           | `decoration`   | 400 · 2000 · 5000 | 400 · 1400 · 5000  | 5 · 10 · 50        | 0                | `#b86b4b`     |
| `plant`           | Planta           | `decoration`   | 100 · 400 · 1500  | 100 · 400 · 1500   | 100 · 1200 · 2500  | 0                | `#5f8a4e`     |
| `picture`         | Quadro           | `decoration`   | 100 · 600 · 3000  | 10 · 30 · 100      | 100 · 400 · 2000   | 1200             | `#3f6e7a`     |

Nomes das categorias: `living` "Sala", `bedroom` "Quarto", `kitchen` "Cozinha", `bath-laundry` "Banheiro e lavanderia", `decoration` "Decoração". Tipos simétricos (frente convencional): `coffee-table`, `table`, `rug`, `plant`.

Um teste compara esta tabela, valor a valor, com a do "Catálogo Aprovado" da spec convertida para mm. Mudar um valor exige nova aprovação e nova versão do tipo.

## Objeto

`furnitureObjectSchema` é `z.strictObject` com os campos do [data-model.md](../data-model.md). A validação acontece em duas camadas, nesta ordem:

1. **Estrutura** (Zod): tipos, inteiros, finitos, padrões de texto, chaves conhecidas.
2. **Significado** (`checkObject`): tipo e versão conhecidos, faixas do tipo, limites globais, `elevationMm + heightMm ≤ 10.000`, envelope dos quatro cantos.

`checkObject` devolve `{ ok: true; value: FurnitureObject } | { ok: false; issue: ObjectIssue }`, um tipo próprio, porque o `Result` do Geometry Core carrega uma lista de `Issue` com códigos dele. `ObjectIssue` é um de:

| `code`                 | Detalhes                                                        |
| ---------------------- | --------------------------------------------------------------- |
| `unknown-type`         | `type`                                                          |
| `unknown-type-version` | `type`, `typeVersion`                                           |
| `out-of-range`         | `field`, `min`, `max`, `value` (faixa do tipo ou limite global) |
| `top-too-high`         | `elevationMm`, `heightMm`, `max`                                |
| `outside-envelope`     | `limitMm` (100.000)                                             |
| `invalid-name`         | `reason`: `empty`, `too-long`, `control`, `bidi`                |
| `invalid-color`        | —                                                               |

O nome nunca aparece nos detalhes (SEC-006, SEC-010).

## Orientação e movimento

- `normalizeRotation(deg)`: para inteiro, `((deg % 360) + 360) % 360`. Fração recusada antes de chegar aqui (P-07).
- `frameOf`: `right = (cos θ, sin θ)`, `front = (sin θ, −cos θ)`, com valores exatos em 0°, 90°, 180° e 270°.
- `moveBy(object, direction, d)`: `front` soma `front·d`; `back` subtrai; `right` soma `right·d`; `left` subtrai.
- `resized` e `restoredSize`: regras do P-08 do [data-model.md](../data-model.md).
- `copyPositionOf(object)`: `C + right·(L + OBJECT_GAP_MM)`.

Estas funções só calculam. Quem confere limites e monta a operação é o editor.

## Formas

Notação: `L`, `P`, `A` são largura, profundidade e altura do objeto, em mm. Espaço local com `x ∈ [−L/2, L/2]` (direita positiva), `y ∈ [−P/2, P/2]` (a frente em `y = −P/2`) e `z ∈ [0, A]`. "Inteiro" quer dizer "de ponta a ponta naquele eixo".

### Componentes comuns

| Componente                        | Definição                                                                                                                                                                                                                                                                                       |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pés(t, p)`                       | Quatro caixas `t × t` nos cantos, de `z = 0` a `p`                                                                                                                                                                                                                                              |
| `frente(n, sentido, z0, z1, tom)` | Faixa frontal com `n` painéis lado a lado (`vertical`, portas) ou empilhados (`horizontal`, gavetas), entre `z0` e `z1`, com 4 mm de vão entre eles. Painéis de 5 mm em `y ∈ [−P/2 + 10, −P/2 + 15]`, fundo de 1 mm no tom `door-line` logo atrás, e a caixa do corpo começa em `y = −P/2 + 16` |
| `puxador`                         | No tom `metal-dark`, em `y ∈ [−P/2, −P/2 + 10]`. Em porta, barra vertical de 15 mm por `min(300, altura do painel / 3)`, junto ao lado de abrir. Em gaveta, barra horizontal de `min(150, largura do painel / 3)` por 15 mm, no alto do painel                                                  |

Com puxadores, a frente do volume (`y = −P/2`) é alcançada por eles. Os tipos com frente de portas ou gavetas sempre têm ao menos um puxador.

### Por tipo

| Tipo              | Composição                                                                                                                                                                                                                                                                                                                                                                                     | Adaptações pelas medidas                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `sofa`            | `pés(40, p)` em `wood-dark`, `p = min(60, A/10)`. Braços inteiros em y, largura `a = min(150, 0,12·L)`, de `p` a `p + 3(A − p)/4`. Entre os braços: encosto com `e = min(200, P/4)` de fundo, de `p` a `A`, e assento de `y = −P/2` até o encosto, de `p` a `p + (A − p)/2`                                                                                                                    | Sem braços se `L < 1100`; encosto e assento passam a ser inteiros em x     |
| `armchair`        | Como o sofá, com braços `a = min(150, 0,15·L)`                                                                                                                                                                                                                                                                                                                                                 | Sem braços se `L < 650`                                                    |
| `tv-stand`        | `pés(30, p)` em `wood-dark`, `p = min(100, A/5)`. Corpo inteiro em x, de `p` (ou 0) a `A`. `frente(n, vertical, p, A, main)` com `n = max(1, round(L/600))` e um puxador por porta                                                                                                                                                                                                             | Sem pés se `A < 300`                                                       |
| `coffee-table`    | Tampo inteiro em x e y, `t = min(40, A/10)` de espessura no alto. Quatro pernas `s × s` nos cantos, `s = min(50, L/10, P/10)`, de 0 a `A − t`. Tudo `main`                                                                                                                                                                                                                                     | —                                                                          |
| `television`      | Moldura `main` inteira em x e z, de `y = −P/2 + s` a `P/2`, `s = min(5, P/4)`. Tela `screen` na frente, de `−P/2` a `−P/2 + s`, recuada `b = min(20, L/20, A/20)` das bordas                                                                                                                                                                                                                   | —                                                                          |
| `bed`             | Cabeceira `wood-dark`, inteira em x, `c = min(60, P/20)` de fundo, de 0 a `A`. Base de altura `h = min(550, A/2)`: estrutura `wood-dark` de 0 a `h/2` e colchão `main` de `h/2` a `h`, de `y = −P/2` até a cabeceira                                                                                                                                                                           | Sem cabeceira se `A < 600`: base com `h = A`, inteira em y                 |
| `wardrobe`        | Corpo `main` inteiro. `frente(n, vertical, 0, A, main)` com `n = max(1, round(L/500))`, um puxador por porta                                                                                                                                                                                                                                                                                   | Número de portas                                                           |
| `nightstand`      | Corpo `main` inteiro. `frente(1, horizontal, A/2, A, main)` com um puxador de gaveta                                                                                                                                                                                                                                                                                                           | —                                                                          |
| `dresser`         | Corpo `main` inteiro. `frente(n, horizontal, 0, A, main)` com `n = max(1, floor(A/200))`, um puxador por gaveta                                                                                                                                                                                                                                                                                | Número de gavetas                                                          |
| `refrigerator`    | Corpo `main` inteiro. Com duas portas, `frente(2, horizontal, 0, A, main)` com a divisão a `2A/3`; com uma, `frente(1, …)`. Puxador vertical por porta                                                                                                                                                                                                                                         | Duas portas se `A ≥ 1500`                                                  |
| `stove`           | Corpo `main` de 0 a `A − t`, `t = min(30, A/20)`. Tampo `metal-dark` inteiro em x e y, de `A − t` a `A − 5`. Bocas `metal-dark`, prismas elípticos de diâmetro `min(90, L/6)`, de `A − 5` a `A`. Forno: `frente(1, vertical, A/6, 7A/10, screen)` com puxador horizontal                                                                                                                       | Quatro bocas (2 × 2) se `L < 700`, cinco (a quinta ao centro) se `L ≥ 700` |
| `cabinet`         | Como o guarda-roupa                                                                                                                                                                                                                                                                                                                                                                            | Número de portas                                                           |
| `table`           | Como a mesa de centro, `t = min(40, A/15)`, `s = min(60, L/10, P/10)`                                                                                                                                                                                                                                                                                                                          | —                                                                          |
| `chair`           | Pernas `s × s` nos cantos, `s = min(40, L/10, P/10)`, de 0 a `A/2 − t`. Assento inteiro em x e y, `t = min(40, A/20)`, de `A/2 − t` a `A/2`. Encosto inteiro em x, `e = min(40, P/10)` de fundo, de `A/2` a `A`. Tudo `main`                                                                                                                                                                   | —                                                                          |
| `toilet`          | Caixa `main` inteira em x, `k = min(200, P/3)` de fundo, de 0 a `A`. Bacia `main`, prisma elíptico inteiro em x, de `y = −P/2` à caixa, de 0 a `min(400, A)`                                                                                                                                                                                                                                   | —                                                                          |
| `vanity`          | Espaço da torneira `h = min(150, A/6)`. Corpo `main` de 0 a `A − h − 20`, inteiro em x. `frente(n, vertical, 0, A − h − 20, main)`, `n = max(1, round(L/500))`. Tampo `main` de `A − h − 20` a `A − h`, em quatro peças ao redor da cuba. Cuba `porcelain` centrada, `min(L − 80, 500) × min(P − 80, 350)`, rebaixada 3 mm. Torneira `metal-dark`, 20 × 20 mm, atrás da cuba, de `A − h` a `A` | Número de portas                                                           |
| `washing-machine` | Corpo `main` inteiro em x e y, de 0 a `A − q`, `q = min(100, A/8)`. Painel `metal-dark` inteiro em x, `k = min(120, P/5)` de fundo, de `A − q` a `A`. Faixa `main` à frente do painel, de `A − q` a `A − 5`. Tampa `metal-dark` recuada 30 mm, de `A − 5` a `A`                                                                                                                                | —                                                                          |
| `rug`             | Uma caixa `main` inteira, com as seis faces. A de baixo fica voltada para o piso e é cortada pelo lado único do material; a de cima usa o material com `polygonOffset` (R-08)                                                                                                                                                                                                                  |
| `plant`           | Vaso `clay`, prisma elíptico de `0,6·L × 0,6·P` centrado, de 0 a `v = min(400, 0,35·A)`. Copa `main` em dois prismas elípticos: o largo, inteiro em x e y, de `v` a `v + 0,6(A − v)`; o estreito, `0,6·L × 0,6·P`, até `A`                                                                                                                                                                     | —                                                                          |
| `picture`         | Moldura `frame` em quatro barras de espessura `f = min(30, 0,1·min(L, A))`, inteiras em y. Imagem `main` dentro da moldura, de `y = −P/2 + min(2, P/4)` a `P/2`                                                                                                                                                                                                                                | —                                                                          |

Regras de todos:

- `round` arredonda para cima em .5. `floor` é a parte inteira. As frações em mm de `A/10`, `L/6` e semelhantes são mantidas, sem arredondar (R-02).
- Prisma elíptico com 16 lados, inscrito na caixa e tocando as quatro faces dela nos eixos.
- **Teste de fidelidade** (V-03): para os 20 tipos, as 27 combinações e os giros 0°, 90°, 45° e 359°, `extentsOf(shapeOf(o))` é exatamente `[−L/2, L/2] × [−P/2, P/2] × [0, A]`, toda primitiva tem as três medidas maiores que 0 e nenhuma sai do volume. O giro não muda a forma local; ele é conferido no renderer, com tolerância de 1 mm em metros (FR-032).
- Com as faixas aprovadas, todas as partes têm medida positiva, e a simplificação do FR-034 se resume às adaptações da tabela. A recusa por falta de forma não acontece, e o teste das 27 combinações prova isso.

### Tons fixos

| `tone`       | Cor       | Onde                                                                   |
| ------------ | --------- | ---------------------------------------------------------------------- |
| `wood-dark`  | `#4a3b30` | Pés, estrutura e cabeceira da cama                                     |
| `metal-dark` | `#3a3d40` | Puxadores, tampo e bocas do fogão, painel e tampa da máquina, torneira |
| `screen`     | `#1c1f22` | Tela da televisão, porta do forno                                      |
| `porcelain`  | `#f4f4f2` | Cuba                                                                   |
| `clay`       | `#a65a3a` | Vaso da planta                                                         |
| `frame`      | `#3b3b3b` | Moldura do quadro                                                      |
| `door-line`  | `#8c8f91` | Fundo entre portas e gavetas                                           |

Os tons e as cores principais passam pela V-02. Mudar um tom não muda a versão do tipo, porque não muda o que o arquivo descreve.

## Exemplo do README (executado)

```ts
import { typeOf } from "@repo/furniture/catalog";
import { checkObject } from "@repo/furniture/object";
import { frameOf } from "@repo/furniture/frame";

const sofa = typeOf("sofa");
const checked = checkObject({
  id: "objeto-1",
  type: "sofa",
  typeVersion: sofa.version,
  name: sofa.name,
  widthMm: 2000,
  depthMm: 900,
  heightMm: 850,
  sizeOrigin: { width: "catalog", depth: "catalog", height: "catalog" },
  position: { xMm: 2000, yMm: 2000 },
  rotationDeg: 90,
  elevationMm: 0,
});
if (checked.ok) frameOf(checked.value).corners; // [[2450, 1000], [2450, 3000], [1550, 3000], [1550, 1000]]
```
