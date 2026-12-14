import type { Project } from "@repo/geometry/project";

/** Só o que desenha a casa. A origem e a confirmação de uma medida, e os nomes, não mudam a cena. */
const IGNORED = new Set(["source", "status", "name"]);

const geometryOf = ({ walls, rooms, openings, virtualBoundaries }: Project) =>
  JSON.stringify(
    { walls, rooms, openings, virtualBoundaries },
    (key, value: unknown) => (IGNORED.has(key) ? undefined : value),
  );

/**
 * Se desfazer ou refazer pede outra cena (SPEC-004, FR-083). Errar para o lado de "mudou" só custa uma cena a mais.
 */
export const geometryChanged = (from: Project, to: Project): boolean =>
  from !== to && geometryOf(from) !== geometryOf(to);
