import { proposeEdit, type Edit } from "@repo/editor/edits";
import { openHouse, type House } from "@repo/editor/house";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describeProject } from "@repo/renderer/open-project";
import { describe, expect, it } from "vitest";

import { forbiddenWordsIn } from "../review-texts";

import { confirmSummaryOf, editSummaryOf } from "./edit-summary";
import { elementNamesOf } from "./element-names";

const NBSP = "\u00a0";

const opened = openHouse(referenceHouse.project);
if (!opened.ok) throw new Error(opened.reason);
const house = opened.house;

/** A casa depois da alteração, e o resumo que a tela anuncia. */
function summaryOf(
  edit: Edit,
  subject: Parameters<typeof editSummaryOf>[0]["subject"],
  from: House = house,
) {
  const result = proposeEdit(from, edit);
  if (!result.ok || result.unchanged) throw new Error("sem alteração");
  const { house: next, effects } = result;
  return editSummaryOf({
    effects,
    subject,
    house: describeProject(next.project, next.analysis),
    names: elementNamesOf(next.project, next.analysis),
  });
}

describe("editSummaryOf (FR-058, FR-074, FR-075)", () => {
  it("só o que mudou nesse elemento: a altura não muda nenhuma área", () => {
    expect(
      summaryOf(
        { type: "wall-size", wallId: "middle", field: "height", valueMm: 3000 },
        [{ entity: "wall", id: "middle", field: "height" }],
      ),
    ).toEqual(["Mudança aplicada.", "Esta medida ainda não foi revisada."]);
  });

  it("espessura de 0,15: os ambientes que mudaram e a cota que passou a divergir (E6)", () => {
    expect(
      summaryOf(
        {
          type: "wall-size",
          wallId: "middle",
          field: "thickness",
          valueMm: 150,
        },
        [{ entity: "wall", id: "middle", field: "thickness" }],
      ),
    ).toEqual([
      "Mudança aplicada.",
      "A área útil mudou em: Quarto; Cozinha; Lavanderia; Sala de estar.",
      "Esta medida ainda não foi revisada.",
      `Quarto agora difere do desenho em 0,025${NBSP}m.`,
    ]);
  });

  it("uma abertura que passa a alcançar outro ambiente é dita pelo nome de agora (FR-067)", () => {
    const edit: Edit = {
      type: "opening-size",
      openingId: "kitchen-window",
      field: "width",
      valueMm: 2000,
    };
    const result = proposeEdit(house, edit);
    if (!result.ok || result.unchanged) throw new Error("sem alteração");
    const after = elementNamesOf(result.house.project, result.house.analysis);
    expect(
      summaryOf(edit, [
        { entity: "opening", id: "kitchen-window", field: "width" },
      ]),
    ).toContain(
      `${after.opening("kitchen-window")} agora alcança outro ambiente.`,
    );
    // O nome muda porque a janela passou a dar para a sala também.
    expect(after.opening("kitchen-window")).not.toBe(
      elementNamesOf(house.project, house.analysis).opening("kitchen-window"),
    );
  });

  it("várias medidas: a frase vai para o plural", () => {
    const summary = summaryOf(
      { type: "all-walls-height", heightMm: 3000 },
      house.project.walls.map(({ id }) => ({
        entity: "wall" as const,
        id,
        field: "height",
      })),
    );
    expect(summary).toEqual([
      "Mudança aplicada.",
      "Estas medidas ainda não foram revisadas.",
    ]);
  });

  it("o que perdeu a revisão além do que a pessoa mudou é dito, até três e a quantidade restante", () => {
    const refs = house.project.walls.map(({ id }) => ({
      entity: "wall" as const,
      id,
      field: "height",
    }));
    const [first, ...others] = refs;
    if (!first) throw new Error("sem paredes");
    const names = elementNamesOf(house.project, house.analysis);
    const [one, two, three] = others.map(({ id }) => names.wall(id));
    const summary = summaryOf({ type: "all-walls-height", heightMm: 3000 }, [
      first,
    ]);
    expect(summary.at(-1)).toBe(
      `Também deixaram de estar revisadas: altura de ${String(one)}; altura de ${String(two)}; altura de ${String(three)}; mais 4.`,
    );
  });

  it("confirmar diz só que a medida foi marcada como revisada", () => {
    expect(confirmSummaryOf(1)).toBe("Medida marcada como revisada.");
    expect(confirmSummaryOf(3)).toBe("3 medidas marcadas como revisadas.");
  });

  it("nenhum texto usa palavra proibida do vocabulário (C-11)", () => {
    const all = [
      ...summaryOf(
        {
          type: "wall-size",
          wallId: "middle",
          field: "thickness",
          valueMm: 150,
        },
        [{ entity: "wall", id: "middle", field: "thickness" }],
      ),
      confirmSummaryOf(1),
      confirmSummaryOf(3),
    ].join(" ");
    expect(forbiddenWordsIn(all)).toEqual([]);
  });
});
