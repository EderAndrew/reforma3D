import type { Project } from "@repo/geometry/project";
import type { HouseScene } from "@repo/renderer/house-scene";

/**
 * Cores da casa por papel e por origem (R-07, FR-080 a FR-083). Fica separada da geometria: trocar uma cor não refaz
 * nenhuma malha. Não importa o `three`, porque a lista de ambientes também usa as cores dos pisos, fora do código 3D.
 */

type Part = HouseScene["floors"]["parts"][number];
type PartRole = Part["role"];
/** Só o que define a cor, sem a posição na malha. */
type PartIdentity = Part extends infer P
  ? P extends Part
    ? Omit<P, "start" | "count">
    : never
  : never;

export const BACKGROUND = "#f2f4f1";
/** Cor dos nomes na cena: o token `--foreground`. */
export const LABEL = "#202823";

/** Todos claros, para que o topo e os nomes contrastem com qualquer um. */
export const FLOORS = [
  "#cfdcd5",
  "#eadfce",
  "#dbe3ea",
  "#ecd5c8",
  "#dde2c6",
  "#e1dae6",
] as const;

const FACE = "#faf9f5";
/** O topo e a marca no chão desenham a planta: precisam de 3:1 com todo o resto (FR-082). */
const PLAN = "#41645c";

export const ROLE_COLORS: Readonly<Record<Exclude<PartRole, "floor">, string>> =
  {
    face: FACE,
    "free-end": FACE,
    jamb: FACE,
    head: FACE,
    sill: FACE,
    contact: FACE,
    bottom: FACE,
    top: PLAN,
    footprint: PLAN,
    threshold: "#b9b2a6",
    frame: "#505a52",
    glass: "#9fc3cf",
  };

/** Opacidade do vidro. */
export const GLASS_OPACITY = 0.35;

export function colorOfPart(
  part: PartIdentity,
  floorColors: ReadonlyMap<string, string>,
): string {
  return part.role === "floor"
    ? (floorColors.get(part.origin.roomId) ?? FLOORS[0])
    : ROLE_COLORS[part.role];
}

/** Na vista superior, janela tem a cor do vidro, e porta e passagem, a da soleira. */
export const colorOfMark = (part: PartIdentity): string =>
  "openingType" in part.origin && part.origin.openingType === "window"
    ? ROLE_COLORS.glass
    : ROLE_COLORS.threshold;

/** O que `floorColorsOf` lê de um projeto. */
interface House {
  readonly rooms: readonly Pick<Project["rooms"][number], "id">[];
  readonly virtualBoundaries: readonly Pick<
    Project["virtualBoundaries"][number],
    "roomIds"
  >[];
}

/**
 * Cor do piso de cada ambiente. A cor segue a ordem dos identificadores e só muda quando um ambiente ligado por limite
 * virtual já a usa: ali não há parede que separe os pisos (FR-043).
 *
 * Limites virtuais ligam regiões vizinhas de uma planta, e num grafo planar sempre há um ambiente com até cinco
 * ligações. Ao colorir por último os menos ligados, cada um encontra no máximo cinco cores ocupadas, e seis bastam.
 */
export function floorColorsOf({
  rooms,
  virtualBoundaries,
}: House): ReadonlyMap<string, string> {
  const ids = rooms.map(({ id }) => id).sort();
  const neighbors = new Map(ids.map((id) => [id, new Set<string>()]));
  for (const { roomIds } of virtualBoundaries)
    for (const id of roomIds)
      for (const other of roomIds)
        if (other !== id) neighbors.get(id)?.add(other);

  const order: string[] = [];
  const pending = new Set(ids);
  const linksOf = (id: string) =>
    [...(neighbors.get(id) ?? [])].filter((other) => pending.has(other)).length;
  while (pending.size > 0) {
    const last = [...pending].reduce((least, id) =>
      linksOf(id) <= linksOf(least) ? id : least,
    );
    pending.delete(last);
    order.unshift(last);
  }

  const colors = new Map<string, string>();
  for (const id of order) {
    const used = new Set(
      [...(neighbors.get(id) ?? [])].map((other) => colors.get(other)),
    );
    const first = ids.indexOf(id);
    const color = FLOORS.map(
      (_, step) => FLOORS[(first + step) % FLOORS.length] ?? FLOORS[0],
    ).find((candidate) => !used.has(candidate));
    colors.set(id, color ?? FLOORS[0]);
  }
  return colors;
}
