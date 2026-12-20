# Data Model: SPEC-005 — Parametric Furniture & Decoration

Entidades da Phase 1. Unidades: milímetros e graus, como no [research.md](research.md) R-02. Plano da casa com X para a direita e Y para cima na vista superior (ADR-0004). Os contratos completos estão em [contracts/](contracts/).

## Visão geral

```text
House (@repo/editor)                      persistente, no histórico, gravada
├── project      Project (@repo/geometry)  sem mudança
├── analysis     ProjectAnalysis           derivada, não gravada
├── appearance   Appearance                sem mudança
└── objects      readonly FurnitureObject[]   NOVO, em ordem de identidade

FurnitureType (@repo/furniture/catalog)   código, nunca gravado
FurnitureObject (@repo/furniture/object)  dado de entrada, gravado
ObjectFrame (@repo/furniture/frame)       derivado, para cena, destaque e SPEC-006
Shape (@repo/furniture/shapes)            derivado, primitivas em mm
FurnitureMesh (@repo/renderer)            derivado, triângulos em metros
Selection { kind: "object" } (apps/web)   estado de tela, não gravado
ObjectDrag (apps/web, cena)               temporário, fora da store
```

## FurnitureType — tipo do catálogo

Constante no código, com versão. Nada do tipo é gravado além de `type` e `typeVersion`.

| Campo                      | Tipo                                                                 | Regra                                                                                                                   |
| -------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `id`                       | `FurnitureTypeId`, um dos 20 da tabela do contrato                   | Estável, em ASCII, nunca reaproveitado com outro sentido                                                                |
| `version`                  | inteiro ≥ 1                                                          | Todos começam em 1. Muda quando faixas, padrão ou forma mudarem de modo que um arquivo antigo seria desenhado diferente |
| `name`                     | texto pt-BR                                                          | Nome mostrado e base do nome inicial (P-14)                                                                             |
| `category`                 | `living` \| `bedroom` \| `kitchen` \| `bath-laundry` \| `decoration` | Só para descobrir no catálogo (FR-011)                                                                                  |
| `width`, `depth`, `height` | `{ minMm, defaultMm, maxMm }`, inteiros                              | Os valores aprovados no P-24, em mm                                                                                     |
| `defaultElevationMm`       | inteiro                                                              | 0, ou 550 (televisão) e 1200 (quadro)                                                                                   |
| `defaultColor`             | `#rrggbb`                                                            | A cor principal aprovada                                                                                                |
| `frontLabel`               | texto                                                                | O que é a frente, dito no painel ("assento", "portas", "fixa, ao longo da largura")                                     |
| `isSymmetric`              | booleano                                                             | Frente convencional (nota ² do catálogo)                                                                                |
| `shape`                    | função das medidas para `Shape`                                      | Regras de forma do contrato                                                                                             |

## FurnitureObject — instância

Dado de entrada. Imutável: toda operação devolve um objeto novo.

| Campo         | Tipo                                                | Obrigatório | Validação                                                                            |
| ------------- | --------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------ |
| `id`          | `string`                                            | Sim         | `^[A-Za-z0-9_-]{1,64}$`, única entre os objetos. Gerada como `objeto-N` (R-03)       |
| `type`        | `FurnitureTypeId`                                   | Sim         | Um dos 20                                                                            |
| `typeVersion` | inteiro                                             | Sim         | Igual à versão atual do tipo. Outra recusa como versão de tipo desconhecida (FR-150) |
| `name`        | `string`                                            | Sim         | 1 a 100 caracteres, ao menos um não espaço, sem controle nem direção de texto (R-03) |
| `widthMm`     | inteiro                                             | Sim         | Faixa do tipo, e de 5 a 10.000                                                       |
| `depthMm`     | inteiro                                             | Sim         | Idem                                                                                 |
| `heightMm`    | inteiro                                             | Sim         | Idem                                                                                 |
| `sizeOrigin`  | `{ width, depth, height }` de `"catalog" \| "user"` | Sim         | Uma origem por medida (P-12)                                                         |
| `position`    | `{ xMm, yMm }`, números finitos                     | Sim         | Ponto de referência: centro da projeção no chão. Os quatro cantos no envelope        |
| `rotationDeg` | inteiro de 0 a 359                                  | Sim         | Sentido anti-horário na vista superior                                               |
| `elevationMm` | inteiro de 0 a 10.000                               | Sim         | `elevationMm + heightMm ≤ 10.000`                                                    |
| `color`       | `#rrggbb` minúsculo                                 | Não         | Ausente = cor principal do tipo (FR-020, FR-111)                                     |

Não existem campos de apoio, associação, ambiente ou pai (P-02). O ambiente é derivado.

**`-0`**: lido como `0` antes de validar, para o texto gravado não variar (FR-174).

## ObjectFrame — valores derivados (FR-180)

Calculados de `FurnitureObject` e do tipo, sem cena. São os mesmos usados pelo destaque, pela cópia e pela fidelidade (FR-181).

| Campo     | Definição                                                                                                                        |
| --------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `right`   | `(cos θ, sin θ)`, a direita de quem olha de frente                                                                               |
| `front`   | `(sin θ, −cos θ)`, o sentido para onde a frente olha. Em 0°, `(0, −1)`                                                           |
| `corners` | Os quatro cantos da projeção, na ordem frente-esquerda, frente-direita, trás-direita, trás-esquerda: `C ± front·P/2 ± right·L/2` |
| `box`     | Volume envolvente: a projeção, de `baseMm` a `topMm`                                                                             |
| `baseMm`  | `elevationMm`                                                                                                                    |
| `topMm`   | `elevationMm + heightMm`                                                                                                         |

Seno e cosseno exatos em 0°, 90°, 180° e 270° (R-02). O ambiente de referência é calculado no editor, porque depende da análise da casa ([editor-api.md](contracts/editor-api.md)).

## Shape — forma

Lista de primitivas no espaço local do objeto, em mm, com origem no centro da base, `x` para a direita, `y` para trás (a frente está em `y = −P/2`) e `z` para cima.

| Primitiva          | Campos                                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `box`              | `min: [x, y, z]`, `max: [x, y, z]`, `paint`. Todas as seis faces são geradas, inclusive a de baixo do tapete (Q13) |
| `ellipticCylinder` | `min`, `max` da caixa onde está inscrito, `paint`                                                                  |

`paint` é `{ role: "main" }` ou `{ role: "fixed", tone }`, com `tone` da paleta fixa ([furniture-api.md](contracts/furniture-api.md) § Tons). Invariante: a união das caixas das primitivas é exatamente `[−L/2, L/2] × [−P/2, P/2] × [0, A]`.

## House — a casa

```ts
interface House {
  readonly project: Project;
  readonly analysis: ProjectAnalysis;
  readonly appearance: Appearance;
  readonly objects: readonly FurnitureObject[]; // NOVO
}
```

- `objects` em ordem crescente de identidade (pelo número de `objeto-N`, e depois pelo texto, para identidades lidas de arquivo em outro formato). A ordem não depende da ordem das operações (FR-174).
- Operações de objeto mantêm `project`, `analysis` e `appearance` como **as mesmas referências**. Operações da SPEC-004 mantêm `objects` como **a mesma referência** (R-05).
- `openHouse(project, appearance?, objects?)` confere os objetos: schema, tipo e versão, faixas, limites globais, envelope, identidades únicas e `MAX_OBJECTS`.

## Edit — operações novas

Entram na união `Edit` de `@repo/editor/edits`. Campos completos em [editor-api.md](contracts/editor-api.md).

| Operação              | Campos                                                                         | Efeito no objeto                                                       |
| --------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `object-insert`       | `objectType`, `roomId`                                                         | Novo, medidas padrão (origem `catalog`), no ponto de inserção, giro 0° |
| `object-remove`       | `objectId`                                                                     | Retirado                                                               |
| `object-move`         | `objectId`, `to: { xMm, yMm }` ou `step: { direction, distanceMm }`            | Só `position`                                                          |
| `object-to-room`      | `objectId`, `roomId`                                                           | Só `position`                                                          |
| `object-rotate`       | `objectId`, `toDeg` (inteiro, normalizado) ou `turn: "left" \| "right"` (±90°) | Só `rotationDeg`                                                       |
| `object-size`         | `objectId`, `dimension: "width" \| "depth" \| "height"`, `valueMm`             | A medida, a origem dela vira `user`, e `position` pelo P-08            |
| `object-restore-size` | `objectId`                                                                     | As três medidas e origens, e `position` pelo P-08                      |
| `object-elevation`    | `objectId`, `valueMm`                                                          | Só `elevationMm`                                                       |
| `object-color`        | `objectId`, `color: string \| null`                                            | Só `color`                                                             |
| `object-name`         | `objectId`, `name`                                                             | Só `name`                                                              |
| `object-duplicate`    | `objectId`                                                                     | Novo objeto, cópia à direita a `L + 100` mm do centro                  |

**Regra do P-08 em fórmula**, com `C` o centro e `front` e `right` do ObjectFrame:

- Largura: `C` não muda.
- Profundidade de `P` para `P'`: `C' = C + front·(P' − P)/2`. A face traseira, em `C − front·P/2`, fica parada.
- Altura: `C` e `elevationMm` não mudam.
- Restaurar: aplica as três, na ordem largura, profundidade, altura, como uma operação só.

## EditEffects — efeito novo

```ts
type EditEffects =
  | /* os três da SPEC-004 */
  | { kind: "objects"; objectId: string; change: ObjectChange };

type ObjectChange =
  | "inserted" | "removed" | "duplicated" | "moved" | "rotated"
  | "resized" | "restored" | "elevated" | "painted" | "renamed";
```

Em `inserted` e `duplicated`, `objectId` é o do objeto novo, para a tela selecioná-lo (FR-052, FR-121).

## Snapshot do histórico

```ts
interface Snapshot {
  readonly project: Project;
  readonly appearance: Appearance;
  readonly objects: readonly FurnitureObject[]; // NOVO
  readonly cost: { project: number; appearance: number; objects: number };
}
```

Custo em caracteres do JSON, com compartilhamento por referência (ADR-0009). Os limites de 100 passos e 16.777.216 caracteres não mudam (R-12).

## Selection — seleção (apps/web)

```ts
type Selection =
  | /* wall, face, room, opening da SPEC-004 */
  | { kind: "object"; objectId: string };
```

Não é gravada nem entra no histórico (FR-062). Ao trocar a casa, desfazer ou refazer, a seleção de um objeto que deixou de existir é limpa, pela regra `existsIn` da SPEC-004.

## ObjectDrag — movimento em andamento (apps/web, cena)

| Campo       | Uso                                                        |
| ----------- | ---------------------------------------------------------- |
| `objectId`  | O objeto selecionado que está sendo arrastado              |
| `pointerId` | O ponteiro que capturou o gesto                            |
| `planeZ`    | Altura do plano horizontal do arraste, a do ponto atingido |
| `grab`      | Ponto atingido no plano no início                          |
| `start`     | Posição gravada no início, para cancelar                   |
| `current`   | Posição atual, já limitada ao envelope                     |

Vive numa referência da cena, e não na store, e por isso não renderiza a interface, não grava e não entra no histórico. Estados: `idle → pending` (botão apertado no objeto selecionado) `→ dragging` (passou do limiar de clique) `→ idle` (soltar: uma `object-move`; cancelar: volta a `start`). Em `pending`, soltar sem passar do limiar é clique.

## Arquivo e gravação

Formato 2 em [house-file-v2.md](contracts/house-file-v2.md). Uma gravação ou arquivo da versão 1 é lido como `objects: []`. A gravação é sempre na versão 2.

## Limites

| Constante                  | Valor    | Pacote                                          |
| -------------------------- | -------- | ----------------------------------------------- |
| `MAX_OBJECTS`              | 200      | `@repo/furniture`                               |
| `MIN_OBJECT_SIZE_MM`       | 5        | `@repo/furniture`                               |
| `MAX_OBJECT_SIZE_MM`       | 10.000   | `@repo/furniture`                               |
| `MAX_OBJECT_ELEVATION_MM`  | 10.000   | `@repo/furniture`                               |
| `MAX_OBJECT_TOP_MM`        | 10.000   | `@repo/furniture`                               |
| `MAX_OBJECT_TRIANGLES`     | 1.000    | `@repo/furniture`                               |
| `MAX_ALL_OBJECT_TRIANGLES` | 100.000  | `@repo/furniture`                               |
| `OBJECT_GAP_MM`            | 100      | `@repo/furniture` (cópia, P-13)                 |
| `MOVE_STEP_MM`             | 100 e 10 | `@repo/furniture` (P-09)                        |
| Envelope                   | ±100.000 | `MAX_COORDINATE_MM`, de `@repo/geometry/limits` |
| Nome                       | 100      | `MAX_NAME_LENGTH`, de `@repo/geometry/limits`   |
