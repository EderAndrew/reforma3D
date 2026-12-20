/** Ordem das identidades de objeto, só para uso interno do pacote. */

const NUMBERED = /^objeto-(\d+)$/;

const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Pelo número de `objeto-N` e depois pelo texto, para as identidades de outro formato (data-model.md § House). */
export function byId(
  a: { readonly id: string },
  b: { readonly id: string },
): number {
  const [x, y] = [NUMBERED.exec(a.id)?.[1], NUMBERED.exec(b.id)?.[1]];
  if (x !== undefined && y !== undefined)
    return Number(x) - Number(y) || byText(a.id, b.id);
  if (x !== undefined) return -1;
  if (y !== undefined) return 1;
  return byText(a.id, b.id);
}
