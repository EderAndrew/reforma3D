import { openHouse } from "@repo/editor/house";
import { proposeEdit, type Rejection } from "@repo/editor/edits";
import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { createIssue, ISSUE_CODES, type Issue } from "@repo/geometry/issues";
import type { MoveRefusal } from "@repo/geometry/move-wall";
import type { Project } from "@repo/geometry/project";
import { describe, expect, it } from "vitest";

import { elementNamesOf } from "./element-names";
import {
  editRejectionMessage,
  editRejectionText,
  issueLines,
  issueText,
  moveRefusalText,
  NOTHING_CHANGED,
  type RejectionContext,
} from "./rejection-texts";

/** Textos de recusa (FR-046, FR-056, FR-057, NFR-008, SEC-008, R-14), sobre a Fixture F. */

const opened = openHouse(JSON.parse(JSON.stringify(referenceHouse.project)));
if (!opened.ok) throw new Error(opened.reason);
const { house } = opened;
const project: Project = house.project;
const context: RejectionContext = {
  project,
  names: elementNamesOf(project, analyzeProject(project)),
};
const NBSP = " ";

/** Código de erro (`opening.overlap`) ou identificador (`south`, `front-door`) em um texto. */
const leaks = (text: string): string[] => [
  ...(text.match(/\b[a-z]+\.[a-z_]+\b/g) ?? []),
  ...project.walls.map(({ id }) => id).filter((id) => text.includes(id)),
  ...project.openings.map(({ id }) => id).filter((id) => text.includes(id)),
];

const refusal = (
  reason: MoveRefusal["reason"],
  by: MoveRefusal["by"] = null,
) => ({ reason, by });

describe("moveWall", () => {
  const door = project.openings[0]?.id ?? "";
  const wall = project.walls[0]?.id ?? "";
  const boundary = project.virtualBoundaries[0]?.id;

  it("cada motivo tem o texto do contrato", () => {
    const wallName = context.names.wall(wall);
    const lower = `${wallName.charAt(0).toLowerCase()}${wallName.slice(1)}`;
    const cases: [MoveRefusal["reason"], MoveRefusal["by"], string][] = [
      [
        "blocked",
        { entity: "opening", id: door },
        `Não dá para mover até aí: ${context.names.opening(door).replace(/^Porta/, "porta")} está no caminho.`,
      ],
      [
        "blocked",
        { entity: "wall", id: wall },
        "Não dá para mover até aí: há outra parede no caminho.",
      ],
      [
        "blocked",
        null,
        "Não dá para mover até aí: há outra parede no caminho.",
      ],
      [
        "linked-wall-consumed",
        { entity: "wall", id: wall },
        `Não dá para mover até aí: ${lower} ficaria sem comprimento.`,
      ],
      [
        "support-lost",
        { entity: "wall", id: wall },
        `Não dá para mover até aí: ${lower} termina antes.`,
      ],
      [
        "not-orthogonal",
        null,
        "Paredes inclinadas ainda não podem ser movidas.",
      ],
      [
        "free-end",
        null,
        "Divisórias e paredes com uma ponta solta ainda não podem ser movidas.",
      ],
      [
        "not-perpendicular",
        { entity: "wall", id: wall },
        `Esta parede encontra ${lower} em um ângulo que o editor ainda não aceita mover.`,
      ],
      ["invalid-distance", null, "Digite uma distância maior que zero."],
    ];
    for (const [reason, by, expected] of cases)
      expect(moveRefusalText({ reason, by }, context), reason).toBe(expected);
  });

  it("limite virtual: cita os dois ambientes", () => {
    if (!boundary) return;
    const text = moveRefusalText(
      refusal("blocked", { entity: "virtualBoundary", id: boundary }),
      context,
    );
    expect(text).toMatch(
      /^Não dá para mover até aí: a divisão entre .+ e .+ está no caminho\.$/,
    );
    expect(
      moveRefusalText(
        refusal("boundary-not-perpendicular", {
          entity: "virtualBoundary",
          id: boundary,
        }),
        context,
      ),
    ).toMatch(/^A divisão entre .+ e .+ encontra esta parede em um ângulo/);
  });

  it("todo motivo da recusa de mover tem texto, sem identificador", () => {
    const reasons: MoveRefusal["reason"][] = [
      "wall-not-found",
      "not-orthogonal",
      "free-end",
      "not-perpendicular",
      "boundary-not-perpendicular",
      "invalid-distance",
      "blocked",
      "linked-wall-consumed",
      "support-lost",
    ];
    for (const reason of reasons) {
      const by = { entity: "wall", id: wall } as const;
      const message = moveRefusalText({ reason, by }, context);
      expect(message, reason).not.toBe("");
      expect(leaks(message), reason).toEqual([]);
    }
  });
});

describe("proposeEdit, pela tela", () => {
  const rejected = (edit: Parameters<typeof proposeEdit>[1]): Rejection => {
    const result = proposeEdit(house, edit);
    if (result.ok) throw new Error("devia recusar");
    return result.rejection;
  };

  it("altura de south para 2,00: a porta não cabe, uma linha por abertura", () => {
    const rejection = rejected({
      type: "wall-size",
      wallId: "south",
      field: "height",
      valueMm: 2000,
    });
    const text = editRejectionText(rejection, context);
    expect(text).toMatch(/não cabe: a parede tem 2,00/);
    expect(leaks(text)).toEqual([]);
    expect(
      editRejectionMessage(rejection, context).endsWith(NOTHING_CHANGED),
    ).toBe(true);
  });

  it("altura em todas as paredes: cita a parede e a altura pedida", () => {
    const rejection = rejected({ type: "all-walls-height", heightMm: 1000 });
    const text = editRejectionText(rejection, context, 1000);
    expect(text).toMatch(new RegExp(`, em .+, não cabe em 1,00${NBSP}m\\.`));
    expect(leaks(text)).toEqual([]);
  });

  it("fora da faixa: o mínimo e o máximo em metros", () => {
    const rejection = rejected({
      type: "wall-size",
      wallId: "middle",
      field: "height",
      valueMm: 50,
    });
    expect(editRejectionText(rejection, context)).toBe(
      `Use um valor entre 0,10${NBSP}m e 10,00${NBSP}m.`,
    );
  });

  it("cor inválida e trecho que não existe mais", () => {
    expect(
      editRejectionMessage(
        rejected({ type: "floor-color", roomId: "living", color: "red" }),
        context,
      ),
    ).toBe(`Use um código como #c3d9e8. ${NOTHING_CHANGED}`);
    expect(
      editRejectionMessage(
        rejected({ type: "floor-color", roomId: "attic", color: "#ffffff" }),
        context,
      ),
    ).toBe(`Este item não está mais na casa. ${NOTHING_CHANGED}`);
  });

  it("nome inválido e ligação trocada (E5, P-26)", () => {
    expect(
      editRejectionMessage(
        rejected({ type: "room-name", roomId: "living", name: "   " }),
        context,
      ),
    ).toBe(`Digite um nome de 1 a 100 caracteres. ${NOTHING_CHANGED}`);
    const message = editRejectionMessage(
      rejected({
        type: "opening-gap",
        openingId: "bedroom-door",
        gapMm: 5000,
      }),
      context,
    );
    expect(message).toBe(
      `Porta entre Sala de estar e Quarto passaria a ligar outros ambientes. ${NOTHING_CHANGED}`,
    );
    expect(leaks(message)).toEqual([]);
  });

  it("valor que não é número, mudança fora do pedido e lista antiga", () => {
    const base = { by: null, limits: null, issues: [] } as const;
    expect(
      editRejectionText({ ...base, reason: "invalid-value" }, context),
    ).toBe("Digite só números, como 2,75, com até 3 casas.");
    expect(
      editRejectionText({ ...base, reason: "unintended-change" }, context),
    ).toBe("Esta mudança alteraria outras partes da casa.");
    expect(editRejectionText({ ...base, reason: "stale-list" }, context)).toBe(
      "As medidas mudaram desde que a lista foi aberta. Confira de novo.",
    );
    expect(
      editRejectionText({ ...base, reason: "invalid-project" }, context),
    ).toBe("Esta mudança não cabe na casa.");
  });

  it("recusas de objeto: o texto vem do código, sem identificador (A-09)", () => {
    const base = { by: null, limits: null, issues: [] } as const;
    expect(
      editRejectionText({ ...base, reason: "too-many-objects" }, context),
    ).toBe(
      "A casa já tem 200 objetos, o máximo desta versão. Remova um para inserir outro.",
    );
    expect(
      editRejectionText({ ...base, reason: "no-insertion-point" }, context),
    ).toBe("Este ambiente não tem um ponto livre para receber o objeto.");
    expect(
      editRejectionText({ ...base, reason: "outside-envelope" }, context),
    ).toBe("O objeto ficaria longe demais da casa.");
    expect(
      editRejectionMessage({ ...base, reason: "too-many-objects" }, context),
    ).toMatch(/ Nada foi alterado\.$/);
  });
});

describe("erros do Geometry Core (R-14)", () => {
  const [one, two, three, four] = project.openings.map(({ id }) => id);
  const bounds = (id: string | undefined): Issue =>
    createIssue({
      code: "opening.out_of_bounds",
      entity: "opening",
      entityId: id ?? "",
      details: { direction: "horizontal", limitMm: 900, reachedMm: 1200 },
    });

  it("mostra até três aberturas e diz quantas faltam", () => {
    const lines = issueLines(
      [one, two, three, four].map(bounds),
      null,
      context,
    );
    expect(lines).toHaveLength(4);
    expect(lines.at(-1)).toBe("E mais 1.");
    expect(lines.slice(0, 3).every((line) => line.includes("não cabe"))).toBe(
      true,
    );
  });

  it("ordem: o elemento editado, as aberturas, as paredes e os ambientes", () => {
    const room = project.rooms[0]?.id ?? "";
    const issues: Issue[] = [
      createIssue({ code: "room.degenerate", entity: "room", entityId: room }),
      createIssue({
        code: "wall.too_short",
        entity: "wall",
        entityId: "partition",
      }),
      bounds(one),
      createIssue({ code: "wall.overlap", entity: "wall", entityId: "south" }),
    ];
    const lines = issueLines(issues, { entity: "wall", id: "south" }, context);
    expect(lines).toEqual([
      "Duas paredes se sobrepõem ao longo do eixo.",
      expect.stringContaining("não cabe"),
      "A parede é mais curta que o mínimo aceito.",
      "A casa ficaria com um ambiente impossível.",
    ]);
  });

  it("encontro e sobreposição", () => {
    const junction = createIssue({
      code: "opening.junction_conflict",
      entity: "opening",
      entityId: one ?? "",
      details: { wallIds: ["south"] },
    });
    expect(issueText(junction, context)).toMatch(
      / invadiria o encontro com .+\.$/,
    );
    const overlap = createIssue({
      code: "opening.overlap",
      entity: "opening",
      entityId: one ?? "",
      details: { openingIds: [one ?? "", two ?? ""] },
    });
    expect(issueText(overlap, context)).toMatch(/ ficaria sobre .+\.$/);
  });

  it("ambientes impossíveis viram uma só linha", () => {
    const room = project.rooms[0]?.id ?? "";
    const lines = issueLines(
      [
        createIssue({
          code: "room.degenerate",
          entity: "room",
          entityId: room,
        }),
        createIssue({ code: "room.overlap", entity: "room", entityId: room }),
      ],
      null,
      context,
    );
    expect(lines).toEqual(["A casa ficaria com um ambiente impossível."]);
  });

  it("todo código tem texto, sem código nem identificador, mesmo sem detalhes", () => {
    for (const code of ISSUE_CODES) {
      for (const entityId of [null, "south", one ?? ""]) {
        const issue = createIssue({ code, entity: "opening", entityId });
        const text = issueText(issue, context);
        expect(text.length, code).toBeGreaterThan(0);
        expect(leaks(text), `${code}: ${text}`).toEqual([]);
        expect(text, code).not.toMatch(/undefined|null|\[object/);
      }
    }
  });
});

describe("recusas do orçamento (SPEC-007, contracts/limits.md § A-10)", () => {
  const base = { limits: null, issues: [], by: null };
  it("diz se a casa cabia ou já não cabia", () => {
    expect(
      editRejectionMessage({ ...base, reason: "house-too-large" }, context),
    ).toBe(
      "O projeto ficaria grande demais para ser salvo. Nada foi alterado.",
    );
    expect(
      editRejectionMessage(
        { ...base, reason: "house-too-large", alreadyTooLarge: true },
        context,
      ),
    ).toBe(
      "O projeto está grande demais para ser salvo. Nada foi alterado. Desfaça mudanças ou remova itens.",
    );
  });
});
