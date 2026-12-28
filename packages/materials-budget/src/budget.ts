import { MAX_ID_LENGTH, MAX_NAME_LENGTH } from "@repo/geometry/limits";
import type { WallSide } from "@repo/geometry/project";
import { z } from "zod";
import {
  FIELD_RANGES,
  MAX_APPLICATIONS,
  MAX_LINKS,
  MAX_MATERIALS,
  MAX_NOTE_LENGTH,
  MAX_OBJECT_PRICES,
  type FieldRange,
} from "./limits.ts";

/**
 * O orçamento gravado: formato e conferência (data-model.md). Todo número é inteiro (R-02), e "ausente" é o campo que
 * não existe: nunca `null`, zero ou texto vazio. Nada aqui mede a casa.
 */

// A CSP do app proíbe gerar código, e este esquema é usado no navegador. A ordem dos imports não pode importar.
z.config({ jitless: true });

export type MaterialType =
  "paint" | "floor" | "covering" | "baseboard" | "auxiliary";

interface MaterialBase {
  /** `material-N`, N de 1 a 9999. Só ela diz o que é o mesmo material (FR-014). */
  readonly id: string;
  readonly name: string;
  readonly note?: string;
  readonly marginPerMille?: number;
  /** Preço de uma embalagem, em centavos. */
  readonly priceCents?: number;
}

export interface Paint extends MaterialBase {
  readonly type: "paint";
  readonly yieldMm2?: number;
  readonly yieldPer?: "liter" | "package";
  readonly yieldBasis?: "coat" | "finished";
  readonly coats?: number;
  readonly contentMl?: number;
}
export interface Floor extends MaterialBase {
  readonly type: "floor";
  readonly coverageMm2?: number;
}
export interface Covering extends MaterialBase {
  readonly type: "covering";
  readonly coverageMm2?: number;
}
export interface Baseboard extends MaterialBase {
  readonly type: "baseboard";
  readonly pieceMm?: number;
}
export interface Auxiliary extends MaterialBase {
  readonly type: "auxiliary";
  readonly gramsPerM2?: number;
  readonly contentG?: number;
}

export type Material = Paint | Floor | Covering | Baseboard | Auxiliary;

/** Um lado de uma parede, voltado para um ambiente. `null` é o lado de fora. */
export interface StretchRef {
  readonly wallId: string;
  readonly side: WallSide;
  readonly roomId: string | null;
}

/** Tinta ou revestimento num trecho. Sem `areaMm2`, o trecho inteiro; só o revestimento a informa. */
export interface WallApplication extends StretchRef {
  readonly materialId: string;
  readonly areaMm2?: number;
}
/** Piso ou rodapé num ambiente. */
export interface RoomApplication {
  readonly roomId: string;
  readonly materialId: string;
}
/** Um auxiliar ligado a um piso ou revestimento. Por isso não há ciclo (SEC-011). */
export interface AuxiliaryLink {
  readonly auxiliaryId: string;
  readonly materialId: string;
}
export interface ObjectPrice {
  readonly objectId: string;
  readonly priceCents?: number;
  readonly needsReview?: true;
  readonly notBuying?: true;
}

export interface Budget {
  readonly materials: readonly Material[];
  readonly walls: readonly WallApplication[];
  readonly rooms: readonly RoomApplication[];
  readonly links: readonly AuxiliaryLink[];
  readonly objectPrices: readonly ObjectPrice[];
}

export type BudgetPart = keyof Budget;

export const EMPTY_BUDGET: Budget = Object.freeze({
  materials: Object.freeze([]),
  walls: Object.freeze([]),
  rooms: Object.freeze([]),
  links: Object.freeze([]),
  objectPrices: Object.freeze([]),
});

/** O que existe na casa. Quem chama é o editor. */
export interface BudgetRefs {
  readonly hasStretch: (stretch: StretchRef) => boolean;
  readonly roomIds: ReadonlySet<string>;
  readonly objectIds: ReadonlySet<string>;
}

/** Contagens aceitas. Os reais são o padrão; um limite reduzido serve aos testes (G-15). */
export interface BudgetLimits {
  readonly materials: number;
  readonly applications: number;
  readonly links: number;
  readonly objectPrices: number;
}

const LIMITS: BudgetLimits = {
  materials: MAX_MATERIALS,
  applications: MAX_APPLICATIONS,
  links: MAX_LINKS,
  objectPrices: MAX_OBJECT_PRICES,
};

/** Nunca traz nome, observação nem preço (SEC-009). `index` é a posição na lista recebida, a partir de 0. */
export type BudgetProblem =
  | { readonly kind: "malformed" }
  | { readonly kind: "too-many"; readonly part: BudgetPart }
  | {
      readonly kind: "repeated" | "invalid" | "unknown-reference";
      readonly part: BudgetPart;
      readonly index: number;
    };

export type BudgetResult =
  | { readonly ok: true; readonly budget: Budget }
  | { readonly ok: false; readonly problem: BudgetProblem };

export type MaterialResult =
  | { readonly ok: true; readonly material: Material }
  | {
      readonly ok: false;
      readonly problem:
        | { readonly kind: "malformed" }
        /** `field` é o nome do campo, para a tela ligar o erro a ele (NFR-011). */
        | { readonly kind: "invalid"; readonly field: string };
    };

/*
 * Estrutura: chaves exatas e o tipo de cada valor. A faixa vem depois, e por isso um número aqui é qualquer `number`,
 * também `NaN` e infinito, que são recusados como valor, e não como formato. `-0` vira `0`, para o texto não variar.
 */
const number = z
  .custom<number>((value) => typeof value === "number")
  .transform((value) => value + 0);
const text = z.string();
const common = {
  id: text,
  name: text,
  note: text.optional(),
  marginPerMille: number.optional(),
  priceCents: number.optional(),
};

const materialSchema = z.discriminatedUnion("type", [
  z.strictObject({
    ...common,
    type: z.literal("paint"),
    yieldMm2: number.optional(),
    yieldPer: z.enum(["liter", "package"]).optional(),
    yieldBasis: z.enum(["coat", "finished"]).optional(),
    coats: number.optional(),
    contentMl: number.optional(),
  }),
  z.strictObject({
    ...common,
    type: z.literal("floor"),
    coverageMm2: number.optional(),
  }),
  z.strictObject({
    ...common,
    type: z.literal("covering"),
    coverageMm2: number.optional(),
  }),
  z.strictObject({
    ...common,
    type: z.literal("baseboard"),
    pieceMm: number.optional(),
  }),
  z.strictObject({
    ...common,
    type: z.literal("auxiliary"),
    gramsPerM2: number.optional(),
    contentG: number.optional(),
  }),
]);

const budgetSchema = z.strictObject({
  materials: z.array(materialSchema),
  walls: z.array(
    z.strictObject({
      wallId: text,
      side: z.enum(["left", "right"]),
      roomId: text.nullable(),
      materialId: text,
      areaMm2: number.optional(),
    }),
  ),
  rooms: z.array(z.strictObject({ roomId: text, materialId: text })),
  links: z.array(z.strictObject({ auxiliaryId: text, materialId: text })),
  objectPrices: z.array(
    z.strictObject({
      objectId: text,
      priceCents: number.optional(),
      needsReview: z.literal(true).optional(),
      notBuying: z.literal(true).optional(),
    }),
  ),
});

const MATERIAL_ID = /^material-[1-9]\d{0,3}$/;

/** Controle (U+0000 a U+001F, U+007F a U+009F) e direção de texto, como no nome dos objetos (EC-55). */
const FORBIDDEN = /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/; // eslint-disable-line no-control-regex -- recusar esses caracteres é a regra (SEC-008)

const isText = (value: string, max: number): boolean =>
  value.length <= max && value.trim() !== "" && !FORBIDDEN.test(value);

const inRange = (value: number, { min, max, step }: FieldRange): boolean =>
  Number.isInteger(value) && value >= min && value <= max && value % step === 0;

/** O primeiro campo numérico fora da faixa, ou `null`. */
function fieldOutOfRange(item: object): string | null {
  for (const [field, value] of Object.entries(item)) {
    if (
      typeof value === "number" &&
      !inRange(value, FIELD_RANGES[field as keyof typeof FIELD_RANGES])
    )
      return field;
  }
  return null;
}

function invalidMaterialField(material: Material): string | null {
  if (!MATERIAL_ID.test(material.id)) return "id";
  if (!isText(material.name, MAX_NAME_LENGTH)) return "name";
  if (material.note !== undefined && !isText(material.note, MAX_NOTE_LENGTH))
    return "note";
  return fieldOutOfRange(material);
}

export function checkMaterial(input: unknown): MaterialResult {
  const parsed = materialSchema.safeParse(input);
  if (!parsed.success) return { ok: false, problem: { kind: "malformed" } };
  // Um campo opcional presente com `undefined` não é um campo ausente: a estrutura do arquivo nunca o produz.
  const material = parsed.data as Material;
  const field = invalidMaterialField(material);
  return field === null
    ? { ok: true, material }
    : { ok: false, problem: { kind: "invalid", field } };
}

/** As contagens, sem olhar os itens (SEC-002, SEC-012). O que não é lista é recusado depois, pela estrutura. */
function tooLarge(input: unknown, limits: BudgetLimits): BudgetPart | null {
  if (typeof input !== "object" || input === null) return null;
  const lengthOf = (part: BudgetPart): number => {
    const list = (input as Partial<Record<BudgetPart, unknown>>)[part];
    return Array.isArray(list) ? list.length : 0;
  };
  if (lengthOf("materials") > limits.materials) return "materials";
  if (lengthOf("walls") + lengthOf("rooms") > limits.applications)
    return lengthOf("walls") > limits.applications ? "walls" : "rooms";
  if (lengthOf("links") > limits.links) return "links";
  if (lengthOf("objectPrices") > limits.objectPrices) return "objectPrices";
  return null;
}

const isReference = (id: string | null): boolean =>
  id === null || id.length <= MAX_ID_LENGTH;

/** Identificadores são texto livre: em JSON, nenhum separador se confunde com eles. */
const keyOf = (...values: readonly (string | null)[]): string =>
  JSON.stringify(values);

const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

const NUMBERED = /^(?:material|objeto)-(\d+)$/;

/** Pelo número da identidade e depois pelo texto, para as de outro formato. */
function byIdentity(a: string, b: string): number {
  const [x, y] = [NUMBERED.exec(a)?.[1], NUMBERED.exec(b)?.[1]];
  if (x !== undefined && y !== undefined)
    return Number(x) - Number(y) || byText(a, b);
  if (x !== undefined) return -1;
  if (y !== undefined) return 1;
  return byText(a, b);
}

/** O lado de fora vem depois de qualquer ambiente. */
const byRoom = (a: string | null, b: string | null): number => {
  if (a === null || b === null) return Number(a === null) - Number(b === null);
  return byText(a, b);
};

const TYPE_ORDER: readonly MaterialType[] = [
  "paint",
  "floor",
  "covering",
  "baseboard",
  "auxiliary",
];

/**
 * Confere dados de qualquer origem, nesta ordem, e para na primeira falha: contagens, estrutura, faixas, repetições,
 * tipos de cada aplicação e ligação, referências. Uma falha reprova o orçamento inteiro, e nada é descartado em
 * silêncio. Devolve listas novas, na ordem do modelo, sem alterar a entrada.
 */
export function checkBudget(
  input: unknown,
  refs: BudgetRefs,
  limits: BudgetLimits = LIMITS,
): BudgetResult {
  const refuse = (problem: BudgetProblem): BudgetResult => ({
    ok: false,
    problem,
  });
  const excess = tooLarge(input, limits);
  if (excess !== null) return refuse({ kind: "too-many", part: excess });
  const parsed = budgetSchema.safeParse(input);
  if (!parsed.success) return refuse({ kind: "malformed" });
  const budget = parsed.data as Budget;
  const { materials, walls, rooms, links, objectPrices } = budget;

  /** O primeiro item que reprova, nas listas na ordem em que são dadas. */
  const first = (
    kind: "repeated" | "invalid" | "unknown-reference",
    checks: readonly (readonly [BudgetPart, readonly boolean[]])[],
  ): BudgetResult | null => {
    for (const [part, failed] of checks) {
      const index = failed.indexOf(true);
      if (index >= 0) return refuse({ kind, part, index });
    }
    return null;
  };

  const invalid = first("invalid", [
    ["materials", materials.map((item) => invalidMaterialField(item) !== null)],
    [
      "walls",
      walls.map(
        (item) =>
          !isReference(item.wallId) ||
          !isReference(item.roomId) ||
          !isReference(item.materialId) ||
          fieldOutOfRange(item) !== null,
      ),
    ],
    [
      "rooms",
      rooms.map(
        (item) => !isReference(item.roomId) || !isReference(item.materialId),
      ),
    ],
    [
      "links",
      links.map(
        (item) =>
          !isReference(item.auxiliaryId) || !isReference(item.materialId),
      ),
    ],
    [
      "objectPrices",
      objectPrices.map(
        (item) =>
          !isReference(item.objectId) ||
          fieldOutOfRange(item) !== null ||
          (item.priceCents === undefined &&
            (item.notBuying !== true || item.needsReview === true)),
      ),
    ],
  ]);
  if (invalid) return invalid;

  const types = new Map(materials.map((item) => [item.id, item.type]));
  /** `true` em cada item cuja chave já apareceu antes. */
  const repeats = (keys: readonly string[]): boolean[] => {
    const seen = new Set<string>();
    return keys.map((key) => seen.size === seen.add(key).size);
  };
  // Um trecho ou ambiente aceita um material de cada tipo. Sem o material, a falta é apontada nas referências.
  const slot = (id: string): string => types.get(id) ?? id;
  const repeated = first("repeated", [
    ["materials", repeats(materials.map(({ id }) => id))],
    [
      "walls",
      repeats(
        walls.map((item) =>
          keyOf(item.wallId, item.side, item.roomId, slot(item.materialId)),
        ),
      ),
    ],
    [
      "rooms",
      repeats(rooms.map((item) => keyOf(item.roomId, slot(item.materialId)))),
    ],
    [
      "links",
      repeats(links.map((item) => keyOf(item.auxiliaryId, item.materialId))),
    ],
    ["objectPrices", repeats(objectPrices.map(({ objectId }) => objectId))],
  ]);
  if (repeated) return repeated;

  /** Só reprova um material que existe e é de outro tipo. */
  const isNot = (id: string, ...accepted: MaterialType[]): boolean => {
    const type = types.get(id);
    return type !== undefined && !accepted.includes(type);
  };
  const mistyped = first("invalid", [
    [
      "walls",
      walls.map(
        (item) =>
          isNot(item.materialId, "paint", "covering") ||
          (item.areaMm2 !== undefined && isNot(item.materialId, "covering")),
      ),
    ],
    [
      "rooms",
      rooms.map((item) => isNot(item.materialId, "floor", "baseboard")),
    ],
    [
      "links",
      links.map(
        (item) =>
          isNot(item.auxiliaryId, "auxiliary") ||
          isNot(item.materialId, "floor", "covering"),
      ),
    ],
  ]);
  if (mistyped) return mistyped;

  const unknown = first("unknown-reference", [
    [
      "walls",
      walls.map(
        (item) => !types.has(item.materialId) || !refs.hasStretch(item),
      ),
    ],
    [
      "rooms",
      rooms.map(
        (item) => !types.has(item.materialId) || !refs.roomIds.has(item.roomId),
      ),
    ],
    [
      "links",
      links.map(
        (item) => !types.has(item.auxiliaryId) || !types.has(item.materialId),
      ),
    ],
    [
      "objectPrices",
      objectPrices.map(({ objectId }) => !refs.objectIds.has(objectId)),
    ],
  ]);
  if (unknown) return unknown;

  const rank = (id: string): number =>
    TYPE_ORDER.indexOf(types.get(id) ?? "auxiliary");
  return {
    ok: true,
    budget: {
      materials: materials.toSorted((a, b) => byIdentity(a.id, b.id)),
      walls: walls.toSorted(
        (a, b) =>
          byText(a.wallId, b.wallId) ||
          byText(a.side, b.side) ||
          byRoom(a.roomId, b.roomId) ||
          rank(a.materialId) - rank(b.materialId),
      ),
      rooms: rooms.toSorted(
        (a, b) =>
          byText(a.roomId, b.roomId) || rank(a.materialId) - rank(b.materialId),
      ),
      links: links.toSorted(
        (a, b) =>
          byIdentity(a.auxiliaryId, b.auxiliaryId) ||
          byIdentity(a.materialId, b.materialId),
      ),
      objectPrices: objectPrices.toSorted((a, b) =>
        byIdentity(a.objectId, b.objectId),
      ),
    },
  };
}

/** `material-N` com o menor N livre. Com no máximo 100 materiais, fica sempre dentro da faixa. */
export function nextMaterialId(
  materials: readonly { readonly id: string }[],
): string {
  const used = new Set(materials.map(({ id }) => id));
  let n = 1;
  while (used.has(`material-${String(n)}`)) n += 1;
  return `material-${String(n)}`;
}
