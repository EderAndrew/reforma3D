import { dimensionedRoom } from "@repo/geometry/fixtures/dimensions";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import type { Dimension, Project } from "@repo/geometry/project";
import { unconfirmedRoom } from "@repo/renderer/fixtures";
import { openProject } from "@repo/renderer/open-project";
import { describe, expect, it } from "vitest";

import { noticesOf } from "./measurement-notices";

// Espaço que não quebra linha entre o número e a unidade.
const NBSP = " ";

function noticesFor(project: Project) {
  const opened = openProject(project);
  if (opened.kind !== "ready") throw new Error(`situação ${opened.kind}`);
  return noticesOf(opened);
}

const kindsOf = (project: Project) =>
  noticesFor(project).notices.map(({ kind }) => kind);

// A Fixture I mede 4,00 × 5,00 m, com as cotas `width`, de 4000, e `length`, de 5050.
const [width, length] = dimensionedRoom.project.dimensions;
if (!width || !length) throw new Error("a Fixture I mudou");

const roomWith = (...dimensions: Dimension[]): Project => ({
  ...dimensionedRoom.project,
  dimensions,
});

const unconfirmed = (dimension: Dimension): Dimension => ({
  ...dimension,
  source: "inferred",
  status: "unconfirmed",
});

describe("noticesOf: situação", () => {
  it("confirma as medidas da casa de referência, sem nenhum detalhe", () => {
    expect(noticesFor(referenceHouse.project)).toEqual({
      notices: [
        {
          kind: "confirmed",
          title: "Medidas do modelo revisadas",
          text: "Os valores do modelo foram revisados. Isso não substitui medir no local.",
        },
      ],
      details: [],
    });
  });

  it("avisa que há medidas não confirmadas na Fixture P", () => {
    expect(noticesFor(unconfirmedRoom.project)).toEqual({
      notices: [
        {
          kind: "unconfirmed",
          title: "Há medidas não revisadas",
          text: "O desenho usa medidas que ainda não foram revisadas. Você pode continuar e salvar assim. Confira no local antes de comprar ou contratar.",
        },
      ],
      details: [],
    });
  });

  it("avisa que as medidas não combinam na Fixture I", () => {
    expect(noticesFor(dimensionedRoom.project).notices).toEqual([
      {
        kind: "inconsistent",
        title: "Há medidas que diferem do desenho",
        text: "Uma medida informada difere do desenho. O desenho não foi alterado.",
      },
    ]);
  });

  it("traz os dois avisos juntos quando há os dois problemas (FR-010)", () => {
    const project = {
      ...unconfirmedRoom.project,
      dimensions: [width, length],
    };
    expect(kindsOf(project)).toEqual(["inconsistent", "unconfirmed"]);
  });

  it("não chama de confirmada uma casa vazia (EC-01)", () => {
    const empty: Project = {
      ...referenceHouse.project,
      walls: [],
      rooms: [],
      openings: [],
      virtualBoundaries: [],
      dimensions: [],
    };
    expect(noticesFor(empty)).toEqual({
      notices: [
        {
          kind: "empty",
          title: "Casa sem paredes",
          text: "Este projeto ainda não tem paredes nem ambientes.",
        },
      ],
      details: [],
    });
  });
});

describe("noticesOf: detalhe por cota", () => {
  it("mostra a medida informada, a do desenho e a diferença da Fixture I", () => {
    expect(noticesFor(dimensionedRoom.project).details).toEqual([
      {
        id: "length",
        place: dimensionedRoom.project.rooms[0]?.name,
        declared: `5,05${NBSP}m`,
        drawn: `5,00${NBSP}m`,
        difference: `0,05${NBSP}m`,
        isUnconfirmed: false,
        conflictsWith: [],
      },
    ]);
  });

  it("mostra a diferença sem sinal quando a medida informada é menor", () => {
    expect(
      noticesFor(roomWith({ ...length, value: 4950 })).details,
    ).toMatchObject([{ declared: `4,95${NBSP}m`, difference: `0,05${NBSP}m` }]);
  });

  it("não lista uma cota confirmada que corresponde ao desenho", () => {
    expect(noticesFor(roomWith(width))).toMatchObject({
      notices: [{ kind: "confirmed" }],
      details: [],
    });
  });

  it("lista as cotas em conflito, cada uma com o valor da outra", () => {
    const { notices, details } = noticesFor(
      roomWith(length, { ...length, id: "other", value: 5000 }),
    );
    expect(notices).toMatchObject([{ kind: "inconsistent" }]);
    expect(details).toMatchObject([
      {
        id: "length",
        difference: `0,05${NBSP}m`,
        conflictsWith: [`5,00${NBSP}m`],
      },
      { id: "other", difference: null, conflictsWith: [`5,05${NBSP}m`] },
    ]);
  });

  it("informa o conflito mesmo quando cada cota está na tolerância do desenho", () => {
    // 4,992 e 5,008 m ficam a 8 mm do desenho, e a 16 mm uma da outra.
    const { notices, details } = noticesFor(
      roomWith(
        { ...length, value: 4992 },
        { ...length, id: "other", value: 5008 },
      ),
    );
    expect(notices).toMatchObject([{ kind: "inconsistent" }]);
    expect(details).toMatchObject([
      { declared: `4,992${NBSP}m`, conflictsWith: [`5,008${NBSP}m`] },
      { declared: `5,008${NBSP}m`, conflictsWith: [`4,992${NBSP}m`] },
    ]);
  });

  it("não repete o mesmo valor quando várias cotas iguais contradizem outra", () => {
    const { details } = noticesFor(
      roomWith(
        length,
        { ...length, id: "b", value: 5000 },
        { ...length, id: "c", value: 5000 },
      ),
    );
    expect(details[0]?.conflictsWith).toEqual([`5,00${NBSP}m`]);
  });

  it("limita os valores em conflito e diz quantos faltam", () => {
    const { details } = noticesFor(
      roomWith(
        length,
        ...[4900, 4920, 4940, 4960, 4980].map((value) => ({
          ...length,
          id: `d${String(value)}`,
          value,
        })),
      ),
    );
    expect(details[0]?.conflictsWith).toEqual([
      `4,90${NBSP}m`,
      `4,92${NBSP}m`,
      `4,94${NBSP}m`,
      "mais 2",
    ]);
  });

  it("detalha a divergência não confirmada sem dizer que as medidas não combinam", () => {
    const { notices, details } = noticesFor(roomWith(unconfirmed(length)));
    expect(notices).toMatchObject([{ kind: "unconfirmed" }]);
    expect(details).toMatchObject([
      { id: "length", difference: `0,05${NBSP}m`, isUnconfirmed: true },
    ]);
  });

  it("lista a cota não confirmada que corresponde ao desenho, sem diferença", () => {
    expect(noticesFor(roomWith(unconfirmed(width)))).toMatchObject({
      notices: [{ kind: "unconfirmed" }],
      details: [
        {
          id: "width",
          drawn: `4,00${NBSP}m`,
          difference: null,
          isUnconfirmed: true,
        },
      ],
    });
  });
});

it("nenhum texto chama o projeto de inválido (FR-012, SC-024)", () => {
  const projects = [
    referenceHouse.project,
    dimensionedRoom.project,
    { ...unconfirmedRoom.project, dimensions: [width, length] },
  ];
  expect(JSON.stringify(projects.map(noticesFor))).not.toMatch(/inv[áa]lid/i);
});
