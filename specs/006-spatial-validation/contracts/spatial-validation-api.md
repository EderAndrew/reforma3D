# Contract: `@repo/spatial-validation`

Funções puras, sem React, navegador, Node, relógio, acaso ou `console`. Não alteram o que recebem (FR-001). Nenhum pacote existente muda (R-02). Forma final dos nomes: a etapa 006.0, com um teste que fixa os símbolos exportados.

## Subcaminhos

| Subcaminho    | Exporta                                                                         | Etapa                         |
| ------------- | ------------------------------------------------------------------------------- | ----------------------------- |
| `./analyze`   | `analyzeSpace`, `sameSpatialInput`, tipos do relatório                          | 006.0                         |
| `./relations` | `relationsOf`: o que o painel do elemento mostra                                | 006.3                         |
| `./distances` | `distancesAround`, `distancesInFrontOf`, `doorFindings`, `withDoorFindings`     | 006.4                         |
| `./limits`    | `SPATIAL_TOLERANCE_MM = 1`, `MIN_REQUESTED_MM = 10`, `MAX_REQUESTED_MM = 10000` | 006.0; os dois últimos, 006.4 |
| `./fixtures`  | Casas e objetos de [fixtures.md](fixtures.md)                                   | 006.0                         |

## Tipos

```ts
interface SpatialInput {
  readonly project: Project;
  readonly analysis: Analysis;
  readonly objects: readonly FurnitureObject[];
}

interface ElementRef {
  readonly entity: "object" | "wall" | "opening";
  readonly id: string;
}

type Category = "K-01" | "K-02" | /* … */ "K-12";
type Severity = "conflict" | "attention" | "info";
type Certainty = "identified" | "possible";

interface Measure {
  readonly name:
    | "separation"
    | "sharedHeight"
    | "freeWidth"
    | "occupiedWidth"
    | "occupiedHeight"
    | "frontDistance"
    | "requested"
    | "objectTop"
    | "wallTop"
    | "floorDistance";
  readonly valueMm: number;
  /** De qual elemento é a medida, quando o resultado cita vários. */
  readonly of?: ElementRef;
}

interface Finding {
  readonly key: string;
  readonly category: Category;
  readonly severity: Severity;
  readonly certainty: Certainty;
  readonly elements: readonly ElementRef[];
  readonly measures: readonly Measure[];
  readonly place: {
    readonly point: Point;
    readonly roomIds: readonly string[];
  };
  /** Só no K-05. */
  readonly extent?: "whole" | "partial";
  /** Só no K-07. */
  readonly side?: WallSide;
}

interface SpatialReport {
  readonly status: "complete" | "incomplete";
  readonly findings: readonly Finding[];
  readonly counts: Readonly<Record<Severity, number>>;
  readonly unanalyzed: readonly ElementRef[];
  /** A partir da etapa 006.2, que passa a conferir os limites. */
  readonly limits: "checked" | "no-rooms";
}
```

## Funções

| Função                                 | Contrato                                                                                                                                                                                  |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `analyzeSpace(input)`                  | Relatório completo, sem K-07. Uma falha num elemento o põe em `unanalyzed` e segue com os demais. Espera uma casa já validada (SEC-001)                                                   |
| `sameSpatialInput(a, b)`               | `true` se a geometria de paredes, aberturas, ambientes, limites virtuais e objetos é igual. Ignora nome, cor, cota, origem e confirmação. Na dúvida, `false`: só custa uma análise a mais |
| `relationsOf(input, element)`          | Do objeto: encostados (elemento e lado), volumes que se cruzam sem partes que se cruzam, ambientes ocupados. Não gera resultado                                                           |
| `distancesAround(input, objectId)`     | Frente, trás, esquerda e direita: `{ kind: "free", valueMm, obstacle }`, `{ kind: "inside", obstacle }` ou `{ kind: "none" }`. `null` se o objeto está todo fora da casa                  |
| `distancesInFrontOf(input, openingId)` | Um valor para cada lado da porta ou passagem, com os ambientes daquele lado. `null` para janela                                                                                           |
| `doorFindings(input, requestedMm)`     | Só os K-07. Um móvel escondido por inteiro atrás de paredes não gera                                                                                                                      |
| `withDoorFindings(report, findings)`   | O relatório com os K-07, na mesma ordem e com as contagens refeitas (FR-069)                                                                                                              |

## Garantias, cada uma com teste

1. A mesma casa, com as listas embaralhadas, dá o mesmo relatório.
2. Nenhuma `key` repetida. Identidades iguais em coleções diferentes não se misturam.
3. Nenhum valor não finito.
4. A entrada continua igual, conferida com objetos congelados.
5. `certainty: "possible"` nunca vem com `severity: "conflict"`.
6. O resultado não depende do que ficou guardado de uma chamada anterior.

## Fora do contrato

Textos, nomes, arredondamento, ícones, cores, câmera e "em andamento" são da tela.
