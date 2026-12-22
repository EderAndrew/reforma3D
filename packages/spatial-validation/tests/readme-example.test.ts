import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import {
  analyzeSpace,
  sameSpatialInput,
} from "@repo/spatial-validation/analyze";
import { objectAt } from "@repo/spatial-validation/fixtures";
import { expect, it } from "vitest";

it("acha dois sofás no mesmo lugar e vê o conflito sumir", () => {
  // 1. A casa que saiu do editor tem estes três campos. Aqui, a de referência com dois sofás.
  const { project } = referenceHouse;
  const analysis = analyzeProject(project);
  const first = objectAt({ id: "sofa-1", type: "sofa", at: [3000, 1900] });
  const second = objectAt({ id: "sofa-2", type: "sofa", at: [3000, 1900] });
  const house = { project, analysis, objects: [first, second] };

  // 2. Cada par dá no máximo um resultado, com medidas em milímetros e sem texto pronto.
  const report = analyzeSpace(house);
  expect(report.status).toBe("complete");
  expect(report.counts.conflict).toBe(1);
  expect(report.findings[0]).toMatchObject({
    category: "K-01",
    certainty: "identified",
    measures: [
      { name: "separation", valueMm: 900 },
      { name: "sharedHeight", valueMm: 850 },
    ],
  });

  // 3. Mudar a cor não pede outra análise. Mover, sim.
  const painted = { ...second, color: "#112233" };
  const moved = { ...second, position: { xMm: 3000, yMm: 2800 } };
  expect(sameSpatialInput(house, { ...house, objects: [first, painted] })).toBe(
    true,
  );
  const after = { ...house, objects: [first, moved] };
  expect(sameSpatialInput(house, after)).toBe(false);

  // 4. Afastados 900 mm, os dois se tocam, e contato não é conflito.
  expect(analyzeSpace(after).findings).toEqual([]);
});
