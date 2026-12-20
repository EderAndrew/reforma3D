# Contrato: acréscimos em `@repo/editor`

O pacote continua puro (ADR-0009). A barreira de importação passa a aceitar `@repo/furniture/*`, além de `@repo/geometry/*`, `zod` e ele mesmo. Todo símbolo novo entra no teste de contrato público, e o README ganha um exemplo executado com um objeto.

Nada do que existe muda de comportamento numa casa sem objetos. Isso é provado pelos testes atuais, que continuam passando sem mudança nos valores esperados.

## `/house`

```ts
interface House {
  readonly project: Project;
  readonly analysis: ProjectAnalysis;
  readonly appearance: Appearance;
  readonly objects: readonly FurnitureObject[]; // novo
}

function openHouse(
  project: unknown,
  appearance?: unknown,
  objects?: unknown, // novo, padrão []
): OpenHouseResult;
```

- `openHouse` confere os objetos depois do projeto e da aparência: lista com até `MAX_OBJECTS`, cada um por `furnitureObjectSchema` e `checkObject`, identidades únicas. A primeira falha recusa a casa, com o motivo `invalid-objects` e o índice do objeto, sem o nome.
- A ordem é normalizada pela identidade (data-model.md § House).
- `EMPTY_OBJECTS` (`[]` congelado) é exportado, para quem monta uma casa sem objetos usar sempre a mesma referência.

## `/objects` (novo)

| Símbolo                             | Contrato                                                                                                                                                                                   |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `referenceRoomOf(house, point)`     | Identidade do primeiro ambiente, em ordem de identidade, com medidas disponíveis e cujo polígono interno contém o ponto ou o tem na borda (`locatePoint`). `null` = "Fora dos ambientes"   |
| `insertionPointOf(house, roomId)`   | `innermostPoint` do polígono interno do ambiente. `null` se o ambiente não existir ou não tiver medidas disponíveis                                                                        |
| `objectsByRoom(house)`              | Grupos `{ roomId: string \| null, objects }`: ambientes em ordem de nome (comparação `pt-BR`), depois por identidade; `null` por último. Dentro do grupo, por nome e depois por identidade |
| `nextObjectId(objects)`             | `objeto-N` com o menor `N` livre de 1 a 999.999                                                                                                                                            |
| `nextObjectName(objects, typeName)` | O nome do tipo, se livre; senão "Tipo N" com o menor `N ≥ 2` livre                                                                                                                         |
| `ObjectRef`                         | `{ entity: "object"; id: string }`                                                                                                                                                         |

Nenhuma destas funções valida nem analisa o projeto: usam `house.analysis`, já pronta.

## `/edits`

### Operações

```ts
type ObjectEdit =
  | { type: "object-insert"; objectType: FurnitureTypeId; roomId: string }
  | { type: "object-remove"; objectId: string }
  | { type: "object-move"; objectId: string; to: { xMm: number; yMm: number } }
  | {
      type: "object-move";
      objectId: string;
      step: {
        direction: "front" | "back" | "left" | "right";
        distanceMm: 100 | 10;
      };
    }
  | { type: "object-to-room"; objectId: string; roomId: string }
  | { type: "object-rotate"; objectId: string; toDeg: number }
  | { type: "object-rotate"; objectId: string; turn: "left" | "right" }
  | {
      type: "object-size";
      objectId: string;
      dimension: "width" | "depth" | "height";
      valueMm: number;
    }
  | { type: "object-restore-size"; objectId: string }
  | { type: "object-elevation"; objectId: string; valueMm: number }
  | { type: "object-color"; objectId: string; color: string | null }
  | { type: "object-name"; objectId: string; name: string }
  | { type: "object-duplicate"; objectId: string };

type Edit = /* as 11 da SPEC-004 */ ObjectEdit;
```

- `turn: "left"` soma 90° (anti-horário na vista superior), `"right"` subtrai 90°. `toDeg` precisa ser inteiro; é normalizado antes de aplicar (370 → 10, −90 → 270).
- `valueMm` de medida e elevação precisa ser inteiro, como sai de `parseMeters`. `to` precisa ser finito.
- `object-insert` usa `insertionPointOf`. O app escolhe o `roomId` pela ordem do P-05; o editor não sabe o que está selecionado.

### Efeitos

```ts
interface EditEffects {
  readonly kind: "geometry" | "data" | "appearance" | "objects"; // "objects" é novo
  /* os cinco campos da SPEC-004, vazios em "objects" */
  readonly object: {
    readonly id: string;
    readonly change: ObjectChange;
  } | null; // novo, null fora de "objects"
}
```

Em `inserted` e `duplicated`, `object.id` é o do objeto novo.

### Recusas novas

| `reason`             | Quando                                                                    | `by`                      | `limits`              |
| -------------------- | ------------------------------------------------------------------------- | ------------------------- | --------------------- |
| `not-found`          | Objeto ou ambiente que não existe (já existe, agora também para objeto)   | `ObjectRef` ou o ambiente | —                     |
| `invalid-value`      | Não finito, ou fração em medida, elevação ou giro                         | `ObjectRef`               | —                     |
| `out-of-range`       | Fora da faixa do tipo ou do limite global, inclusive elevação mais altura | `ObjectRef`               | A faixa que vale      |
| `outside-envelope`   | Algum canto sairia de ±100.000 mm                                         | `ObjectRef`               | `{ -100000, 100000 }` |
| `too-many-objects`   | Inserir ou duplicar com `MAX_OBJECTS` objetos                             | `null`                    | `{ 0, 200 }`          |
| `no-insertion-point` | O ambiente não tem medidas disponíveis                                    | o ambiente                | —                     |
| `invalid-name`       | Como na SPEC-004, mais controle e direção de texto                        | `ObjectRef`               | `{ 1, 100 }`          |
| `invalid-color`      | Como na SPEC-004                                                          | `ObjectRef`               | —                     |
| `unintended-change`  | A conferência de intenção encontrou outra diferença                       | `ObjectRef`               | —                     |

`unchanged: true` quando nada mudaria: mover para a mesma posição, girar para o mesmo valor, mesmo nome, mesma cor. Exceções: aplicar numa medida o valor que ela já tem, com origem `catalog`, muda a origem para `user` e é efeito (EC-56); restaurar com tudo já no padrão e origem `catalog` é `unchanged`.

### Intenção (ADR-0009)

Depois de montar a casa nova, `checkObjectIntent(before, after, edit)` confere:

1. `after.project === before.project`, `after.analysis === before.analysis` e `after.appearance === before.appearance`.
2. Fora o objeto citado (ou o novo, ou o removido), cada objeto de `after.objects` é **a mesma referência** de `before.objects`.
3. No objeto citado, só mudaram os campos que a operação declara (data-model.md § Edit).

Qualquer outra diferença é `unintended-change`, e a casa anterior fica.

### Edições da casa com objetos (P-16)

As 11 operações da SPEC-004 passam `objects` adiante como **a mesma referência**. Um teste de propriedade aplica sequências delas a uma casa mobiliada e confere a referência e o resultado igual ao da casa sem objetos (SC-009).

## `/history`

- `Snapshot` ganha `objects` e `cost.objects`. O custo usa a deduplicação por referência que já existe, aplicada aos objetos um a um.
- `movedTo` continua reaproveitando a análise quando o projeto é o mesmo objeto; com objetos, a casa reconstituída recebe `objects` do snapshot.
- Limites sem mudança: 100 passos e 16.777.216 caracteres.

## `/house-file`

Ver [house-file-v2.md](house-file-v2.md). `readHouse` lê as versões 1 e 2; `writeHouse` escreve a 2.

## `/limits`

Sem mudança. Os limites de objeto ficam em `@repo/furniture/limits`.

## Teste de contrato

A lista de símbolos públicos ganha os de `/objects`, `EMPTY_OBJECTS` e os tipos `ObjectEdit`, `ObjectChange`, `ObjectRef`. Remover ou renomear qualquer um quebra o teste.
