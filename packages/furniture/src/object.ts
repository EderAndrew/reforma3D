import { z } from "zod";
import {
  isFurnitureTypeId,
  typeOf,
  type FurnitureTypeId,
  type Range,
} from "./catalog.ts";
import { MAX_COORDINATE_MM, MAX_NAME_LENGTH } from "@repo/geometry/limits";
import { frameOf } from "./frame.ts";
import {
  MAX_OBJECT_ELEVATION_MM,
  MAX_OBJECT_SIZE_MM,
  MAX_OBJECT_TOP_MM,
  MIN_OBJECT_SIZE_MM,
} from "./limits.ts";

/**
 * O objeto de móvel: dado de entrada, imutável (SPEC-005, FR-020 a FR-024). A validação tem duas camadas, nesta ordem:
 * a estrutura, aqui `furnitureObjectSchema`, e o significado, em `checkObject`.
 */

// A CSP do app proíbe gerar código, e este esquema é usado no navegador. O Geometry Core e o editor já fazem isto, mas a
// ordem dos imports não pode importar (R-18).
z.config({ jitless: true });

const ORIGIN = z.enum(["catalog", "user"]);

export type SizeOrigin = z.infer<typeof ORIGIN>;

/** `-0` vira `0` antes de validar, para o texto gravado não variar (FR-174). */
const finite = z.number().transform((value) => value + 0);
const whole = z
  .number()
  .int()
  .transform((value) => value + 0);

export const furnitureObjectSchema = z.strictObject({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  type: z.string(),
  typeVersion: z.number().int(),
  name: z.string(),
  widthMm: z.number().int(),
  depthMm: z.number().int(),
  heightMm: z.number().int(),
  sizeOrigin: z.strictObject({ width: ORIGIN, depth: ORIGIN, height: ORIGIN }),
  position: z.strictObject({ xMm: finite, yMm: finite }),
  rotationDeg: whole,
  elevationMm: whole,
  color: z.string().optional(),
});

/** O objeto como a estrutura o entrega: ainda sem saber se o tipo existe. */
type Parsed = z.infer<typeof furnitureObjectSchema>;

export interface FurnitureObject {
  readonly id: string;
  /** Um dos identificadores de `@repo/furniture/catalog`. */
  readonly type: FurnitureTypeId;
  readonly typeVersion: number;
  readonly name: string;
  readonly widthMm: number;
  readonly depthMm: number;
  readonly heightMm: number;
  readonly sizeOrigin: {
    readonly width: SizeOrigin;
    readonly depth: SizeOrigin;
    readonly height: SizeOrigin;
  };
  readonly position: { readonly xMm: number; readonly yMm: number };
  /** Sentido anti-horário na vista superior, de 0 a 359. */
  readonly rotationDeg: number;
  readonly elevationMm: number;
  /** `#rrggbb` minúsculo. Ausente = cor principal do tipo. */
  readonly color?: string;
}

export type ObjectIssue =
  | { readonly code: "unknown-type"; readonly type: string }
  | {
      readonly code: "unknown-type-version";
      readonly type: string;
      readonly typeVersion: number;
    }
  | {
      readonly code: "out-of-range";
      readonly field: string;
      readonly min: number;
      readonly max: number;
      readonly value: number;
    }
  | {
      readonly code: "top-too-high";
      readonly elevationMm: number;
      readonly heightMm: number;
      readonly max: number;
    }
  | { readonly code: "outside-envelope"; readonly limitMm: number }
  | {
      readonly code: "invalid-name";
      readonly reason: "empty" | "too-long" | "control" | "bidi";
    }
  | { readonly code: "invalid-color" };

export type ObjectCheck =
  | { readonly ok: true; readonly value: FurnitureObject }
  | { readonly ok: false; readonly issue: ObjectIssue };

export function normalizeRotation(deg: number): number {
  return (((deg % 360) + 360) % 360) + 0;
}

/** U+0000 a U+001F e U+007F a U+009F (R-03). */
const isControl = (code: number): boolean =>
  code <= 0x1f || (code >= 0x7f && code <= 0x9f);

/** Direção de texto: U+202A a U+202E e U+2066 a U+2069 (R-03). */
const isBidi = (code: number): boolean =>
  (code >= 0x202a && code <= 0x202e) || (code >= 0x2066 && code <= 0x2069);

/** O tamanho conta unidades de texto, como o nome das paredes e dos ambientes (`z.string().max`). */
function nameProblem(
  name: string,
): "empty" | "too-long" | "control" | "bidi" | null {
  let control = false;
  for (let index = 0; index < name.length; index += 1) {
    const code = name.charCodeAt(index);
    if (isBidi(code)) return "bidi";
    if (isControl(code)) control = true;
  }
  if (control) return "control";
  if (name.length > MAX_NAME_LENGTH) return "too-long";
  if (name.trim() === "") return "empty";
  return null;
}

export function isObjectName(text: string): boolean {
  return nameProblem(text) === null;
}

const COLOR = /^#[0-9a-f]{6}$/;

function outOfRange(
  field: string,
  range: { minMm: number; maxMm: number },
  value: number,
): ObjectCheck {
  return {
    ok: false,
    issue: {
      code: "out-of-range",
      field,
      min: range.minMm,
      max: range.maxMm,
      value,
    },
  };
}

function inRange(range: Range, value: number): boolean {
  return (
    Number.isInteger(value) &&
    value >= Math.max(range.minMm, MIN_OBJECT_SIZE_MM) &&
    value <= Math.min(range.maxMm, MAX_OBJECT_SIZE_MM)
  );
}

/**
 * O significado de um objeto já estruturado, na ordem tipo → versão → faixa do tipo → limites globais → topo →
 * envelope dos quatro cantos, e depois nome e cor. O nome nunca entra no que volta (SEC-006, SEC-014).
 */
export function checkObject(object: Parsed): ObjectCheck {
  if (!isFurnitureTypeId(object.type)) {
    return { ok: false, issue: { code: "unknown-type", type: object.type } };
  }
  const type = typeOf(object.type);
  if (object.typeVersion !== type.version) {
    return {
      ok: false,
      issue: {
        code: "unknown-type-version",
        type: type.id,
        typeVersion: object.typeVersion,
      },
    };
  }
  for (const [field, range, value] of [
    ["widthMm", type.width, object.widthMm],
    ["depthMm", type.depth, object.depthMm],
    ["heightMm", type.height, object.heightMm],
  ] as const) {
    if (!inRange(range, value)) return outOfRange(field, range, value);
  }
  if (
    !Number.isInteger(object.rotationDeg) ||
    object.rotationDeg < 0 ||
    object.rotationDeg > 359
  ) {
    return outOfRange(
      "rotationDeg",
      { minMm: 0, maxMm: 359 },
      object.rotationDeg,
    );
  }
  if (
    !Number.isInteger(object.elevationMm) ||
    object.elevationMm < 0 ||
    object.elevationMm > MAX_OBJECT_ELEVATION_MM
  ) {
    return outOfRange(
      "elevationMm",
      { minMm: 0, maxMm: MAX_OBJECT_ELEVATION_MM },
      object.elevationMm,
    );
  }
  if (object.elevationMm + object.heightMm > MAX_OBJECT_TOP_MM) {
    return {
      ok: false,
      issue: {
        code: "top-too-high",
        elevationMm: object.elevationMm,
        heightMm: object.heightMm,
        max: MAX_OBJECT_TOP_MM,
      },
    };
  }
  const inside = frameOf(object).corners.every(
    ([x, y]) =>
      Math.abs(x) <= MAX_COORDINATE_MM && Math.abs(y) <= MAX_COORDINATE_MM,
  );
  if (!inside) {
    return {
      ok: false,
      issue: { code: "outside-envelope", limitMm: MAX_COORDINATE_MM },
    };
  }
  const problem = nameProblem(object.name);
  if (problem !== null) {
    return { ok: false, issue: { code: "invalid-name", reason: problem } };
  }
  if (object.color !== undefined && !COLOR.test(object.color)) {
    return { ok: false, issue: { code: "invalid-color" } };
  }
  return { ok: true, value: { ...object, type: object.type } };
}
