import { z } from "zod";
import {
  createIssue,
  failure,
  type Issue,
  type IssueCode,
  type IssueEntity,
  type Result,
} from "../issues.ts";
import {
  MAX_COORDINATE_MM,
  MAX_DIMENSIONS,
  MAX_FACES_PER_ROOM,
  MAX_ID_LENGTH,
  MAX_NAME_LENGTH,
  MAX_OPENINGS,
  MAX_ROOMS,
  MAX_VIRTUAL_BOUNDARIES,
  MAX_WALLS,
} from "../limits.ts";

/**
 * Formato do projeto e do rascunho. Contrato: specs/002-geometry-core/contracts/project-schema.md.
 *
 * Aqui ficam só as regras estruturais e os limites, que valem também para rascunhos. Medidas
 * desconhecidas e fora da faixa passam por este schema e são recusadas no nível semântico.
 */

// A CSP proíbe gerar código. A opção por chamada não basta: o Zod ainda testaria `Function` (R-11).
z.config({ jitless: true });

const Id = z.string().min(1).max(MAX_ID_LENGTH);
const Name = z.string().min(1).max(MAX_NAME_LENGTH);
const Coordinate = z.number().min(-MAX_COORDINATE_MM).max(MAX_COORDINATE_MM);
const Position = z.strictObject({ x: Coordinate, y: Coordinate });

/** Origem e confirmação são conceitos separados. "Desconhecida" é ausência de valor (FR-090, FR-091). */
const measurementOf = <Value extends z.ZodType>(value: Value) =>
  z.discriminatedUnion("status", [
    z.strictObject({
      value,
      source: z.enum(["plan", "user", "inferred", "derived"]),
      status: z.enum(["confirmed", "unconfirmed"]),
    }),
    z.strictObject({
      value: z.null(),
      source: z.null(),
      status: z.literal("unknown"),
    }),
  ]);

const WallSchema = z.strictObject({
  id: Id,
  start: measurementOf(Position),
  end: measurementOf(Position),
  thickness: measurementOf(z.number()),
  height: measurementOf(z.number()),
  baseElevation: measurementOf(z.number()),
});

const WallFaceSchema = z.strictObject({
  wallId: Id,
  side: z.enum(["left", "right"]),
});

/** Sem polígono: o limite é derivado das faces citadas, que são um conjunto sem ordem (FR-060). */
const RoomSchema = z.strictObject({
  id: Id,
  name: Name,
  walls: z.array(WallFaceSchema).max(MAX_FACES_PER_ROOM),
});

/**
 * Vão retangular que atravessa a parede. `offset` vai do início da parede à borda mais próxima, no eixo
 * (R-07). Faixas, elevação e posição são regras semânticas e geométricas, conferidas na análise.
 */
const OpeningSchema = z.strictObject({
  id: Id,
  type: z.enum(["door", "window", "passage"]),
  wallId: Id,
  offset: measurementOf(z.number()),
  width: measurementOf(z.number()),
  height: measurementOf(z.number()),
  elevation: measurementOf(z.number()),
});

/** Só o limite virtual cita os ambientes. Eles não o citam de volta (FR-066, R-06). */
const VirtualBoundarySchema = z.strictObject({
  id: Id,
  start: measurementOf(Position),
  end: measurementOf(Position),
  roomIds: z.tuple([Id, Id]),
});

/**
 * Distância declarada entre duas faces (D-12). Sempre tem valor: uma medida desconhecida é ausência de cota
 * (FR-091, EC-48). Não alimenta nenhum cálculo. Faixa e referências são conferidas na análise.
 */
const DimensionSchema = z.strictObject({
  id: Id,
  from: WallFaceSchema,
  to: WallFaceSchema,
  value: z.number(),
  source: z.enum(["plan", "user", "inferred"]),
  status: z.enum(["confirmed", "unconfirmed"]),
});

const ProjectSchema = z.strictObject({
  schemaVersion: z.literal(1),
  kind: z.literal("project"),
  id: Id,
  name: Name,
  unit: z.literal("mm"),
  walls: z.array(WallSchema).max(MAX_WALLS),
  rooms: z.array(RoomSchema).max(MAX_ROOMS),
  openings: z.array(OpeningSchema).max(MAX_OPENINGS),
  virtualBoundaries: z.array(VirtualBoundarySchema).max(MAX_VIRTUAL_BOUNDARIES),
  dimensions: z.array(DimensionSchema).max(MAX_DIMENSIONS),
});

/** A mesma forma, para as duas evoluírem juntas (ADR-0006). Só a marca muda. */
const DraftSchema = ProjectSchema.extend({ kind: z.literal("draft") });

/** Projeto com a forma certa, mas ainda não validado. */
export type ProjectDocument = z.infer<typeof ProjectSchema>;
export type DraftDocument = z.infer<typeof DraftSchema>;

export const parseProjectDocument = (input: unknown): Result<ProjectDocument> =>
  parseDocument(ProjectSchema, input);

/** Um rascunho só passa por este nível. Os demais erros aparecem na análise (FR-106). */
export const parseDraftDocument = (input: unknown): Result<DraftDocument> =>
  parseDocument(DraftSchema, input);

/** Nível estrutural: forma, tipos, valores finitos, limites e identificadores únicos. */
function parseDocument<Document extends ProjectDocument | DraftDocument>(
  schema: z.ZodType<Document>,
  input: unknown,
): Result<Document> {
  const result = schema.safeParse(input);
  if (!result.success)
    return failure(
      result.error.issues.flatMap((issue) => toIssues(issue, input)),
    );
  const { walls, rooms, openings, virtualBoundaries, dimensions } = result.data;
  const repeated = [
    ...findDuplicateIds("walls", walls),
    ...findDuplicateIds("rooms", rooms),
    ...findDuplicateIds("openings", openings),
    ...findDuplicateIds("virtualBoundaries", virtualBoundaries),
    ...findDuplicateIds("dimensions", dimensions),
    ...rooms.flatMap(findRepeatedFaces),
  ];
  if (repeated.length > 0) return failure(repeated);
  return { ok: true, value: result.data };
}

/** Coleção do documento → tipo de entidade usado nos erros. */
const COLLECTIONS = {
  walls: "wall",
  rooms: "room",
  openings: "opening",
  virtualBoundaries: "virtualBoundary",
  dimensions: "dimension",
} as const satisfies Record<string, IssueEntity>;
type Collection = keyof typeof COLLECTIONS;

function findDuplicateIds(
  collection: Collection,
  entities: readonly { id: string }[],
): Issue[] {
  const ids = entities.map(({ id }) => id);
  return repeatedIndexes(ids).map(([id, indexes]) =>
    createIssue({
      code: "entity.duplicate_id",
      entity: COLLECTIONS[collection],
      entityId: id,
      details: {
        fields: indexes.map((index) => formatPath([collection, index, "id"])),
      },
    }),
  );
}

/** As duas faces de uma parede podem limitar o mesmo ambiente. A mesma face, só uma vez. */
function findRepeatedFaces(
  { id, walls }: ProjectDocument["rooms"][number],
  roomIndex: number,
): Issue[] {
  const faces = walls.map(({ wallId, side }) => `${side}:${wallId}`);
  return repeatedIndexes(faces).map(([, indexes]) => {
    const fields = indexes.map((index) =>
      formatPath(["rooms", roomIndex, "walls", index]),
    );
    return createIssue({
      code: "schema.invalid_value",
      entity: "room",
      entityId: id,
      field: fields[1] ?? null,
      details: { fields },
    });
  });
}

/** Textos que aparecem mais de uma vez, com todas as posições. */
function repeatedIndexes(texts: readonly string[]): [string, number[]][] {
  const indexesByText = new Map<string, number[]>();
  texts.forEach((text, index) => {
    const indexes = indexesByText.get(text);
    if (indexes) indexes.push(index);
    else indexesByText.set(text, [index]);
  });
  return [...indexesByText].filter(([, indexes]) => indexes.length > 1);
}

type Path = readonly PropertyKey[];

/** Traduz um erro do Zod. Nenhum texto do Zod chega ao contrato. */
function toIssues(issue: z.core.$ZodIssue, input: unknown): Issue[] {
  const paths =
    issue.code === "unrecognized_keys"
      ? issue.keys.map((key) => [...issue.path, key])
      : [issue.path];
  return paths.map((path) =>
    createIssue({
      code: codeOf(issue, valueAt(input, path)),
      ...entityAt(input, path),
      field: path.length > 0 ? formatPath(path) : null,
    }),
  );
}

function codeOf(issue: z.core.$ZodIssue, received: unknown): IssueCode {
  if (issue.code === "unrecognized_keys") return "schema.unexpected_field";
  // Sem caminho, é a própria entrada, e não um campo dela.
  if (received === undefined && issue.path.length > 0)
    return "schema.missing_field";
  if (typeof received === "number" && !Number.isFinite(received))
    return "number.not_finite";
  if (issue.code === "invalid_type") return "schema.invalid_type";
  // `roomIds` tem sempre dois itens: outra quantidade é forma errada, e não limite de segurança (EC-39).
  if (issue.path.at(-1) === "roomIds") return "schema.invalid_value";
  // O único mínimo de texto é não ser vazio. Os demais mínimos e máximos são limites de segurança.
  if (
    issue.code === "too_big" ||
    (issue.code === "too_small" && received !== "")
  )
    return "limit.exceeded";
  return "schema.invalid_value";
}

function valueAt(input: unknown, path: Path): unknown {
  return path.reduce<unknown>(
    (value, key) =>
      typeof value === "object" && value !== null && Object.hasOwn(value, key)
        ? (value as Record<PropertyKey, unknown>)[key]
        : undefined,
    input,
  );
}

function entityAt(
  input: unknown,
  [collection, index]: Path,
): { entity: IssueEntity; entityId: string | null } {
  if (
    collection === undefined ||
    index === undefined ||
    !isCollection(collection)
  )
    return { entity: "project", entityId: null };
  const id = valueAt(input, [collection, index, "id"]);
  return {
    entity: COLLECTIONS[collection],
    entityId: typeof id === "string" ? id : null,
  };
}

const isCollection = (key: PropertyKey): key is Collection =>
  Object.hasOwn(COLLECTIONS, key);

/** `["walls", 3, "thickness"]` → `walls[3].thickness`. */
export const formatPath = (path: Path): string =>
  path
    .map((key) =>
      typeof key === "number" ? `[${String(key)}]` : `.${String(key)}`,
    )
    .join("")
    .replace(/^\./, "");
