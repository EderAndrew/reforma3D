import { furnishedHouse } from "@repo/furniture/fixtures";
import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { describe, expect, it } from "vitest";

import { analyzeSpace } from "../src/analyze.ts";

/**
 * A casa mobiliada da tabela J (SPEC-006, SC-001, SC-003): 21 móveis bem postos, na Casa F. Nenhum conflito e nenhuma
 * atenção; só o quadro, que está a 5 mm da parede, é informado como sem nada encostado.
 */
describe("casa mobiliada", () => {
  const { project } = referenceHouse;
  const report = analyzeSpace({
    project,
    analysis: analyzeProject(project),
    objects: furnishedHouse.objects.map(({ object }) => object),
  });

  it("zero conflitos, zero atenções e uma informação", () => {
    expect(report.counts).toEqual({ conflict: 0, attention: 0, info: 1 });
    expect(report.status).toBe("complete");
    expect(report.limits).toBe("checked");
  });

  it("a informação é o K-11 do quadro, a 1.200 do chão", () => {
    expect(report.findings).toMatchObject([
      {
        category: "K-11",
        elements: [{ entity: "object", id: "objeto-8" }],
        measures: [{ name: "floorDistance", valueMm: 1200 }],
      },
    ]);
  });
});
