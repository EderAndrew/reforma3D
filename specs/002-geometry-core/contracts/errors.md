# Contrato: resultados e erros

## Forma

```ts
type Result<T> =
  { ok: true; value: T } | { ok: false; issues: Issue[]; truncated: boolean };

// Devolvido por validateProject e deserializeProject
type ProjectResult =
  | { ok: true; value: Project }
  | {
      ok: false;
      outcome: "incomplete" | "invalid"; // ver data-model.md
      issues: Issue[];
      truncated: boolean;
    };

interface Issue {
  code: IssueCode; // estável: mudar ou remover é quebra de contrato
  category:
    | "syntax"
    | "structural"
    | "semantic"
    | "referential"
    | "geometric"
    | "dimensional"
    | "limit"
    | "unsupported";
  entity:
    | "project"
    | "wall"
    | "room"
    | "opening"
    | "virtualBoundary"
    | "dimension"
    | "primitive";
  entityId: string | null;
  field: string | null; // caminho, como "walls[3].thickness.value"
  message: string; // pt-BR, texto fixo por código
  details: Readonly<Record<string, number | string | readonly string[]>>;
}
```

- Entrada inválida devolve `Result` e nunca lança exceção. Erro de programação lança.
- `code` e `details` bastam para traduzir a mensagem. Medidas em `details` trazem a unidade no nome, como
  `distanceMm`.
- Textos vindos da entrada são cortados em 64 caracteres.
- São devolvidos até 100 erros. Se houver mais, `truncated` é `true`.
- A ordem é fixa: categoria, tipo de entidade, identificador, código e, no empate, campo e detalhes. Não depende da
  ordem da entrada.
- As categorias seguem os níveis de validação: `syntax`, `limit`, `structural`, `semantic`, `referential`, `geometric`,
  `unsupported` e `dimensional`. As entidades seguem a ordem do tipo `entity`. `null` vem antes de um identificador.

## Códigos

| Categoria     | Códigos                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `syntax`      | `json.invalid`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `structural`  | `schema.missing_version`, `schema.unsupported_version`, `schema.missing_field`, `schema.invalid_type`, `schema.invalid_value`, `schema.unexpected_field`, `schema.not_plain_data`, `schema.circular_reference`, `number.not_finite`, `entity.duplicate_id`                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `limit`       | `limit.exceeded`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `semantic`    | `measurement.unknown`, `wall.invalid_thickness`, `wall.invalid_height`, `wall.invalid_base_elevation`, `opening.invalid_size`, `opening.invalid_elevation`, `opening.invalid_offset`, `opening.elevation_not_zero`, `opening.virtual_boundary_host`, `virtual_boundary.same_room`, `dimension.invalid_value`                                                                                                                                                                                                                                                                                                                                                                                                |
| `referential` | `reference.not_found`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `geometric`   | `segment.zero_length`, `polygon.too_few_points`, `polygon.repeated_points`, `polygon.self_intersecting`, `polygon.zero_area`, `wall.too_short`, `wall.duplicate`, `wall.overlap`, `wall.body_overlap`, `junction.ambiguous`, `junction.misaligned`, `room.boundary_open`, `room.boundary_mismatch`, `room.boundary_ambiguous`, `room.degenerate`, `room.overlap`, `virtual_boundary.zero_length`, `virtual_boundary.duplicate`, `virtual_boundary.dangling`, `virtual_boundary.overlaps_wall`, `virtual_boundary.overlaps_virtual`, `virtual_boundary.crossing`, `virtual_boundary.room_mismatch`, `opening.out_of_bounds`, `opening.overlap`, `opening.junction_conflict`, `dimension.ambiguous_reference` |
| `unsupported` | `junction.angle_unsupported`, `room.hole_unsupported`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `dimensional` | `dimension.divergent`, `dimension.conflict`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

Erros `dimensional` **não** invalidam o projeto. Eles aparecem na análise, e não no resultado da validação.

## Dependência entre verificações

Um erro não produz outros em cascata. Uma parede com espessura inválida gera um erro. Os ambientes que dependem dela
ficam com a medida **indisponível** e apontam a causa, sem repetir o erro.
