import type { Analysis } from "@repo/geometry/analysis";
import { MAX_ID_LENGTH } from "@repo/geometry/limits";
import type { Project, WallSide } from "@repo/geometry/project";
import { z } from "zod";
import { MAX_COLORS } from "./limits.ts";

/**
 * Cores escolhidas pela pessoa (SPEC-004, ADR-0010). Ficam fora do projeto geométrico e só guardam o que foi escolhido:
 * a cor padrão é a ausência de um item (FR-095). Contrato:
 * specs/004-interactive-residential-editor/contracts/house-file.md.
 */

// A CSP proíbe gerar código. O Geometry Core já faz isto, mas a ordem dos imports não pode importar (R-18).
z.config({ jitless: true });

/** Sempre `#rrggbb` em minúsculas. Nenhum outro formato chega à cena ou à interface (SEC-005). */
const ColorSchema = z.string().regex(/^#[0-9a-f]{6}$/);
const Id = z.string().min(1).max(MAX_ID_LENGTH);

/** O ambiente cita a parede e o lado, e nenhuma edição muda isso: por isso a referência é estável (FR-099, R-05). */
const WallColorSchema = z.strictObject({
  wallId: Id,
  side: z.enum(["left", "right"]),
  /** `null` é o lado de fora da casa. */
  roomId: Id.nullable(),
  color: ColorSchema,
});
const FloorColorSchema = z.strictObject({ roomId: Id, color: ColorSchema });
const AppearanceSchema = z.strictObject({
  walls: z.array(WallColorSchema),
  floors: z.array(FloorColorSchema),
});

export type Color = string;

export interface WallColor {
  readonly wallId: string;
  readonly side: WallSide;
  readonly roomId: string | null;
  readonly color: Color;
}

export interface FloorColor {
  readonly roomId: string;
  readonly color: Color;
}

/** As listas são conjuntos, sempre na mesma ordem. */
export interface Appearance {
  readonly walls: readonly WallColor[];
  readonly floors: readonly FloorColor[];
}

/** O trecho de parede voltado para um ambiente, ou para fora (`roomId` nulo). É a referência estável da cor (FR-099). */
export type WallStretch = Omit<WallColor, "color">;

export const EMPTY_APPEARANCE: Appearance = { walls: [], floors: [] };

export type AppearanceProblem =
  "malformed" | "too-many" | "repeated" | "unknown-reference";

export type AppearanceResult =
  | { readonly ok: true; readonly appearance: Appearance }
  | { readonly ok: false; readonly problem: AppearanceProblem };

/** Um código digitado, com espaços nas pontas e em maiúsculas ou minúsculas, ou `null`. */
export function parseColor(text: string): Color | null {
  // Sem remover quebras de linha: só o código pode estar no texto.
  const result = ColorSchema.safeParse(
    text.replace(/^ +| +$/g, "").toLowerCase(),
  );
  return result.success ? result.data : null;
}

/** Só o formato canônico: quem digita passa antes por `parseColor`. */
export const isColor = (value: string): value is Color =>
  ColorSchema.safeParse(value).success;

/**
 * Pinta os trechos, ou os devolve ao padrão com `null` (FR-095). Não confere as referências: quem chama passa o
 * resultado por `checkAppearance`.
 */
export function paintWalls(
  appearance: Appearance,
  targets: readonly WallStretch[],
  color: Color | null,
): Appearance {
  const keys = new Set(targets.map(keyOfStretch));
  const painted =
    color === null
      ? []
      : [
          ...new Map(
            targets.map(({ wallId, side, roomId }) => [
              keyOfStretch({ wallId, side, roomId }),
              { wallId, side, roomId, color },
            ]),
          ).values(),
        ];
  return {
    ...appearance,
    walls: sortedBy(
      [
        ...appearance.walls.filter((item) => !keys.has(keyOfStretch(item))),
        ...painted,
      ],
      keyOfStretch,
    ),
  };
}

/** O piso de um ambiente, ou o padrão com `null`. Mesma ressalva de `paintWalls`. */
export function paintFloor(
  appearance: Appearance,
  roomId: string,
  color: Color | null,
): Appearance {
  return {
    ...appearance,
    floors: sortedBy(
      [
        ...appearance.floors.filter((item) => item.roomId !== roomId),
        ...(color === null ? [] : [{ roomId, color }]),
      ],
      ({ roomId: id }) => id,
    ),
  };
}

const OPPOSITE = { left: "right", right: "left" } as const satisfies Record<
  WallSide,
  WallSide
>;

/**
 * Acompanha `reverseWall`: o mesmo lado físico passa a ter o outro nome, e a cor continua voltada para o mesmo
 * ambiente (FR-097, EC-60). Vale também para o lado de fora.
 */
export function reverseWallIn(
  appearance: Appearance,
  wallId: string,
): Appearance {
  return {
    ...appearance,
    walls: sortedBy(
      appearance.walls.map((item) =>
        item.wallId === wallId ? { ...item, side: OPPOSITE[item.side] } : item,
      ),
      keyOfStretch,
    ),
  };
}

/** Dados de qualquer origem. Uma falha reprova a aparência inteira, e nada é descartado em silêncio (EC-49). */
export function checkAppearance(
  input: unknown,
  project: Pick<Project, "rooms">,
  { surfaces }: Pick<Analysis, "surfaces">,
): AppearanceResult {
  const refuse = (problem: AppearanceProblem): AppearanceResult => ({
    ok: false,
    problem,
  });
  if (countOf(input) > MAX_COLORS) return refuse("too-many");
  const parsed = AppearanceSchema.safeParse(input);
  if (!parsed.success) return refuse("malformed");
  const { walls, floors } = parsed.data;

  const wallKeys = walls.map(keyOfStretch);
  const floorKeys = floors.map(({ roomId }) => roomId);
  if (hasRepeated(wallKeys) || hasRepeated(floorKeys))
    return refuse("repeated");

  const stretches = new Set([
    ...project.rooms.flatMap(({ id, walls: faces }) =>
      faces.map((face) => keyOfStretch({ ...face, roomId: id })),
    ),
    ...surfaces.flatMap(({ wallId, side, space }) =>
      side !== null && space.kind === "exterior"
        ? [keyOfStretch({ wallId, side, roomId: null })]
        : [],
    ),
  ]);
  const rooms = new Set(project.rooms.map(({ id }) => id));
  if (
    !wallKeys.every((key) => stretches.has(key)) ||
    !floorKeys.every((key) => rooms.has(key))
  )
    return refuse("unknown-reference");

  return {
    ok: true,
    appearance: {
      walls: sortedBy(walls, keyOfStretch),
      floors: sortedBy(floors, ({ roomId }) => roomId),
    },
  };
}

/** Identificadores são texto livre: em JSON, nenhum separador se confunde com eles. */
const keyOfStretch = ({
  wallId,
  side,
  roomId,
}: Omit<WallColor, "color">): string => JSON.stringify([wallId, side, roomId]);

const hasRepeated = (keys: readonly string[]): boolean =>
  new Set(keys).size < keys.length;

/** Sem `localeCompare`, que muda com o idioma do ambiente. */
const sortedBy = <Item>(
  items: readonly Item[],
  keyOf: (item: Item) => string,
): Item[] =>
  items.toSorted((a, b) => {
    const [one, other] = [keyOf(a), keyOf(b)];
    return one < other ? -1 : one > other ? 1 : 0;
  });

/** Antes do schema, que olharia cada item (SEC-004). O que não é lista fica para ele. */
function countOf(input: unknown): number {
  if (typeof input !== "object" || input === null) return 0;
  const lengthOf = (value: unknown) =>
    Array.isArray(value) ? value.length : 0;
  return (
    lengthOf("walls" in input ? input.walls : null) +
    lengthOf("floors" in input ? input.floors : null)
  );
}
