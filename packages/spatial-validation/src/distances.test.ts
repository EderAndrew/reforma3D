import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { FurnitureObject } from "@repo/furniture/object";
import { describe, expect, it } from "vitest";

import { analyzeSpace } from "./analyze.ts";
import {
  distancesAround,
  distancesInFrontOf,
  doorFindings,
  withDoorFindings,
} from "./distances.ts";
import { objectAt } from "./fixtures.ts";

/**
 * Quanto sobra em volta do móvel (SPEC-006, US-006, FR-080 a FR-085). A casa é a de referência, e os valores da
 * tabela "Distâncias" são os de contracts/fixtures.md, feitos à mão.
 */
const { project } = referenceHouse;
const analysis = analyzeProject(project);

const around = (objects: readonly FurnitureObject[], id: string) =>
  distancesAround({ project, analysis, objects }, id);

const wall = (id: string) => ({ entity: "wall", id });
const object = (id: string) => ({ entity: "object", id });
const free = (valueMm: number, obstacle: object) => ({
  kind: "free",
  valueMm,
  obstacle,
});

const sofa = objectAt({ id: "sofa", type: "sofa", at: [3000, 1900] });
const SOFA = {
  front: free(1450, wall("south")),
  // Passa pelo limite virtual entre a sala e a cozinha.
  back: free(3750, wall("north")),
  right: free(1900, wall("middle")),
  // A divisória acaba antes da faixa.
  left: free(2000, wall("west")),
};

describe("tabela 'Distâncias' das fixtures (SC-008)", () => {
  it("o sofá em (3000, 1900)", () => {
    expect(around([sofa], "sofa")).toEqual(SOFA);
  });

  it("os lados são os do móvel, e giram com ele (EC-07)", () => {
    const turned = { ...sofa, rotationDeg: 90 };
    expect(around([turned], "sofa")).toEqual({
      front: free(2450, wall("middle")),
      // Girado, a faixa alcança a ponta da divisória.
      back: free(950, wall("partition")),
      right: free(3200, wall("north")),
      left: free(900, wall("south")),
    });
  });
});

describe("o que é obstáculo (FR-080, FR-084)", () => {
  it("outro móvel, pela parte mais próxima", () => {
    const table = objectAt({
      id: "mesa",
      type: "coffee-table",
      at: [3000, 500],
    });
    expect(around([sofa, table], "sofa")?.front).toEqual(
      free(650, object("mesa")),
    );
  });

  it("um tapete no chão não conta", () => {
    const rug = objectAt({ id: "tapete", type: "rug", at: [3000, 800] });
    expect(around([sofa, rug], "sofa")).toEqual(SOFA);
  });

  it("um tapete erguido conta", () => {
    const rug = objectAt({
      id: "tapete",
      type: "rug",
      at: [3000, 500],
      elevation: 400,
    });
    expect(around([sofa, rug], "sofa")?.front).toEqual(
      free(250, object("tapete")),
    );
  });

  it("o que está acima da altura dele não conta", () => {
    const picture = objectAt({
      id: "quadro",
      type: "picture",
      at: [3000, 800],
      elevation: 1200,
    });
    expect(around([sofa, picture], "sofa")).toEqual(SOFA);
  });

  it("o que só encosta na borda da faixa não conta", () => {
    // O armário ocupa x de 1200 a 2000,5: entra 0,5 mm na faixa do sofá.
    const cabinet = objectAt({
      id: "a",
      type: "cabinet",
      at: [1600.5, 500],
    });
    expect(around([sofa, cabinet], "sofa")).toEqual(SOFA);
  });

  it("um vão não conta: a medida segue até o próximo obstáculo", () => {
    // De frente para a porta do quarto, em `middle`.
    const cabinet = objectAt({ id: "a", type: "cabinet", at: [5000, 900] });
    expect(around([cabinet], "a")?.right).toEqual(free(4600, wall("east")));
  });
});

describe("zero, ocupado e nada (FR-085)", () => {
  it("encostado a até 1 mm é zero", () => {
    const cabinet = objectAt({ id: "a", type: "cabinet", at: [400.8, 2000] });
    expect(around([cabinet], "a")?.left).toEqual(free(0, wall("west")));
  });

  it("o que cruza o plano da face já ocupa aquele lado (EC-81)", () => {
    const chair = objectAt({ id: "cadeira", type: "chair", at: [3000, 2300] });
    const table = objectAt({ id: "mesa", type: "table", at: [3000, 1900] });
    expect(around([chair, table], "cadeira")?.front).toEqual({
      kind: "inside",
      obstacle: object("mesa"),
    });
  });

  // De frente para a janela da sala, na altura dela, não há nada dentro da casa.
  const atWindow = objectAt({
    id: "a",
    type: "cabinet",
    at: [4000, 1000],
    elevation: 1000,
  });

  it("sem obstáculo até o fim da casa, nada", () => {
    expect(around([atWindow], "a")?.front).toEqual({ kind: "none" });
  });

  it("o que está além da casa não conta", () => {
    const outside = objectAt({
      id: "fora",
      type: "wardrobe",
      at: [4000, -1000],
    });
    expect(around([atWindow, outside], "a")?.front).toEqual({ kind: "none" });
  });
});

describe("sem distâncias", () => {
  it("um móvel todo fora da casa", () => {
    const lost = objectAt({ id: "s", type: "sofa", at: [-5000, -5000] });
    expect(around([lost], "s")).toBeNull();
  });

  it("um móvel em parte fora tem distâncias", () => {
    const half = objectAt({ id: "s", type: "sofa", at: [-100, 2000] });
    expect(around([half], "s")?.right).toEqual(free(5000, wall("middle")));
  });

  it("um objeto que não existe", () => {
    expect(around([sofa], "nada")).toBeNull();
  });
});

const inFront = (objects: readonly FurnitureObject[], id: string) =>
  distancesInFrontOf({ project, analysis, objects }, id);
const tooClose = (objects: readonly FurnitureObject[], requestedMm: number) =>
  doorFindings({ project, analysis, objects }, requestedMm);
/** Os K-07 de uma porta só: o resto da casa não interessa ao teste. */
const tooCloseTo = (
  openingId: string,
  objects: readonly FurnitureObject[],
  requestedMm: number,
) =>
  tooClose(objects, requestedMm).filter(
    ({ elements }) => elements[0]?.id === openingId,
  );

// Armário a 50 mm da porta do quarto (tabela "Vãos"): na porta, `left` é a sala e `right`, o quarto.
const cabinet = (x = 6325, y = 900) =>
  objectAt({ id: "armario", type: "cabinet", at: [x, y], rotation: 90 });

describe("em frente a portas e passagens (FR-065, FR-067)", () => {
  it("cada lado, a partir da face da parede", () => {
    expect(inFront([cabinet()], "bedroom-door")).toEqual({
      left: { distance: free(4300, wall("partition")), roomIds: ["living"] },
      right: { distance: free(50, object("armario")), roomIds: ["bedroom"] },
    });
  });

  it("a porta da rua mede os dois lados, sem parar no fim da casa (EC-79, A-05)", () => {
    expect(inFront([], "front-door")).toEqual({
      left: { distance: free(6100, wall("north")), roomIds: ["living"] },
      right: { distance: { kind: "none" }, roomIds: [] },
    });
    const outside = objectAt({ id: "fora", type: "cabinet", at: [750, -5000] });
    expect(inFront([outside], "front-door")?.right.distance).toEqual(
      free(4575, object("fora")),
    );
  });

  it("um tapete no chão não conta, e um erguido conta", () => {
    const rug = (elevation: number) =>
      objectAt({ id: "tapete", type: "rug", at: [7100, 900], elevation });
    expect(inFront([rug(0)], "bedroom-door")?.right.distance).toEqual(
      free(4000, wall("east")),
    );
    expect(inFront([rug(400)], "bedroom-door")?.right.distance).toMatchObject({
      obstacle: object("tapete"),
    });
  });

  it("o que está acima do vão não conta", () => {
    const picture = objectAt({
      id: "quadro",
      type: "picture",
      at: [6100, 900],
      rotation: 90,
      elevation: 2200,
    });
    expect(inFront([picture], "bedroom-door")?.right.distance).toEqual(
      free(4000, wall("east")),
    );
  });

  it("quem cruza o plano da face dá distância zero, e quem encosta também", () => {
    expect(inFront([cabinet(6150)], "bedroom-door")?.right.distance).toEqual({
      kind: "inside",
      obstacle: object("armario"),
    });
    expect(inFront([cabinet(6275)], "bedroom-door")?.right.distance).toEqual(
      free(0, object("armario")),
    );
  });

  it("janela, e o que não existe, não têm frente", () => {
    expect(inFront([], "living-window")).toBeNull();
    expect(inFront([], "nada")).toBeNull();
  });
});

describe("o K-07, com a distância pedida (FR-066)", () => {
  it("um por lado, com a medida e o valor pedido", () => {
    expect(tooCloseTo("bedroom-door", [cabinet()], 600)).toEqual([
      {
        key: JSON.stringify(["K-07", "opening", "bedroom-door", "right"]),
        category: "K-07",
        severity: "attention",
        certainty: "identified",
        side: "right",
        elements: [
          { entity: "opening", id: "bedroom-door" },
          object("armario"),
        ],
        measures: [
          { name: "frontDistance", valueMm: 50 },
          { name: "requested", valueMm: 600 },
        ],
        place: { point: { x: 6025, y: 900 }, roomIds: ["bedroom"] },
      },
    ]);
  });

  it("os dois lados da porta dão dois resultados", () => {
    const sofa = objectAt({
      id: "sofa",
      type: "sofa",
      at: [5200, 900],
      rotation: 90,
    });
    expect(
      tooCloseTo("bedroom-door", [cabinet(), sofa], 600).map(
        ({ side }) => side,
      ),
    ).toEqual(["left", "right"]);
  });

  it("só quando falta mais que τ", () => {
    expect(tooCloseTo("bedroom-door", [cabinet()], 50)).toEqual([]);
    expect(tooCloseTo("bedroom-door", [cabinet()], 51)).toEqual([]);
    expect(tooCloseTo("bedroom-door", [cabinet()], 52)).toHaveLength(1);
  });

  it("uma parede perto não gera (EC-80)", () => {
    expect(tooClose([], 10_000)).toEqual([]);
  });

  it("um móvel atrás de uma parede não gera", () => {
    // A divisória cobre toda a largura dele dentro da faixa.
    expect(tooCloseTo("bedroom-door", [cabinet(1000, 800)], 10_000)).toEqual(
      [],
    );
  });

  it("um móvel que a parede não cobre por inteiro gera, com a distância livre do lado", () => {
    const [finding] = tooCloseTo("bedroom-door", [cabinet(1000, 900)], 10_000);
    expect(finding?.elements[1]).toEqual(object("armario"));
    expect(finding?.measures[0]?.valueMm).toBe(4300);
  });

  it("a ordem das listas não muda o resultado", () => {
    const sofa = objectAt({
      id: "sofa",
      type: "sofa",
      at: [5200, 900],
      rotation: 90,
    });
    expect(tooClose([sofa, cabinet()], 600)).toEqual(
      tooClose([cabinet(), sofa], 600),
    );
  });

  it("junta-se ao relatório na ordem dele, com as contagens refeitas (FR-069)", () => {
    const report = analyzeSpace({ project, analysis, objects: [cabinet()] });
    const merged = withDoorFindings(report, tooClose([cabinet()], 600));
    expect(merged.counts.attention).toBe(report.counts.attention + 1);
    expect(merged.findings.map(({ category }) => category)).toContain("K-07");
    expect(withDoorFindings(report, [])).toBe(report);
  });

  it("quem ocupa o vão conta só no K-05", () => {
    expect(tooCloseTo("bedroom-door", [cabinet(5950)], 600)).toEqual([]);
    const chair = objectAt({ id: "cadeira", type: "chair", at: [6800, 900] });
    const [finding] = tooCloseTo("bedroom-door", [cabinet(5950), chair], 2000);
    expect(finding?.elements[1]).toEqual(object("cadeira"));
  });
});
