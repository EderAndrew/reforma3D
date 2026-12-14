import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type * as Validation from "@repo/geometry/validation";
import { expect, it, vi } from "vitest";
import { proposeEdit } from "./edits.ts";
import { openHouse } from "./house.ts";

/**
 * A conferência da intenção está ligada a toda alteração (FR-053). Nenhuma operação de hoje gera uma mudança a mais, e
 * por isso ela é posta aqui, no meio do caminho: a validação devolve um projeto válido, mas com outra parede mudada.
 */

const interference = vi.hoisted(() => ({ isOn: false }));

vi.mock("@repo/geometry/validation", async (importOriginal) => {
  const original = await importOriginal<typeof Validation>();
  return {
    ...original,
    validateProject: (input: unknown): Validation.ProjectResult => {
      const result = original.validateProject(input);
      if (!interference.isOn || !result.ok) return result;
      return {
        ok: true,
        value: {
          ...result.value,
          walls: result.value.walls.map((wall) =>
            wall.id === "bath-west"
              ? { ...wall, height: { ...wall.height, value: 2600 } }
              : wall,
          ),
        },
      };
    },
  };
});

it("um resultado válido com uma mudança que ninguém pediu é rejeitado", () => {
  const opened = openHouse(referenceHouse.project);
  if (!opened.ok) throw new Error(opened.reason);
  const edit = {
    type: "wall-size",
    wallId: "middle",
    field: "height",
    valueMm: 3000,
  } as const;
  expect(proposeEdit(opened.house, edit).ok).toBe(true);

  interference.isOn = true;
  expect(proposeEdit(opened.house, edit)).toMatchObject({
    ok: false,
    rejection: { reason: "unintended-change" },
  });
});
