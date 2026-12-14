# Contrato: interface pública

Pacote `@repo/geometry`. Só os subcaminhos abaixo podem ser importados. Os nomes podem receber ajustes na
implementação, registrados aqui no mesmo commit. As responsabilidades não mudam sem rever o plano.

| Subcaminho                                                                                             | Responsabilidade                                                                | Símbolos                                                                                                                                                                                                            | Etapa         |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| `/units`                                                                                               | Conversões                                                                      | `toMillimeters`, `fromMillimeters`, `toSquareMeters`                                                                                                                                                                | 002.1         |
| `/shapes`                                                                                              | Tipos das formas e das relações                                                 | `Point`, `Vector`, `Segment`, `Polygon`, `Bounds`, `Orientation`, `SegmentRelation`, `PointLocation`                                                                                                                | 002.1         |
| `/primitives`                                                                                          | Operações com ponto, vetor, segmento, polígono e limites                        | `distance`, `midpoint`, `direction`, `normalize`, `angleBetween`, `projectPointOnSegment`, `areCollinear`, `polygonArea`, `polygonPerimeter`, `polygonOrientation`, `validatePolygon`, `boundsOf`, `innermostPoint` | 002.1         |
| `/relations`                                                                                           | Relações classificadas                                                          | `classifySegments`, `classifyPointInPolygon`                                                                                                                                                                        | 002.1         |
| `/issues`                                                                                              | Tipos de resultado e erro                                                       | `Result`, `Issue`, `IssueCode`                                                                                                                                                                                      | 002.1         |
| `/limits`                                                                                              | Limites e tolerâncias                                                           | Constantes                                                                                                                                                                                                          | 002.1         |
| `/project`                                                                                             | Tipos do modelo                                                                 | `Project`, `Draft`, `Wall`, `Room`, `Opening`, `VirtualBoundary`, `Dimension`, `Measurement`                                                                                                                        | 002.2         |
| `/reverse-wall`                                                                                        | Inversão de parede                                                              | `reverseWall`                                                                                                                                                                                                       | 002.3 a 002.6 |
| `/analysis`                                                                                            | Geometria derivada e medidas                                                    | `analyzeProject`                                                                                                                                                                                                    | 002.3 a 002.6 |
| `/validation`                                                                                          | Validação completa                                                              | `validateProject`, `validateDraft`                                                                                                                                                                                  | 002.7         |
| `/serialization`                                                                                       | Gravação e leitura                                                              | `serializeProject`, `deserializeProject`, `serializeDraft`, `deserializeDraft`                                                                                                                                      | 002.7         |
| `/equivalence`                                                                                         | Comparação semântica                                                            | `areEquivalent`                                                                                                                                                                                                     | 002.7         |
| `/move-wall`, `/opening-links`, `/clearances`, `/pending-positions`, `/opening-position`               | Apoio à edição                                                                  | `wallMoveOf`, `moveWall`, `changedOpeningLinks`, `clearancesOf`, `pendingPositionsOf`, `openingGapOf`, `offsetForGap`                                                                                               | SPEC-004      |
| `/fixtures/rooms`, `/integrated`, `/openings`, `/dimensions`, `/draft`, `/reference-house`, `/invalid` | Fixtures e valores esperados, um subcaminho por arquivo, todos sob `/fixtures/` | `referenceHouse` e demais                                                                                                                                                                                           | 002.2 a 002.8 |

Cada subcaminho aponta para **um só arquivo**, que define todos os seus símbolos. Nenhum arquivo reexporta outro.

`/issues` também traz `IssueCategory`, `IssueEntity`, `IssueList` e `ISSUE_CODES`, úteis para traduzir mensagens.
`createIssue`, `collectIssues` e `failure` ficam no mesmo arquivo, mas são de uso interno do pacote.

`/project` começa na 002.2 com `Project`, `Draft`, `Wall`, `WallSide` e `Measurement`. Os demais tipos entram com as suas
etapas. `Room`, `WallFace` e `VirtualBoundary` entraram na 002.3. `/fixtures/integrated` traz `integratedRooms` (H) e
`partitionedRoom` (J), com `project` e `expected`, que separa a parcela virtual do perímetro. `/fixtures/rooms` traz `rectangularRoom`, `adjacentRooms`, `lShapedRoom` e `diagonalRoom`, cada uma com `project` e
`expected`.

`/analysis` entrou em `exports` no fim da 002.3 (parte 3b), quando o vazio interno passou a ser recusado. A 002.5 acrescentou
`surfaces`, `openings` e `totalUsableArea`. A 002.6 acrescentou `dimensions`, `dimensionallyConfirmed` e a confirmação das medidas, além de
`/fixtures/dimensions`, com `dimensionedRoom` (I).

A parte 7a da 002.7 abriu `/validation` (`validateProject`), `/serialization` (`serializeProject` e `deserializeProject`) e
`/equivalence`. A parte 7b acrescentou `validateDraft`, `serializeDraft`, `deserializeDraft`, a análise de rascunhos e `/fixtures/draft`, com
`unfinishedHouse` (L), que tem `draft` e `expected`.

A 002.8 abriu `/fixtures/reference-house`, com `referenceHouse` (F), que tem `project` e `expected`, e `/fixtures/invalid`, com
`invalidCases` (G). Cada caso tem `name`, `expected` (código, categoria e entidade do único erro) e a entrada, conforme `kind`:
`project` (`input`, para `validateProject`), `json` (`text`, para `deserializeProject`) ou `polygon` (`polygon`, para `validatePolygon`).

`reverseWall(project, wallId)` devolve `Result<Project>`.

As funções de `/units`, `/primitives` e `/relations` conferem a entrada e devolvem `Result`. `distance` é também o
comprimento de um segmento. `boundsOf` devolve `null` sem pontos.

## Como criar e confirmar

- **Criar**: não há construtores. O consumidor monta um objeto com a forma do schema, inclusive os identificadores, e
  `validateProject` devolve a entidade válida.
- **Confirmar**: o consumidor cria uma cópia da medida ou da cota com `status: "confirmed"`. Valor e origem não mudam.
  Nenhuma função do pacote confirma medidas.

## Garantias

- Funções síncronas e puras. Nenhuma altera a entrada, lê relógio ou gera identificadores.
- Todo campo numérico devolvido é finito. Uma medida que não pode ser calculada é
  `{ available: false, causes }`, nunca zero.
- Única configuração global: `z.config({ jitless: true })`, ao carregar `/validation` ou `/serialization` (R-11).

## `analyzeProject(document: Project | Draft)`

Faz o percurso uma só vez e devolve tudo o que é derivado:

| Campo                    | Conteúdo                                                                                                            |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `issues`, `truncated`    | Inconsistências semânticas, referenciais, geométricas e dimensionais                                                |
| `bounds`                 | Retângulo envolvente, alturas mínima e máxima. `null` sem paredes ou com erro que impeça o cálculo                  |
| `walls[]`                | `referenceLengthMm`, trechos de face, extremidades livres e junções                                                 |
| `surfaces[]`             | Trecho ou extremidade: parede, lado, ambiente ou exterior, comprimento efetivo, áreas bruta, de aberturas e líquida |
| `rooms[]`                | Polígono, `usableAreaMm2`, `perimeterMm`, `wallPerimeterMm`, `virtualPerimeterMm` e confirmação                     |
| `virtualBoundaries[]`    | `lengthMm`, só entre as faces das paredes. Nunca gera superfície                                                    |
| `openings[]`             | Tipo, parede, posição e as superfícies que desconta                                                                 |
| `wallBodies[]`           | Corpo de cada parede em planta. Cada lado é uma superfície ou o contato com outra parede (SPEC-003, E1)             |
| `totalUsableArea`        | `usableAreaMm2` se `complete`. Senão, `partialUsableAreaMm2` e `excludedRoomIds`                                    |
| `dimensions[]`           | Declarada, calculada, divergência com sinal e absoluta, classificação, confirmação e conflito                       |
| `dimensionallyConfirmed` | `true` só com todas as entradas e cotas confirmadas, sem divergência nem conflito                                   |

Cada item de `walls` e `rooms` tem `id` e `available`. Com `available: false`, há `causes` no lugar das medidas. Cada trecho de
face traz `space`, com `kind` igual a `room` (e `roomId`), `exterior` ou `unassigned`, que é um espaço fechado sem ambiente
declarado. Traz também `isReliable`, falso quando o contorno passa por uma parede com erro.

Cada item de `surfaces` tem `wallId`, `kind` (`face` ou `free-end`), `side`, `space`, `start` e `end`. Com `available: true`, tem
`lengthMm`, `grossAreaMm2`, `openingAreaMm2` e `netAreaMm2`. Cada item de `openings` tem `id`, `type` e `wallId` e, com
`available: true`, as medidas, `areaMm2` e `deductions`, com a superfície e a área descontada dela. Uma abertura com erro deixa sem
medida as faces da parede dela. `partialUsableAreaMm2` é `null` quando nenhum ambiente tem medida.

Cada item de `dimensions` tem `id`, `from`, `to`, `declaredMm`, `source`, `status` e `conflictingIds`. Com `available: true`, tem
`calculatedMm`, `divergenceMm` (declarada − calculada), `absoluteDivergenceMm`, `classification` (`within-tolerance` ou `divergent`) e
`isCalculatedConfirmed`. `dimension.ambiguous_reference` traz em `details` as faces e `reason`: `not-parallel`, `not-facing` ou
`no-shared-room`.

A confirmação está em `walls[].isReferenceLengthConfirmed`, `rooms[].isConfirmed`, `virtualBoundaries[].isConfirmed` e
`surfaces[].confirmed`, com `length`, `gross` e `net`. Exceto na parede, só existe quando há medida. As regras estão em
[data-model.md](../data-model.md#confirmação-das-medidas-derivadas).

Em um rascunho, só os ambientes sem inconsistência têm medidas. Sem um ponto ou a espessura de uma parede, nenhum é medido, porque não dá para
saber onde ela interfere. `walls[].referenceLengthMm` só depende dos dois pontos: existe mesmo com `available: false`, e é `null` quando um ponto
é desconhecido. O rascunho já precisa ter passado por `validateDraft`. Nenhum campo se chama "área construída".

A SPEC-003 acrescentou, sem mudar nada do que existia ([contrato da extensão](../../003-procedural-3d-rendering/contracts/geometry-extension.md)):

- `wallBodies`: `{ wallId, outline }`, com cada lado `{ kind: "surface", surface }` ou `{ kind: "contact", wallId }`, no sentido anti-horário.
  Vazio quando a planta não foi calculada ou alguma parede tem erro.
- `start` e `end` em cada item de `openings[].deductions`: as pontas do vão naquele trecho, sobre a face e no sentido dela.
- `innermostPoint(polygon)` em `/primitives`: `Result<{ point, clearanceMm }>`, com precisão de 10 mm.

## `validateProject(input: unknown): ProjectResult`

- Único caminho de dados desconhecidos, ou de um rascunho, para `Project`. Roda os cinco níveis.
- Um rascunho só vira projeto quando o consumidor troca `kind` e chama esta função. Não há promoção automática.
- Quando só faltam medidas, `outcome` é `"incomplete"`. Nos demais casos, é `"invalid"`. Um projeto incompleto ainda pode ter erros que
  só aparecem com as medidas: sem a espessura de uma parede, por exemplo, nenhum ambiente é conferido.
- Devolve uma cópia. Aceita divergência e conflito entre cotas, que só aparecem na análise.
- O tipo `ProjectResult` fica em `/validation`.
- `validateDraft(input: unknown): Result<Draft>` confere a estrutura mínima e os limites. Devolve uma cópia. Aceitar não é validar.

## Serialização

- `serializeProject` e `deserializeProject` **sempre validam de novo**. O tipo TypeScript não é prova de validade.
- `serializeDraft` e `deserializeDraft` conferem só a estrutura mínima. O retorno continua sendo `Draft`.
- `deserializeProject` rejeita `kind: "draft"`, e `deserializeDraft` rejeita `kind: "project"`.
- Dados derivados nunca são gravados. Um campo a mais reprova a gravação, em vez de ser descartado.
- `serializeProject` devolve `Result<string>`, sem `outcome`. Um texto acima do limite de leitura não é gravado, nem como
  rascunho.
- `areEquivalent` ignora a ordem dos campos, das coleções e das faces do ambiente, além da ordem de `from` e `to` e
  dos dois ambientes de um limite virtual. A comparação é exata, sem tolerância.
  **Não** considera iguais paredes em sentidos opostos: elas têm as mesmas medidas, mas são dados diferentes.

## Contrato para a SPEC-003

Com `analyzeProject(referenceHouse)`, a renderização obtém polígonos de piso, trechos de face com início e fim,
alturas, aberturas e limites do enquadramento, sem recalcular junções. A transformação de eixos está em R-01 e será
implementada na SPEC-003.

## Acréscimos da SPEC-004

Cinco subcaminhos para a edição, sem mudar nada do que existia. O contrato, com os tipos e as regras, está em
[geometry-extension.md](../../004-interactive-residential-editor/contracts/geometry-extension.md). `/project` ganhou os tipos `EntityRef` e `MeasurementRef`, que citam uma entidade e uma
medida de entrada. A lista de códigos de `/issues` não mudou: recusar um deslocamento não é um erro de projeto.
