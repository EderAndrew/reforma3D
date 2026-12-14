# @repo/geometry

Núcleo geométrico do Reforma3D. Calcula comprimentos, áreas e relações a partir de dados, sem interface, 3D,
navegador ou servidor. É a única fonte das medidas do produto
([SPEC-002](../../specs/002-geometry-core/spec.md)).

**Estado atual**: completo para uma residência de um pavimento, com paredes, ambientes, limites virtuais, aberturas, superfícies, cotas,
rascunhos, validação, gravação e leitura. Nenhuma parte do produto o usa ainda: a primeira será a visualização 3D, na SPEC-003.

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

### Criar um projeto

Não há construtores: monte um objeto com a forma do [schema](../../specs/002-geometry-core/contracts/project-schema.md) e passe-o por
`validateProject`. Todos os campos são obrigatórios, inclusive as listas vazias. Quem cria os dados escolhe os identificadores.

Um depósito de 3,00 × 2,50 m por dentro, com paredes de 100 mm. Os pontos ficam no eixo, a 50 mm de cada face:

```ts
import { analyzeProject } from "@repo/geometry/analysis";
import { validateProject } from "@repo/geometry/validation";

// De onde a medida veio (`plan`, `user`, `inferred` ou `derived`) e se foi confirmada
const measured = <Value>(value: Value) => ({
  value,
  source: "user",
  status: "unconfirmed",
});
const wall = (
  id: string,
  [x1, y1]: [number, number],
  [x2, y2]: [number, number],
) => ({
  id,
  start: measured({ x: x1, y: y1 }),
  end: measured({ x: x2, y: y2 }),
  thickness: measured(100),
  height: measured(2700),
  baseElevation: measured(0),
});

const result = validateProject({
  schemaVersion: 1,
  kind: "project",
  id: "storage",
  name: "Depósito",
  unit: "mm",
  // No sentido anti-horário, o lado de dentro é sempre o esquerdo
  walls: [
    wall("south", [-50, -50], [3050, -50]),
    wall("east", [3050, -50], [3050, 2550]),
    wall("north", [3050, 2550], [-50, 2550]),
    wall("west", [-50, 2550], [-50, -50]),
  ],
  rooms: [
    {
      id: "storage",
      name: "Depósito",
      walls: ["south", "east", "north", "west"].map((wallId) => ({
        wallId,
        side: "left",
      })),
    },
  ],
  openings: [],
  virtualBoundaries: [],
  dimensions: [],
});

if (result.ok) {
  const [room] = analyzeProject(result.value).rooms;
  if (room?.available) {
    room.usableAreaMm2; // 7_500_000: 3,00 × 2,50 m
    room.perimeterMm; // 11_000
    room.isConfirmed; // false: nenhuma medida foi confirmada
  }
}
```

### Interface pública

| Subcaminho                  | Conteúdo                                                                                                  |
| --------------------------- | --------------------------------------------------------------------------------------------------------- |
| `/units`                    | Conversão entre mm, cm e m, e de mm² para m²                                                              |
| `/shapes`                   | Tipos: ponto, vetor, segmento, polígono, limites e relações                                               |
| `/primitives`               | Distância, ponto médio, direção, ângulo, projeção, colinearidade, polígonos, limites e ponto interno      |
| `/relations`                | Relação entre dois segmentos e entre ponto e polígono                                                     |
| `/issues`                   | `Result`, `Issue` e os códigos de erro                                                                    |
| `/limits`                   | Limites de segurança e tolerâncias                                                                        |
| `/project`                  | Tipos do modelo: `Project`, `Draft`, `Wall`, `Room`, `Opening`, `WallFace`, etc.                          |
| `/reverse-wall`             | Inverter o sentido de uma parede sem mudar a casa, inclusive nas cotas                                    |
| `/move-wall`                | Deslocar uma parede em paralelo, com o que está ligado a ela, ou dizer por que não dá                     |
| `/opening-links`            | Aberturas que passaram a ligar outros ambientes depois de uma edição                                      |
| `/clearances`               | Distâncias livres de uma parede, face a face, por ambiente                                                |
| `/pending-positions`        | Posições ainda não confirmadas ligadas a uma parede                                                       |
| `/opening-position`         | Distância de uma abertura até o canto, e a posição que dá essa distância                                  |
| `/analysis`                 | `analyzeProject`: paredes, corpos das paredes, ambientes, aberturas, superfícies, totais, cotas e limites |
| `/validation`               | `validateProject`: validação completa. `validateDraft`: só a estrutura mínima                             |
| `/serialization`            | Gravar e ler em JSON: `serializeProject`, `deserializeProject`, `serializeDraft` e `deserializeDraft`     |
| `/equivalence`              | `areEquivalent`: os mesmos dados, em qualquer ordem                                                       |
| `/fixtures/rooms`           | Ambientes fictícios de referência, com resultados calculados à mão                                        |
| `/fixtures/dimensions`      | Fixture I (cotas), com resultados feitos à mão                                                            |
| `/fixtures/draft`           | Fixture L (rascunho com problemas), com os erros e medidas esperados                                      |
| `/fixtures/reference-house` | Fixture F (casa de referência), com resultados feitos à mão                                               |
| `/fixtures/invalid`         | Fixture G (projetos inválidos), com o erro esperado de cada caso                                          |
| `/fixtures/integrated`      | Fixtures H (ambientes integrados) e J (divisória), com resultados feitos à mão                            |
| `/fixtures/openings`        | Fixtures E (porta e janela) e K (passagem), com resultados feitos à mão                                   |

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

## Modelo de paredes e junções

Decisões na [ADR-0005](../../docs/adr/0005-paredes-juncoes-e-ambientes.md).

- **Segmento**: os pontos da parede ficam no **eixo central**. As faces ficam a meia espessura: `left` e `right`, olhando
  do início para o fim. Para criar uma parede a partir da medida interna, desloque o eixo meia espessura para fora.
- **Medidas**: cada uma tem `value`, `source` (de onde veio) e `status` (se foi confirmada). Só um rascunho aceita
  `unknown`, sempre com `value: null`.
- **Dois comprimentos**: o de **referência** é o do eixo. O **efetivo** é o de cada trecho de face, já com os cantos. Em um
  ambiente de 4,00 m com paredes de 150 mm, o eixo tem 4,15 m, a face de dentro 4,00 m e a de fora 4,30 m.
- **Junções**: são derivadas das posições, nunca gravadas, e não dividem a parede.

| Encontro                          | Resultado                                                       |
| --------------------------------- | --------------------------------------------------------------- |
| L, T, cruz ou diagonal            | Um canto em cada lado, com qualquer espessura                   |
| Continuação com a mesma espessura | Sem canto                                                       |
| Continuação com outra espessura   | Degrau, contado como extremidade livre da parede mais grossa    |
| Ponta sem encontro                | Extremidade livre, com a espessura inteira                      |
| Ângulo menor que 15°              | `junction.angle_unsupported`                                    |
| Canto a mais de 4 espessuras      | `junction.angle_unsupported`. Ocorre em paredes quase alinhadas |
| Ponta no corpo, mas fora do eixo  | `junction.misaligned`, com a distância até o eixo               |
| Pontas próximas em cadeia         | `junction.ambiguous`                                            |
| Corpos que se invadem             | `wall.body_overlap`                                             |

Paredes que só se encostam são aceitas. Nada é corrigido em silêncio: as coordenadas informadas não mudam.

## Modelo de ambientes

O ambiente guarda só o nome e o **conjunto de faces** que o limitam, em qualquer ordem. Não guarda polígono nem área: eles são
derivados das paredes, e mover uma parede atualiza o ambiente ou gera erro.

```ts
{ id: "bedroom", name: "Quarto", walls: [{ wallId: "south", side: "left" } /* … */] }
```

- **Válido**: exatamente um contorno fechado tem essas faces. Uma face a menos ou a mais é erro.
- **Parede compartilhada**: existe uma vez. Um ambiente cita `left`, e o outro, `right`. O mesmo lado pode dar para vários
  ambientes.
- **Inverter uma parede**: use `reverseWall`, que troca os pontos e também os lados citados.
- **Nada é criado sozinho**: um espaço fechado sem ambiente declarado fica marcado como não atribuído.

| Situação                                              | Erro                                                            |
| ----------------------------------------------------- | --------------------------------------------------------------- |
| As faces não fecham um espaço                         | `room.boundary_open`, com a distância da ponta solta, quando há |
| Faltam ou sobram faces, ou há lados trocados          | `room.boundary_mismatch`, com as duas listas, como `left:west`  |
| Mais de um contorno com as mesmas faces               | `room.boundary_ambiguous`                                       |
| Dois ambientes no mesmo contorno                      | `room.overlap`                                                  |
| Área de até 100 cm², ou paredes que consomem o espaço | `room.degenerate`                                               |
| Parede inexistente                                    | `reference.not_found`                                           |
| Parede, grupo ou pilar isolado dentro dele            | `room.hole_unsupported`, com as paredes e o ambiente            |

Um ambiente com erro não tem área nem perímetro: traz as causas, inclusive quando o erro é de uma parede ou de um limite virtual.

### Divisórias

Uma parede que sai do limite e termina dentro do ambiente não precisa de regra própria. O ambiente cita as duas faces dela, `left` e
`right`. A área desconta só o corpo da divisória, e o perímetro inclui as duas faces e a ponta livre, sem contar a junção duas vezes.
Na Fixture J, 19,80 m² e 22,00 m. Uma divisória em L tem só uma ponta livre. Uma que encosta nas duas paredes deixa de ser divisória
e separa dois espaços.

Uma parede ou um pilar isolado dentro de um ambiente criaria um vazio interno, que não é aceito. O pilar não tem entidade própria: é
uma parede curta e grossa. Fora de qualquer ambiente declarado, a parede isolada é aceita.

## Limites virtuais

Separam dois ambientes sem parede, como sala e cozinha integradas. Não têm espessura nem altura, não geram superfície e não aceitam
aberturas.

```ts
{ id: "living-kitchen", start: /* medida de ponto */, end: /* medida de ponto */, roomIds: ["living", "kitchen"] }
```

- **Pontas**: ficam no eixo de uma parede, que pode ser a ponta livre dela, ou na ponta de outro limite virtual. A medida começa
  onde a linha sai do corpo das paredes: na Fixture H, 4,15 m entre eixos dão 4,00 m de limite.
- **Ambientes**: o limite cita os dois. O ambiente **não** o cita de volta. Para o ambiente, o conjunto é as faces que ele declara
  mais os limites que o citam.
- **Perímetro**: o ambiente informa `perimeterMm`, a parte com parede em `wallPerimeterMm` e a virtual em `virtualPerimeterMm`.
- **Nada é criado sozinho**: um lado sem parede e sem limite declarado deixa o ambiente aberto.

| Situação                                                     | Erro                                                         |
| ------------------------------------------------------------ | ------------------------------------------------------------ |
| Mais curto que 10 mm                                         | `virtual_boundary.zero_length`                               |
| Igual a outro, em qualquer sentido                           | `virtual_boundary.duplicate`                                 |
| Sobre parte de outro limite                                  | `virtual_boundary.overlaps_virtual`                          |
| Todo dentro do corpo das paredes, ou rente a uma face        | `virtual_boundary.overlaps_wall`                             |
| Cruza outro limite, termina no meio dele ou atravessa parede | `virtual_boundary.crossing`                                  |
| Ponta fora de parede e de outro limite                       | `virtual_boundary.dangling`, com a parede mais próxima       |
| Pontas soltas próximas que não coincidem todas entre si      | `junction.ambiguous`                                         |
| O mesmo ambiente dos dois lados                              | `virtual_boundary.same_room`                                 |
| Ambiente inexistente                                         | `reference.not_found`                                        |
| Não separa os dois ambientes citados                         | `virtual_boundary.room_mismatch`, com os vizinhos de verdade |

Um limite com erro deixa sem medida os ambientes que ele cita e os que ficam dos lados dele. Um limite encadeado a outro com erro
herda a causa, sem erro novo.

## Aberturas

Porta (`door`), janela (`window`) ou passagem (`passage`), sempre em uma parede. O vão é retangular e atravessa a parede toda.

```ts
{ id: "front-door", type: "door", wallId: "south", offset, width, height, elevation } // medidas em mm
```

- **Posição**: `offset` é a distância, no eixo, do início da parede até a borda mais próxima do vão. Não depende da face nem do
  ambiente. Ao inverter a parede, `reverseWall` troca o valor por `comprimento − offset − largura`, e o vão fica no mesmo lugar.
- **Elevação**: medida a partir da base da parede. Porta e passagem ficam em zero. Uma janela fica em zero ou acima.
- **Passagem**: é um vão sem porta. Segue as regras da porta, mas continua `passage` no modelo, nos erros e nas consultas. Nunca
  vira porta nem é contada como uma. Também não é limite virtual: os dois ambientes continuam separados pela parede.
- **Horizontal**: o vão cabe no eixo e em um trecho de **cada** face, entre junções. Tocar a junção, a ponta livre ou o fim da
  parede é válido. Invadir o encontro com outra parede é erro, mesmo dentro do comprimento, porque o vão ficaria obstruído. Um limite
  virtual que encosta no vão não o obstrui.
- **Vertical**: de `elevation` a `elevation + height`, dentro da altura da parede. Tocar a base ou o topo é válido.
- **Sobreposição**: duas aberturas na mesma parede só se sobrepõem quando os vãos se cruzam na horizontal **e** na vertical.
  Tocar-se é válido.
- **Sem regra de obra**: o pacote não sugere vergas, larguras mínimas nem outros requisitos estruturais (FR-075).

| Situação                                               | Erro                                                    |
| ------------------------------------------------------ | ------------------------------------------------------- |
| Tipo diferente dos três                                | `schema.invalid_value`. Não é convertido em porta       |
| Largura ou altura zero, negativa ou acima de 20.000 mm | `opening.invalid_size`                                  |
| Posição negativa                                       | `opening.invalid_offset`                                |
| Janela com elevação negativa                           | `opening.invalid_elevation`                             |
| Porta ou passagem com elevação diferente de zero       | `opening.elevation_not_zero`, com o tipo. Sem correção  |
| Parede inexistente                                     | `reference.not_found`                                   |
| Identificador de limite virtual no lugar da parede     | `opening.virtual_boundary_host`                         |
| Além do fim da parede ou acima do topo                 | `opening.out_of_bounds`, com `direction` e o limite     |
| Invade uma junção                                      | `opening.junction_conflict`, com as paredes do encontro |
| Cruza outra abertura na horizontal e na vertical       | `opening.overlap`, com os dois identificadores          |

Um erro não gera outros em cascata. Uma abertura com medida inválida não passa pelas regras geométricas, e as aberturas de uma
parede com erro próprio, ou de encontro com outra parede, não são conferidas contra ela. Se só falta a altura da parede, apenas a regra
vertical deixa de rodar.

## Áreas

Cada área tem um nome, e nenhuma substitui outra.

| Área                      | Plano      | Campo                       | O que é                                                            |
| ------------------------- | ---------- | --------------------------- | ------------------------------------------------------------------ |
| Útil interna              | Horizontal | `rooms[].usableAreaMm2`     | Dentro das faces do ambiente, sem paredes nem a espessura nos vãos |
| Útil total                | Horizontal | `totalUsableArea`           | Soma das áreas úteis. **Não** é área construída                    |
| Bruta de superfície       | Vertical   | `surfaces[].grossAreaMm2`   | Comprimento efetivo do trecho × altura da parede                   |
| De aberturas              | Vertical   | `surfaces[].openingAreaMm2` | Só a parte dos vãos dentro do trecho                               |
| Líquida de superfície     | Vertical   | `surfaces[].netAreaMm2`     | Bruta menos aberturas. Nunca negativa                              |
| Do vão                    | Vertical   | `openings[].areaMm2`        | Largura × altura, contada uma vez                                  |
| **Ocupada por paredes**   | Horizontal | Não calculada               | Projeção das paredes no piso. Não é a área das superfícies delas   |
| **Externa da edificação** | Horizontal | Não calculada               | Dentro do contorno externo. Não é a soma das áreas úteis           |

As duas últimas são só definidas, para ninguém usar outra no lugar delas. Somar áreas úteis não dá a externa: faltam as paredes.

### Superfícies

Cada item de `surfaces` é um **trecho de face** (`kind: "face"`) ou uma **extremidade livre** (`"free-end"`), ligado a uma parede, a um
lado e ao espaço para onde dá. Não tem identificador, porque muda com a geometria.

```ts
import { analyzeProject } from "@repo/geometry/analysis";
import { doorAndWindow } from "@repo/geometry/fixtures/openings";

const { surfaces } = analyzeProject(doorAndWindow.project);
const inner = surfaces.find(
  ({ wallId, side }) => wallId === "south" && side === "left",
);
if (inner?.available) {
  inner.grossAreaMm2; // 10_800_000: 4,00 × 2,70 m
  inner.openingAreaMm2; // 2_880_000: porta de 1,68 m² e janela de 1,20 m²
  inner.netAreaMm2; // 7_920_000
}
```

- **Encontros**: o contato de uma parede com outra não é superfície. Na Fixture J, a face sul perde os 0,10 m da divisória.
- **Altura**: cada trecho usa a da própria parede. Um ambiente pode ter várias e não informa uma altura única.
- **Aberturas**: descontam dos dois lados da parede. Um vão diante de dois ambientes integrados desconta de cada trecho só a parte
  dele, e as partes somam a área do vão. As pontas livres nunca têm desconto. Um vão que passa até 1 mm da junção, o que é aceito,
  desconta só até ela.
- **Limites virtuais** não geram superfície.
- **`openings[].deductions`** diz de quais trechos cada abertura é descontada, quanto e onde: `start` e `end` são as pontas do vão
  sobre a face, no sentido dela.
- **`totalUsableArea`**: com `complete: true`, traz `usableAreaMm2`. Se algum ambiente ficou sem medida, traz
  `partialUsableAreaMm2`, que é `null` quando nenhum foi medido, e `excludedRoomIds`. Só conta ambientes declarados. Sem nenhum, o
  total é zero.

### Corpos das paredes

`wallBodies` traz a forma de cada parede em planta, para quem desenha a casa ([ADR-0008](../../docs/adr/0008-corpos-das-paredes-e-vaos.md)).
Cada corpo é um polígono no sentido anti-horário, e cada lado é uma superfície da lista `surfaces` (`kind: "surface"`) ou o contato com
outra parede (`kind: "contact"`, com o `wallId` dela).

- **Encontros**: paredes que terminam juntas dividem o canto na diagonal. Uma parede que passa fica com o miolo, e as outras param na face
  dela. Entre várias que passam, vence a mais grossa e, em empate, o menor identificador, e a outra fica com dois corpos.
- **Cobertura**: os corpos não se sobrepõem e cobrem exatamente a região das paredes. Cada superfície aparece em um só lado, e todo contato
  tem o par no corpo da outra parede, em sentido oposto.
- **Sem medida nova**: é só forma. A área ocupada por paredes continua não calculada (FR-085), e nenhuma área existente depende dos corpos.
- **Vazio** quando a planta não foi calculada ou alguma parede tem erro.

Na Fixture F, os oito corpos somam 6,30 m², que é 10,30 × 6,40 − 59,62.

### Quando não há medida

Um item com `available: false` traz `causes` no lugar dos números. Não some os demais como se o total fosse completo.

| Problema                                                                                  | Ficam sem medida                                                                |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Ambiente com erro no contorno reconhecido                                                 | As superfícies voltadas para ele                                                |
| Parede em conflito com outra                                                              | Todas as superfícies dos contornos que passam por ela                           |
| Altura ou base inválida ou desconhecida                                                   | As superfícies e as aberturas da parede. As áreas úteis continuam               |
| Abertura com erro ou medida desconhecida                                                  | As faces da parede dela e as outras aberturas dessas faces                      |
| Ponto, espessura ou comprimento inválido ou desconhecido, ou limite de paredes ou junções | Tudo. `surfaces` fica vazio, e as causas estão em `walls`, `rooms` e `openings` |

Na última linha, `walls[].referenceLengthMm` continua, porque só depende dos dois pontos da parede. É `null` quando um deles é desconhecido.

Uma abertura em parede inexistente não muda nenhuma superfície: só ela fica sem medida.

## Cotas

Uma cota é um comprimento **declarado** entre duas faces, como o que está escrito na planta. Ela serve para conferir a geometria: não
altera paredes, não entra em nenhum cálculo e não corrige nada (FR-099).

```ts
{
  id: "width",
  from: { wallId: "west", side: "left" },
  to: { wallId: "east", side: "left" },
  value: 4000, // mm
  source: "plan", // "plan" | "user" | "inferred"
  status: "confirmed", // "confirmed" | "unconfirmed"
}
```

As duas faces precisam ser paralelas, estar voltadas uma para a outra e limitar **o mesmo ambiente declarado**. Uma cota sempre tem valor:
uma medida desconhecida é ausência de cota. Cada item de `dimensions` em `analyzeProject` traz informações separadas:

| Campo                                  | O que é                                                                                          |
| -------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `declaredMm`, `source`, `status`       | A cota, como informada                                                                           |
| `calculatedMm`                         | A distância na geometria atual                                                                   |
| `divergenceMm`, `absoluteDivergenceMm` | Declarada − calculada, com sinal e em valor absoluto. Disponíveis em qualquer classificação      |
| `classification`                       | `within-tolerance` até 1 cm, inclusive, e `divergent` acima disso                                |
| `conflictingIds`                       | Cotas das mesmas faces, em qualquer ordem, que diferem desta em mais de 1 cm, confirmadas ou não |
| `isCalculatedConfirmed`                | Se a distância **calculada** é confirmada. Não confunda com `status`, que é o da cota            |

Na Fixture I, de 4,00 × 5,00 m, a cota de 4,00 m tem divergência zero. A de 5,05 m diverge em +50 mm, e a área continua 20,00 m².

| Situação                                                  | Erro                                                                                            |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Valor zero, negativo ou acima de 300.000 mm               | `dimension.invalid_value`                                                                       |
| Parede inexistente                                        | `reference.not_found`                                                                           |
| Faces não paralelas, de costas ou sem ambiente em comum   | `dimension.ambiguous_reference`, com `reason`: `not-parallel`, `not-facing` ou `no-shared-room` |
| Cota **confirmada** a mais de 1 cm da geometria           | `dimension.divergent`, com a declarada, a calculada e a divergência                             |
| Cotas **confirmadas** das mesmas faces que se contradizem | `dimension.conflict`, um por par de faces, com as cotas e os valores extremos                   |

Os dois últimos são da categoria `dimensional` e **não** invalidam o projeto. Sem confirmação, a divergência e o conflito aparecem só
nos campos da cota. Quando a parede ou o ambiente tem erro, a cota fica com `available: false` e as causas, sem erro novo.

## Confirmação das medidas

Origem (`source`) e confirmação (`status`) são separadas. O pacote **nunca confirma** uma entrada. Para confirmar, copie a medida ou a
cota com `status: "confirmed"`, sem mudar valor e origem. Uma medida calculada é confirmada quando todas as entradas dela estão:

| Campo                                | Depende de                                                                                                               |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `walls[].isReferenceLengthConfirmed` | Os dois pontos da parede                                                                                                 |
| `rooms[].isConfirmed`                | Pontos e espessuras das paredes do contorno, e pontos dos limites virtuais dele. Vale para área e perímetro              |
| `virtualBoundaries[].isConfirmed`    | O mesmo, nos dois lados do limite                                                                                        |
| `surfaces[].confirmed.length`        | O mesmo, no contorno do trecho                                                                                           |
| `surfaces[].confirmed.gross`         | O comprimento e a altura da parede                                                                                       |
| `surfaces[].confirmed.net`           | A bruta e todas as medidas das aberturas da parede, mesmo as de outro trecho                                             |
| `dimensions[].isCalculatedConfirmed` | Pontos e espessuras das duas paredes, **ou** uma cota confirmada a até 1 cm. **Nunca** com cotas confirmadas em conflito |

- **Sem propagação**: uma cota confirmada confirma só a distância dela. Não confirma coordenadas, outras distâncias nem áreas.
- **`totalUsableArea`** e **`bounds`** não têm campo próprio. O total é confirmado quando todos os ambientes são.
- **`dimensionallyConfirmed`**: `true` só com todas as entradas e cotas confirmadas, sem erro, divergência nem conflito. Um projeto
  válido pode não ser confirmado: são respostas separadas (FR-095). Um projeto vazio não tem nada a confirmar e dá `true`.

## Apoio à edição

Estas funções não guardam nem validam nada: devolvem um candidato ou uma resposta, e quem edita decide
([SPEC-004](../../specs/004-interactive-residential-editor/contracts/geometry-extension.md), [ADR-0009](../../docs/adr/0009-edicao-por-candidato-e-intencao.md)).

```ts
import { analyzeProject } from "@repo/geometry/analysis";
import { moveWall } from "@repo/geometry/move-wall";
import { changedOpeningLinks } from "@repo/geometry/opening-links";
import { validateProject } from "@repo/geometry/validation";

const result = moveWall(project, {
  wallId: "middle",
  side: "right",
  distanceMm: 100,
});
if (result.ok) {
  const candidate = validateProject(result.project); // a regra não substitui a validação
  // Vazio: nenhuma porta passou a ligar outros ambientes.
  if (candidate.ok)
    changedOpeningLinks(
      analyzeProject(project),
      analyzeProject(candidate.value),
    );
}
```

- **Deslocar**: só paredes horizontais ou verticais, com as duas pontas apoiadas em paredes perpendiculares. As ligadas crescem ou encolhem, e os limites virtuais
  acompanham. As aberturas das ligadas ficam paradas na casa: a posição só é recalculada quando a ponta que anda é o início da parede. Encontro, parede, limite
  virtual ou vão no caminho recusam o pedido, com o primeiro obstáculo. Nada é ajustado para caber.
- **Por que conferir as ligações**: a validação aceita plantas que ninguém pediu. Na Fixture F, mover `bath-west` 1,50 m é válido, mas a porta do banheiro passaria a abrir
  para a lavanderia.
- **Origem**: as pontas da parede deslocada ficam com `user`, e o que acompanha, com `derived`. Tudo o que muda deixa de ser confirmado, e o resto continua o mesmo objeto.
- **Distância livre**: a face paralela vista pelo maior trecho, sem nada no meio. Ambientes ligados por limite virtual são um só espaço. Não é cota e não serve para
  encaixe de móveis.
- **Recusas** têm motivo próprio e não são `Issue`.

## Validação, gravação e leitura

`validateProject` é o único caminho de um dado desconhecido para `Project`. O tipo do TypeScript e a marca `kind: "project"` não provam
nada, por isso gravar e ler também validam.

```ts
import { deserializeProject } from "@repo/geometry/serialization";

const result = deserializeProject(text);
if (result.ok) {
  result.value; // Project
} else if (result.outcome === "incomplete") {
  result.issues; // só faltam medidas
} else {
  result.issues; // há ao menos um erro. `truncated` avisa quando passam de 100
}
```

| Ordem | Verifica                                                                       | Se falhar                            |
| ----- | ------------------------------------------------------------------------------ | ------------------------------------ |
| 1     | Tamanho do texto e JSON bem formado                                            | Para                                 |
| 2     | Profundidade, total de valores, ciclos, e só objetos e listas simples          | Para                                 |
| 3     | `schemaVersion`                                                                | Para, sem interpretar o restante     |
| 4     | Quantidade de itens em cada coleção                                            | Para                                 |
| 5     | Campos, tipos, números finitos e identificadores únicos                        | Para                                 |
| 6     | Faixas, medidas desconhecidas, referências e geometria, todas na mesma passada | Pula só o que depende do dado errado |

- **`incomplete`**: todos os erros são `measurement.unknown`. Completar as medidas ainda pode revelar outros: sem a planta de uma parede,
  nenhum ambiente é conferido.
- **Cotas**: divergência e conflito não invalidam o projeto. Aparecem em `analyzeProject`.
- **Nada é corrigido nem descartado**: um campo a mais reprova o projeto.
- **`areEquivalent`**: compara os dados de dois projetos ou rascunhos, sem tolerância. Todas as listas do formato são conjuntos, e a ordem
  delas não conta. Paredes em sentidos opostos são dados diferentes.

### Rascunhos

Um trabalho inacabado é salvo como **rascunho**, com `kind: "draft"`. Ele tem os mesmos campos do projeto e aceita o que o projeto recusa:
medida desconhecida, valor fora da faixa, referência inexistente e geometria impossível. Nada é corrigido, renomeado nem descartado.

```ts
import { analyzeProject } from "@repo/geometry/analysis";
import { deserializeDraft } from "@repo/geometry/serialization";
import { validateProject } from "@repo/geometry/validation";

const result = deserializeDraft(text);
if (result.ok) {
  const draft = result.value; // Draft: lido, mas não validado
  analyzeProject(draft).issues; // tudo o que falta ou está errado
  validateProject({ ...draft, kind: "project" }); // único caminho para Project
}
```

- **Medida desconhecida**: `{ value: null, source: null, status: "unknown" }`. Nunca use zero no lugar. Uma cota sempre tem valor, que no
  rascunho pode ser zero ou negativo, com o erro na análise.
- **Estrutura mínima**: as ordens 1 a 5 da tabela acima valem também para rascunhos, e uma falha reprova o documento inteiro, ao gravar e
  ao ler. Identificador repetido, campo inesperado, número não finito e limite excedido não são salvos.
- **Marcas separadas**: `deserializeProject` recusa um rascunho, e `deserializeDraft`, um projeto. Não há promoção automática.
- **Análise**: só o que não depende de um problema tem medida. O total de áreas vem como parcial, com os ambientes que ficaram de fora.
  Sem um ponto ou a espessura de uma parede, nenhum ambiente é medido: não há como saber onde ela interfere.
- **Junções demais**: acima de 1.000, o rascunho é salvo e lido, mas a análise traz só `limit.exceeded` e nenhuma área.

O formato está no [contrato do schema](../../specs/002-geometry-core/contracts/project-schema.md).

## Casa de referência

`referenceHouse` é uma casa fictícia de 10,00 × 6,10 m por dentro, com cinco ambientes, para outros módulos usarem em testes e exemplos. A
[planta e as contas](../../specs/002-geometry-core/contracts/fixtures.md) estão no contrato.

```ts
import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";

const { rooms, surfaces, openings, bounds } = analyzeProject(
  referenceHouse.project,
);
// rooms: polígono do piso. surfaces: trechos de parede. openings: vãos. bounds: enquadramento
referenceHouse.expected.totalUsableAreaMm2; // 59_620_000
```

`invalidCases` traz um projeto inválido por regra, cada um com um único erro.

## Tolerâncias

Cada uma tem um só uso. Não reaproveite em outra finalidade.

| Constante                           | Valor      | Uso                                                                     |
| ----------------------------------- | ---------- | ----------------------------------------------------------------------- |
| `COMPUTATION_EPSILON_MM`            | 10⁻⁶ mm    | Erro binário, elevação zero, toque entre aberturas, limite das cotas    |
| `COINCIDENCE_TOLERANCE_MM`          | 1 mm       | Pontos coincidentes, ponto sobre segmento, vão na junção                |
| `PARALLEL_TOLERANCE_RAD`            | 0,001 rad  | Segmentos paralelos, junto com a distância de 1 mm, e faces de uma cota |
| `MIN_SHARED_STRETCH_MM`             | 10 mm      | Separar sobreposição de canto, quando não há paralelismo                |
| `MIN_JUNCTION_ANGLE_RAD`            | 15°        | Menor ângulo entre paredes vizinhas                                     |
| `MAX_CORNER_DISTANCE_RATIO`         | 4          | Distância do canto, em espessuras da parede mais grossa                 |
| `MIN_ROOM_AREA_MM2`                 | 10.000 mm² | Ambiente sem área                                                       |
| `AREA_EPSILON_MM2`                  | 1 mm²      | Comparar áreas                                                          |
| `DIMENSION_DIVERGENCE_TOLERANCE_MM` | 10 mm      | Classificar cotas. Não vale para móveis                                 |

`innermostPoint`, em `/primitives`, devolve o ponto interno mais distante dos lados de um polígono, com precisão de 10 mm, e essa distância.
Não presume que o centroide esteja dentro. A precisão serve para posicionar uma câmera e não é tolerância da geometria. Examina no
máximo 10.000 células: um polígono feito para ser lento recebe o melhor ponto encontrado, ainda dentro e com a distância exata, mas talvez a
mais de 10 mm do ótimo.

Dois pontos a até 1 mm são o mesmo ponto. Um segmento desse tamanho não tem direção, e a operação devolve
`segment.zero_length`.

## Limites de segurança

Recusam entradas abusivas antes dos cálculos. **Não** são capacidade comprovada. Os valores estão em `/limits`, e o `tests/limits.test.ts`
confere cada um no máximo e logo além.

| Item                                         | Limite                                              |
| -------------------------------------------- | --------------------------------------------------- |
| Coordenada                                   | −100.000 a 100.000 mm em cada eixo                  |
| Paredes, aberturas                           | 200 de cada                                         |
| Ambientes, limites virtuais                  | 50 de cada                                          |
| Cotas                                        | 300                                                 |
| Faces por ambiente                           | 400                                                 |
| Junções                                      | 1.000, contadas durante a busca                     |
| Vértices de um polígono ou contorno          | 1.000                                               |
| Comprimento de parede e de limite virtual    | Ao menos 10 mm                                      |
| Espessura e altura de parede                 | 10 a 1.000 mm, e 100 a 10.000 mm                    |
| Elevação da base da parede                   | 0 a 10.000 mm                                       |
| Largura ou altura de abertura, valor de cota | Até 20.000 mm, e até 300.000 mm                     |
| Identificador, nome                          | 1 a 64 caracteres, e 1 a 100                        |
| Estrutura                                    | 10 níveis e 50.000 valores                          |
| Texto JSON                                   | 1.048.576 caracteres                                |
| Erros devolvidos                             | 100, com `truncated`, e textos de até 64 caracteres |

Em um rascunho, as faixas de comprimento, espessura, altura, elevação, abertura e cota não impedem salvar: o erro aparece na análise.

`analyzeProject`, `reverseWall` e `areEquivalent` esperam dados que já passaram por `validateProject` ou `validateDraft`. O conteúdo das
plantas é privado: nomes e identificadores podem aparecer nos erros, e quem os exibir ou registrar responde por isso.

## Custo

| Operação                                                       | Custo                                               |
| -------------------------------------------------------------- | --------------------------------------------------- |
| Pontos, vetores, segmentos e `classifySegments`                | Constante                                           |
| `boundsOf`                                                     | O(n)                                                |
| Polígonos e `classifyPointInPolygon`, com a validação incluída | O(n²), até 1.000 vértices                           |
| Faces e junções de todas as paredes                            | O(n²), até 200 paredes e 1.000 junções              |
| Ambientes                                                      | O(ambientes × faces dos contornos)                  |
| Limites virtuais                                               | O(limites² + limites × lados), até 50               |
| Aberturas                                                      | O(aberturas² + aberturas × lados), até 200          |
| Superfícies                                                    | O(trechos × aberturas da mesma parede)              |
| Corpos das paredes                                             | O(lados × superfícies da parede + contatos × lados) |
| Cotas                                                          | O(cotas × ambientes + cotas²), até 300              |
| Vazios internos                                                | O(contornos² × vértices)                            |
| Deslocar uma parede, posições pendentes                        | O(paredes + aberturas + limites)                    |
| Distâncias livres de uma parede                                | O(trechos dela × superfícies à frente)              |
| Barreiras antes do schema                                      | O(valores), até 50.000                              |

Cada função de polígono valida de novo, porque pode receber qualquer dado. Os limites protegem contra entradas
abusivas e **não** prometem desempenho. As medições, com máquina e método, estão em
[performance.md](../../specs/002-geometry-core/validation/performance.md). Para repetir: `pnpm --filter @repo/geometry bench`.

## Limitações

- Um texto JSON com o mesmo campo repetido vale pelo último, como em `JSON.parse`, sem aviso.
- `validateProject` e `validateDraft` recusam _getters_, mas não reconhecem um `Proxy`, que executa código de quem o criou. Dados lidos de texto nunca têm um.
- Ambientes com vazio interno não são aceitos (FR-058).
- Onde paredes de alturas ou bases diferentes se encontram, a parte da mais alta que sobra acima do contato não entra nas áreas.
- Uma cota só mede a distância entre duas faces do mesmo ambiente. Não declara o comprimento de uma divisória nem a largura total de
  ambientes separados por um limite virtual.
- Arredondar ao milímetro paredes diagonais curtas, de cerca de 1 m, pode inclinar uma em relação à outra mais que a tolerância, e a cota
  entre elas é recusada.
- Só polígonos simples, com lados retos e sem vazios.
- Coordenadas de até 100 m da origem, em cada eixo.
- Duas paredes seguidas, de espessuras diferentes, só se alinham pelo eixo, e não por uma das faces.
- Um polígono que encosta em si mesmo, a até 1 mm, é recusado.

## Organização e testes

```text
limits, issues, units          base, usada por todas as camadas
math/shapes                    tipos
math/planar, math/checks       fórmulas e verificações internas, fora da interface pública
math/primitives, math/relations
project/schema, project/types  formato do projeto, com Zod, e os tipos derivados dele
geometry/junctions, contours   encontros e percurso das faces
geometry/walls, conflicts      regras de cada parede, ligação das faces com os ambientes e erros entre paredes
geometry/known                 medidas desconhecidas
geometry/virtual-boundaries    regras dos limites virtuais
geometry/cuts                  corte dos contornos pelos limites virtuais
geometry/openings              regras das aberturas: medidas, limites da parede, junções e sobreposição
geometry/rooms                 correspondência entre ambientes e contornos, vazios e vizinhos dos limites
geometry/wall-bodies           forma de cada parede em planta, a partir dos cantos dos encontros
geometry/attachments           o que está ligado a uma parede
geometry/move-wall             deslocamento por regra fechada
geometry/pending-positions     posições por confirmar ligadas a uma parede
project/reverse-wall           inversão de uma parede
measurement/surfaces           áreas dos trechos e das extremidades livres, e descontos das aberturas
measurement/confirmation       quais medidas derivadas dependem só de entradas confirmadas
measurement/dimensions         cotas comparadas com a geometria, divergência e conflito
measurement/wall-bodies        lados dos corpos ligados às superfícies e aos contatos
measurement/opening-links      para onde cada abertura dá, antes e depois
measurement/clearances         distâncias livres, face a face
measurement/opening-position   posição da abertura pelo canto
measurement/check              todas as regras em uma passada, para a análise e a validação
measurement/analyze            tudo o que é derivado do projeto ou rascunho, inclusive a área útil total
serialization/input-guard      barreiras antes do schema: tamanho, profundidade, ciclos e quantidades
serialization/validate         validação completa do projeto e estrutura mínima do rascunho
serialization/serialize        gravação e leitura em JSON
serialization/equivalence      comparação sem depender da ordem
fixtures/                      ambientes, casa e rascunho de referência, e projetos inválidos
```

O lint só permite imports das camadas abaixo e reprova ciclos, React, Three.js, APIs do Node, `Date` e `Math.random`.
`tests/boundaries.test.ts` prova essas barreiras, e `tests/public-contract.test.ts`, que só os subcaminhos públicos podem ser importados.

```sh
pnpm --filter @repo/geometry test
```

Os valores esperados são feitos à mão. As propriedades, como a área não mudar com rotação, usam entradas variadas com
semente fixa. Os testes ao lado do código conferem cada módulo, e os de `tests/`, só a interface pública. A ligação de cada requisito ao seu
teste está em [traceability.md](../../specs/002-geometry-core/validation/traceability.md).
