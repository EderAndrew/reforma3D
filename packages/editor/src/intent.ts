import type { MeasurementRef, Project } from "@repo/geometry/project";

/**
 * Segunda conferência de uma alteração: o que mudou no projeto é só o que a operação declarou (FR-053, ADR-0009). A
 * validação do Geometry Core aceita plantas válidas que ninguém pediu. Uso interno.
 */

/** Uma medida, ou outro campo de qualquer entidade do projeto. */
export interface DeclaredChange {
  readonly entity: MeasurementRef["entity"] | "room" | "dimension" | "project";
  readonly id: string;
  readonly field: string;
}

const keyOf = ({ entity, id, field }: DeclaredChange): string =>
  JSON.stringify([entity, id, field]);

/** Tudo o que o projeto guarda, campo a campo, sem depender da ordem das listas. */
function contentsOf(project: Project): ReadonlyMap<string, string> {
  const contents = new Map<string, string>();
  const put = (
    entity: DeclaredChange["entity"],
    id: string,
    fields: Readonly<Record<string, unknown>>,
  ) => {
    for (const [field, value] of Object.entries(fields))
      contents.set(keyOf({ entity, id, field }), textOf(value));
  };
  const {
    walls,
    rooms,
    openings,
    virtualBoundaries,
    dimensions,
    ...properties
  } = project;
  put("project", "", properties);
  for (const { id, ...fields } of walls) put("wall", id, { id, ...fields });
  for (const { id, ...fields } of openings)
    put("opening", id, { id, ...fields });
  for (const { id, ...fields } of virtualBoundaries)
    put("virtualBoundary", id, { id, ...fields });
  for (const { id, ...fields } of dimensions)
    put("dimension", id, { id, ...fields });
  for (const { id, name, walls: faces } of rooms)
    put("room", id, {
      id,
      name,
      walls: faces.map(({ wallId, side }) => `${side}:${wallId}`).sort(),
    });
  return contents;
}

/** Um texto igual para o mesmo conteúdo, em qualquer ordem dos campos. */
const textOf = (value: unknown): string =>
  JSON.stringify(value, (_, item: unknown) =>
    typeof item === "object" && item !== null && !Array.isArray(item)
      ? Object.fromEntries(
          Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1)),
        )
      : item,
  );

/** Campos que mudaram, surgiram ou sumiram sem terem sido declarados. Vazio quando a intenção foi respeitada. */
export function undeclaredChanges(
  before: Project,
  after: Project,
  declared: readonly DeclaredChange[],
): readonly string[] {
  const allowed = new Set(declared.map(keyOf));
  const [old, current] = [contentsOf(before), contentsOf(after)];
  return [...new Set([...old.keys(), ...current.keys()])].filter(
    (key) => old.get(key) !== current.get(key) && !allowed.has(key),
  );
}
