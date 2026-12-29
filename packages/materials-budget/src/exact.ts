import { MAX_PACKAGES } from "./limits.ts";

/**
 * A conta exata (contracts/precision.md). As medidas chegam como o Geometry Core as deu, em mm² ou mm, com fração, e só
 * aqui entram numa grade inteira. Uso interno do pacote.
 */

/** Partes por mm² ou mm: a grade de 0,001, abaixo do resíduo aceito. */
const GRID = 1000;

/** Ao mais próximo, com a metade para cima. `null` quando a base não pode virar um inteiro exato. */
function toGrid(value: number): bigint | null {
  if (!Number.isFinite(value) || value < 0) return null;
  const scaled = Math.round(value * GRID);
  return Number.isSafeInteger(scaled) ? BigInt(scaled) : null;
}

export type PackagesResult =
  | { readonly ok: true; readonly packages: number }
  | { readonly ok: false; readonly reason: "not-computable" | "too-many" };

/**
 * Embalagens para a base **total** de um material, numa só divisão para cima. `numerator ÷ denominator` são as
 * embalagens por mm² (ou mm), já com demãos, margem, rendimento e conteúdo. Base positiva pede ao menos 1 (A-11).
 */
export function countPackages(
  base: number,
  residue: number,
  numerator: bigint,
  denominator: bigint,
): PackagesResult {
  const total = toGrid(base);
  if (total === null) return { ok: false, reason: "not-computable" };
  if (total === 0n) return { ok: true, packages: 0 };
  const needed = (total - BigInt(Math.round(residue * GRID))) * numerator;
  const unit = BigInt(GRID) * denominator;
  // Para cima: com `needed` negativo ou zero o resultado não passa de 0, e o mínimo vale.
  const rounded = (needed + unit - 1n) / unit;
  const packages = rounded < 1n ? 1n : rounded;
  return packages > BigInt(MAX_PACKAGES)
    ? { ok: false, reason: "too-many" }
    : { ok: true, packages: Number(packages) };
}

export interface PlaceBase {
  /** A identidade do ambiente; `null` é o lado de fora. */
  readonly key: string | null;
  /** A base desse lugar no material, já somada. */
  readonly base: number;
}

export interface PlaceCents {
  readonly key: string | null;
  readonly cents: number;
}

/** Pelo código de cada caractere, sem regra de idioma, com o lado de fora (`null`) por último. */
export function comparePlaces(a: string | null, b: string | null): number {
  if (a === null || b === null) return Number(a === null) - Number(b === null);
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Divide o custo de um material pelos lugares: parte para baixo, e os centavos que faltam pelo maior resto, com empate
 * na ordem de identidade. A lista sai sempre nessa ordem. Peso zero recebe zero.
 */
export function splitCents(
  totalCents: number,
  places: readonly PlaceBase[],
): PlaceCents[] {
  const weighed = places
    .toSorted((a, b) => comparePlaces(a.key, b.key))
    .map(({ key, base }) => {
      const weight = toGrid(base);
      // Quem chama já contou as embalagens com a soma destas bases.
      if (weight === null) throw new Error("base fora da conta");
      return { key, weight };
    });
  const sum = weighed.reduce((total, { weight }) => total + weight, 0n);
  if (sum === 0n) return weighed.map(({ key }) => ({ key, cents: 0 }));

  const total = BigInt(totalCents);
  const shares = weighed.map(({ key, weight }) => ({
    key,
    cents: (total * weight) / sum,
    rest: (total * weight) % sum,
  }));
  const missing = total - shares.reduce((all, { cents }) => all + cents, 0n);
  // A ordenação é estável: restos iguais ficam na ordem de identidade.
  const favored = new Set(
    shares
      .toSorted((a, b) => (a.rest > b.rest ? -1 : a.rest < b.rest ? 1 : 0))
      .slice(0, Number(missing)),
  );
  return shares.map((share) => ({
    key: share.key,
    cents: Number(share.cents) + (favored.has(share) ? 1 : 0),
  }));
}
