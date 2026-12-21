# @repo/furniture

Catálogo, orientação, limites e formas dos objetos de móveis e decoração do Reforma3D, sem tela, cena, navegador ou
servidor ([SPEC-005](../../specs/005-parametric-furniture-decoration/spec.md)). O editor usa o objeto e a orientação; o
renderer, as formas.

**Estado atual**: completo na SPEC-005 (catálogo de 20 tipos, objeto, orientação, limites e formas), e usado pelo editor de
`/visualizacao`, por `@repo/editor` e `@repo/renderer`.

## Responsabilidades

- Guardar o catálogo: 20 tipos com medidas reais em mm, faixas, padrão, elevação inicial e cor, todos na versão 1.
- Validar o objeto em duas camadas: a estrutura (`furnitureObjectSchema`) e o significado (`checkObject`).
- Calcular a orientação (`frameOf`), o movimento, a mudança de medida e a posição da cópia, só com contas, sem limites.
- Desenhar a forma de cada tipo como primitivas em mm (`shapeOf`), com exatamente o volume do objeto.

Não importa React, `three`, o editor, o renderer, Node nem navegador. Importa só `@repo/geometry/limits` e `zod`. Nenhuma
função recebe ou devolve casa, projeto ou análise: o que depende do ambiente fica no editor.

## Subcaminhos

| Subcaminho  | Símbolos                                                                                                                                                                                                                                              |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/limits`   | `MAX_OBJECTS`, `MIN_OBJECT_SIZE_MM`, `MAX_OBJECT_SIZE_MM`, `MAX_OBJECT_ELEVATION_MM`, `MAX_OBJECT_TOP_MM`, `MAX_OBJECT_TRIANGLES`, `MAX_ALL_OBJECT_TRIANGLES`, `OBJECT_GAP_MM`, `MOVE_STEPS_MM`. O envelope e o nome ficam em `@repo/geometry/limits` |
| `/catalog`  | `CATALOG`, `CATEGORIES`, `typeOf`, `isFurnitureTypeId`                                                                                                                                                                                                |
| `/object`   | `furnitureObjectSchema`, `checkObject`, `normalizeRotation`, `isObjectName`                                                                                                                                                                           |
| `/frame`    | `frameOf`, `moveBy`, `resized`, `restoredSize`, `copyPositionOf`                                                                                                                                                                                      |
| `/shapes`   | `shapeOf`, `extentsOf`, `TONES`                                                                                                                                                                                                                       |
| `/fixtures` | Os objetos das fixtures e a tabela `dimensionCases`, só dados, para testes                                                                                                                                                                            |

## Convenções

- **Unidades**: milímetros e graus. Plano da casa com X para a direita e Y para cima na vista superior (ADR-0004).
- **Eixos locais**: origem no centro da base, `x` para a direita, `y` para trás e `z` para cima. A frente está em
  `y = −P/2`.
- **Frente**: `front = (sin θ, −cos θ)`, `right = (cos θ, sin θ)`, exatos em 0°, 90°, 180° e 270°. O giro é anti-horário
  na vista superior, em graus inteiros de 0 a 359.
- **Medidas**: ao mudar a profundidade, a face de trás fica parada; largura e altura não movem o centro (P-08).
- **Fidelidade**: a união das caixas de `shapeOf(objeto)` é exatamente `[−L/2, L/2] × [−P/2, P/2] × [0, A]`.
- **Limites**: 200 objetos, medidas de 5 a 10.000 mm, topo até 10.000 mm e envelope de ±100.000 mm nos quatro cantos.
- **Recusa**: `checkObject` devolve `{ ok, value }` ou `{ ok, issue }`, sem o nome do objeto.

## Para a validação espacial

Para a SPEC-006: tudo sai de `frameOf(objeto)` (`/frame`), sem cena nem navegador, e é o mesmo cálculo que desenha o
destaque, posiciona a cópia e confere a fidelidade (FR-180, FR-181). Nada disso é gravado: são valores derivados (FR-024).

| Valor             | O que significa                                                                                                         |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `corners`         | Os quatro cantos da projeção no chão, em mm, na ordem frente-esquerda, frente-direita, trás-direita e trás-esquerda     |
| `box`             | Caixa envolvente alinhada aos eixos: `min` e `max` em `[x, y, z]`. Num giro que não é reto ela é maior que o objeto     |
| `baseMm`, `topMm` | Base e topo em relação ao plano de referência: a elevação zero global do projeto, onde os pisos são desenhados (FR-103) |
| `front`, `right`  | Vetores unitários no plano. A frente do objeto olha para `front`; `right` é a direita de quem o olha de frente          |

Convenções: milímetros e graus inteiros; X para a direita e Y para cima na vista superior; giro anti-horário na vista
superior; `front = (sin θ, −cos θ)` e `right = (cos θ, sin θ)`, exatos em 0°, 90°, 180° e 270°. O volume do objeto é o
paralelepípedo `L × P × A` girado em torno do centro da base. Para o volume exato, use `corners`, `baseMm` e `topMm`; `box`
serve só para descartar candidatos. O ambiente do ponto de referência vem do editor (`referenceRoomOf`), porque depende da
casa.

**O que esta versão não verifica** (FR-152): colisão, sobreposição, encaixe, circulação e distância mínima. Uma casa com
objetos sobrepostos, empilhados, atravessando paredes ou fora dos ambientes é válida, e as fixtures `overlapping`,
`throughWalls`, `stacked` e `outsideRooms` existem para a SPEC-006 testar isso. Também não há associação entre objetos, nem
com parede ou ambiente (FR-100): cada objeto vale por si.

## Exemplo

```ts
import { expect, it } from "vitest";
import { typeOf } from "@repo/furniture/catalog";
import { checkObject } from "@repo/furniture/object";
import { frameOf } from "@repo/furniture/frame";

it("confere o sofá padrão girado 90° e acha os cantos", () => {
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
    position: { xMm: 2000, yMm: 2500 },
    rotationDeg: 90,
    elevationMm: 0,
  });
  if (!checked.ok) throw new Error(checked.issue.code);

  expect(frameOf(checked.value).corners).toEqual([
    [2450, 1500],
    [2450, 3500],
    [1550, 3500],
    [1550, 1500],
  ]);
});
```
