# @repo/geometry

Núcleo geométrico do Reforma3D. Calcula comprimentos, áreas e relações a partir de dados, sem interface, 3D,
navegador ou servidor. É a única fonte das medidas do produto
([SPEC-002](../../specs/002-geometry-core/spec.md)).

**Estado atual**: só a base matemática, da etapa 002.1. Paredes, ambientes, aberturas, cotas, validação e leitura de
projetos ainda não existem.

## Responsabilidades

- Converter unidades de forma explícita.
- Calcular distâncias, ângulos, perímetros e áreas.
- Classificar como segmentos e pontos se relacionam.
- Recusar entradas inválidas com erros estruturados.

Ficam fora: desenhar, guardar dados, arredondar para exibição, calcular materiais ou preços e conferir requisitos
estruturais.

## Uso

Importe do subcaminho que define o símbolo. Não há importação da raiz do pacote.

```ts
import { polygonArea } from "@repo/geometry/primitives";
import type { Polygon } from "@repo/geometry/shapes";
import { toSquareMeters } from "@repo/geometry/units";

const room: Polygon = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 5000 },
  { x: 0, y: 5000 },
];

const area = polygonArea(room);
if (area.ok) {
  toSquareMeters(area.value); // { ok: true, value: 20 }
} else {
  area.issues; // código, campo, mensagem em pt-BR e detalhes
}
```

| Subcaminho    | Conteúdo                                                                              |
| ------------- | ------------------------------------------------------------------------------------- |
| `/units`      | Conversão entre mm, cm e m, e de mm² para m²                                          |
| `/shapes`     | Tipos: ponto, vetor, segmento, polígono, limites e relações                           |
| `/primitives` | Distância, ponto médio, direção, ângulo, projeção, colinearidade, polígonos e limites |
| `/relations`  | Relação entre dois segmentos e entre ponto e polígono                                 |
| `/issues`     | `Result`, `Issue` e os códigos de erro                                                |
| `/limits`     | Limites de segurança e tolerâncias                                                    |

Toda função confere a entrada e devolve `Result`: `{ ok: true, value }` ou `{ ok: false, issues, truncated }`. Nenhuma
altera a entrada nem lança exceção por dado inválido. O [contrato completo](../../specs/002-geometry-core/contracts/)
lista os códigos de erro.

## Convenções

Decisões na [ADR-0004](../../docs/adr/0004-coordenadas-unidade-e-precisao.md).

- **Eixos**: X para a direita e Y para cima na planta. Z é a elevação. A origem não tem significado especial.
- **Ângulos**: em radianos, em (−π, π], positivos no sentido anti-horário.
- **Polígonos**: lista de vértices, sem repetir o primeiro no fim. São aceitos nos dois sentidos, e a área é sempre
  positiva.
- **Unidade**: milímetros, em números fracionários. Áreas em mm². Campos de medida trazem a unidade no nome, como
  `offsetMm`.
- **Arredondamento**: nunca é feito aqui. Arredonde só o texto exibido, e guarde o valor original.

## Tolerâncias

Cada uma tem um só uso. Não reaproveite em outra finalidade.

| Constante                           | Valor      | Uso                                                      |
| ----------------------------------- | ---------- | -------------------------------------------------------- |
| `COMPUTATION_EPSILON_MM`            | 10⁻⁶ mm    | Absorver o erro binário das contas                       |
| `COINCIDENCE_TOLERANCE_MM`          | 1 mm       | Pontos coincidentes e ponto sobre segmento               |
| `PARALLEL_TOLERANCE_RAD`            | 0,001 rad  | Segmentos paralelos, junto com a distância de 1 mm       |
| `MIN_SHARED_STRETCH_MM`             | 10 mm      | Separar sobreposição de canto, quando não há paralelismo |
| `MIN_ROOM_AREA_MM2`                 | 10.000 mm² | Ambiente sem área. Ainda sem uso                         |
| `AREA_EPSILON_MM2`                  | 1 mm²      | Comparar áreas. Ainda sem uso                            |
| `DIMENSION_DIVERGENCE_TOLERANCE_MM` | 10 mm      | Classificar cotas. Não vale para móveis. Ainda sem uso   |

Dois pontos a até 1 mm são o mesmo ponto. Um segmento desse tamanho não tem direção, e a operação devolve
`segment.zero_length`.

## Custo

| Operação                                                       | Custo                     |
| -------------------------------------------------------------- | ------------------------- |
| Pontos, vetores, segmentos e `classifySegments`                | Constante                 |
| `boundsOf`                                                     | O(n)                      |
| Polígonos e `classifyPointInPolygon`, com a validação incluída | O(n²), até 1.000 vértices |

Cada função de polígono valida de novo, porque pode receber qualquer dado. Os limites protegem contra entradas
abusivas e **não** prometem desempenho. As medições formais entram nas etapas 002.5 e 002.9.

## Limitações

- Só polígonos simples, com lados retos e sem vazios.
- Coordenadas de até 100 m da origem, em cada eixo.
- Um polígono que encosta em si mesmo, a até 1 mm, é recusado.

## Organização e testes

```text
limits, issues, units          base, usada por todas as camadas
math/shapes                    tipos
math/planar, math/checks       fórmulas e verificações internas, fora da interface pública
math/primitives, math/relations
```

O lint só permite imports das camadas abaixo e reprova ciclos, React, Three.js, APIs do Node, `Date` e `Math.random`.
`tests/boundaries.test.ts` prova essas barreiras.

```sh
pnpm --filter @repo/geometry test
```

Os valores esperados são feitos à mão. As propriedades, como a área não mudar com rotação, usam entradas variadas com
semente fixa.
