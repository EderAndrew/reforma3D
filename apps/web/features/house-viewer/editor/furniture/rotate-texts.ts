/**
 * O giro de um objeto em texto (SPEC-005, FR-090 a FR-092, P-07, contracts/ui-furniture.md). Funções puras. O valor
 * digitado é lido aqui: graus inteiros, com sinal opcional. O que tem fração ou não é número é recusado com o motivo,
 * sem arredondar nada. O valor lido já vem normalizado para 0 a 359 (370 vira 10, −90 vira 270).
 */
import { normalizeRotation } from "@repo/furniture/object";

export type RotateTurn = "left" | "right";

/** O texto do botão. */
export const TURN_TEXTS: Readonly<Record<RotateTurn, string>> = {
  left: "Girar 90° para a esquerda",
  right: "Girar 90° para a direita",
};

type RefusalReason = "empty" | "fraction" | "not-number";

export type ParsedRotation =
  | { readonly ok: true; readonly typedDeg: number; readonly deg: number }
  | { readonly ok: false; readonly reason: RefusalReason };

/** Até nove dígitos: mais que isso não é um giro. O sinal de menos pode ser o hífen ou o próprio "−". */
const ROTATION_TEXT = /^([+\-−]?)(\d{1,9})(?:[.,](\d+))?$/;

export function parseRotation(text: string): ParsedRotation {
  const trimmed = text.trim();
  if (trimmed === "") return { ok: false, reason: "empty" };
  const match = ROTATION_TEXT.exec(trimmed);
  if (!match) return { ok: false, reason: "not-number" };
  const [, sign, digits, fraction] = match;
  if (fraction !== undefined && /[1-9]/.test(fraction))
    return { ok: false, reason: "fraction" };
  const magnitude = Number(digits);
  const typedDeg = sign === "-" || sign === "−" ? -magnitude : magnitude;
  return { ok: true, typedDeg, deg: normalizeRotation(typedDeg) };
}

const REFUSALS: Readonly<Record<RefusalReason, (typed: string) => string>> = {
  empty: () => "falta o valor",
  fraction: (typed) => `"${typed}" tem fração`,
  "not-number": (typed) => `"${typed}" não é um número inteiro`,
};

/** A recusa de um valor: o nome, o que foi digitado e o que se espera. */
export const rotationRefusalText = (
  name: string,
  typed: string,
  reason: RefusalReason,
): string =>
  `${name}, giro: ${REFUSALS[reason](typed.trim())}. Use graus inteiros, de 0 a 359. Nada foi alterado.`;

/** O valor entendido, dito quando difere do digitado: "370° vira 10°" (P-07). */
export const understoodText = (typedDeg: number, deg: number): string | null =>
  typedDeg === deg
    ? null
    : `${String(typedDeg).replace("-", "−")}° vira ${String(deg)}°`;

/** O aviso depois de girar, pelos botões ou pelo campo: "Sofá girado para 90°". */
export const rotatedText = (name: string, deg: number): string =>
  `${name} girado para ${String(deg)}°`;

/** O passo do histórico: "girar Sofá 90° para a esquerda". */
export const turnHistoryLabel = (name: string, turn: RotateTurn): string =>
  `girar ${name} 90° ${turn === "left" ? "para a esquerda" : "para a direita"}`;

export const rotationHistoryLabel = (name: string): string => `${name}, giro`;

export const alreadyRotated = (deg: number): string =>
  `Nada mudou: o giro já é ${String(deg)}°.`;
