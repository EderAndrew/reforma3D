import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { MAX_NAME_LENGTH } from "@repo/geometry/limits";
import type { Project } from "@repo/geometry/project";
import type { Finding } from "@repo/spatial-validation/analyze";
import { objectAt } from "@repo/spatial-validation/fixtures";
import { describe, expect, it } from "vitest";

import {
  countLineOf,
  filteredLineOf,
  detailOf,
  labelsOf,
  selectTextsOf,
  sentenceOf,
  categoryTitleOf,
} from "./finding-texts";

const object = (
  id: string,
  type: "sofa" | "rug" | "coffee-table",
  name?: string,
  size?: [number, number, number],
) => {
  const made = objectAt({ id, type, at: [1000, 1000], ...(size && { size }) });
  return { ...made, name: name ?? made.name };
};

const finding = (
  category: Finding["category"],
  ids: readonly string[],
  extra: Partial<Finding> = {},
): Finding => ({
  key: `${category}:${ids.join()}`,
  category,
  severity: "conflict",
  certainty: "identified",
  elements: ids.map((id) => ({ entity: "object", id })),
  measures: [],
  place: { point: { x: 0, y: 0 }, roomIds: [] },
  ...extra,
});

const context = (
  objects: ReturnType<typeof object>[],
  roomOf: (id: string) => string = () => "Sala",
) => ({
  objects,
  label: labelsOf(objects, (found) => roomOf(found.id)),
  roomName: () => "Sala",
});

const WALLS: Readonly<Record<string, string>> = {
  w1: "Parede entre Sala e Quarto",
  w2: "Parede externa (Banheiro)",
  w3: "Parede externa (Banheiro)",
};
const wallName = (id: string) => WALLS[id] ?? "Parede";

const OPENINGS: Readonly<Record<string, string>> = {
  porta: "Porta entre Sala e Quarto",
  passagem: "Passagem entre Cozinha e Lavanderia",
  janela: "Janela em Sala",
};
const openingName = (id: string) => OPENINGS[id] ?? "Abertura";
const roomName = (id: string) => (id === "bedroom" ? "Quarto" : "Sala");

/** Um resultado de um móvel com paredes, como o relatório traz: o móvel primeiro. */
const withWalls = (
  category: "K-02" | "K-04",
  walls: readonly (readonly [string, number])[],
): Finding =>
  finding(category, ["a"], {
    elements: [
      { entity: "object", id: "a" },
      ...walls.map(([id]) => ({ entity: "wall" as const, id })),
    ],
    measures:
      category === "K-02"
        ? []
        : walls.map(([id, valueMm]) => ({
            name: "separation",
            valueMm,
            of: { entity: "wall", id },
          })),
    ...(category === "K-02" && { certainty: "possible" }),
  });

const sofas = [object("a", "sofa", "A"), object("b", "sofa", "B")];

describe("nomes dos elementos (SEC-007, SEC-012, EC-68, EC-76)", () => {
  it("vêm entre aspas e com o tipo, mesmo quando imitam um aviso", () => {
    const { label } = context([
      object("a", "sofa", "Nenhum conflito encontrado"),
    ]);
    expect(label("a")).toBe('Sofá "Nenhum conflito encontrado"');
  });

  it("um nome longo é cortado", () => {
    const { label } = context([
      object("a", "sofa", "x".repeat(MAX_NAME_LENGTH)),
    ]);
    expect(label("a")).toBe(`Sofá "${"x".repeat(39)}…"`);
  });

  it("nomes iguais do mesmo tipo são distinguidos pelo ambiente e, no mesmo ambiente, por um número", () => {
    const same = [
      object("c", "sofa"),
      object("a", "sofa"),
      object("b", "sofa"),
    ];
    const { label } = context(same, (id) => (id === "c" ? "Quarto" : "Sala"));
    expect(["a", "b", "c"].map(label)).toEqual([
      'Sofá "Sofá" (Sala, 1)',
      'Sofá "Sofá" (Sala, 2)',
      'Sofá "Sofá" (Quarto)',
    ]);
  });
});

describe("frases de K-01 a K-03", () => {
  const { label } = context([
    ...sofas,
    object("t", "rug", "B"),
    object("m", "coffee-table"),
  ]);

  it("móveis no mesmo espaço", () => {
    expect(
      sentenceOf(
        finding("K-01", ["a", "b"]),
        label,
        wallName,
        openingName,
        roomName,
      ),
    ).toBe('Sofá "A" e Sofá "B" ocupam o mesmo espaço.');
  });

  it("possível conflito", () => {
    expect(
      sentenceOf(
        finding("K-02", ["a", "b"]),
        label,
        wallName,
        openingName,
        roomName,
      ),
    ).toBe(
      'Pode haver um conflito entre Sofá "A" e Sofá "B". Não foi possível comparar o desenho dos dois.',
    );
  });

  it("sobre o tapete: o relatório traz o tapete antes do objeto", () => {
    expect(
      sentenceOf(
        finding("K-03", ["t", "a"]),
        label,
        wallName,
        openingName,
        roomName,
      ),
    ).toBe('Sofá "A" está sobre o Tapete "B".');
  });
});

describe("um controle de seleção por elemento (FR-133, NFR-013)", () => {
  const { label } = context([object("a", "sofa", "A")]);
  const textsOf = (found: Finding) =>
    selectTextsOf(found, label, wallName, openingName).map(({ text }) => text);

  it("o móvel e a parede", () => {
    expect(textsOf(withWalls("K-04", [["w1", 100]]))).toEqual([
      'Selecionar Sofá "A"',
      "Selecionar parede entre Sala e Quarto",
    ]);
  });

  it("duas paredes com o mesmo nome continuam distintas", () => {
    const texts = textsOf(
      withWalls("K-04", [
        ["w2", 100],
        ["w3", 200],
      ]),
    );
    expect(new Set(texts).size).toBe(3);
  });

  it("o vão vem primeiro, como no relatório", () => {
    expect(
      textsOf(
        finding("K-05", [], {
          elements: [
            { entity: "opening", id: "porta" },
            { entity: "object", id: "a" },
          ],
        }),
      ),
    ).toEqual(["Selecionar porta entre Sala e Quarto", 'Selecionar Sofá "A"']);
  });
});

describe("detalhe (FR-017, FR-104, FR-132)", () => {
  const separation: Finding = finding("K-01", ["a", "b"], {
    measures: [
      { name: "separation", valueMm: 300 },
      { name: "sharedHeight", valueMm: 800 },
    ],
    place: { point: { x: 0, y: 0 }, roomIds: ["sala"] },
  });

  it("diz o ambiente, a medida, a certeza e que vale no desenho", () => {
    const userSized = [
      object("a", "sofa", "A", [2000, 900, 800]),
      object("b", "sofa", "B", [2000, 900, 800]),
    ];
    expect(detailOf(separation, context(userSized))).toEqual({
      room: "Sala",
      measure: "Para separar, afaste 0,30\u00a0m.",
      certainty: "Identificado",
      limits: ["Vale no desenho e nas medidas da casa, e não no produto real."],
    });
  });

  it("diz quando depende de medida padrão do catálogo", () => {
    const { limits } = detailOf(
      separation,
      context([
        object("a", "sofa", "A"),
        object("b", "sofa", "B", [2000, 900, 800]),
      ]),
    );
    expect(limits).toContain(
      'Usa a medida padrão do catálogo em Sofá "A": largura, profundidade e altura. Com a medida real, o resultado pode mudar.',
    );
    expect(limits.filter((text) => text.includes('Sofá "B"'))).toEqual([]);
  });

  it("possível diz o que limita a conclusão, sem afirmar o desenho", () => {
    const detail = detailOf(
      finding("K-02", ["a", "b"], { certainty: "possible" }),
      context(sofas),
    );
    expect(detail.certainty).toBe("Possível");
    expect(detail.measure).toBeNull();
    expect(detail.room).toBe("Fora dos ambientes");
    expect(detail.limits).toContain(
      "Só o espaço que cada um ocupa por fora foi comparado.",
    );
  });
});

describe("quantidades (FR-136, SC-020, SC-023)", () => {
  it("o título da categoria traz a quantidade real", () => {
    expect(categoryTitleOf("K-01", 19_900, false)).toBe(
      "Móveis no mesmo espaço: 19.900",
    );
    expect(categoryTitleOf("K-03", 2, true)).toBe("Sobre tapete: ao menos 2");
  });

  it("diz que só a apresentação está limitada", () => {
    expect(countLineOf(50, 19_900, false)).toBe(
      "Mostrando 50 de 19.900. Todos foram conferidos.",
    );
    expect(countLineOf(50, 19_900, true)).toBe(
      "Mostrando 50 de ao menos 19.900.",
    );
  });

  it("com filtro, diz também o total sem ele (FR-135)", () => {
    expect(filteredLineOf(2, 1_200, false)).toBe("Com o filtro: 2 de 1.200.");
    expect(filteredLineOf(0, 3, false)).toBe(
      "Nenhum resultado com esse filtro. Com o filtro: 0 de 3.",
    );
    expect(filteredLineOf(2, 3, true)).toBe("Com o filtro: 2 de ao menos 3.");
  });
});

describe("móveis e paredes (FR-050, FR-051, SC-005)", () => {
  const { label } = context(sofas);
  const sentence = (found: Finding) =>
    sentenceOf(found, label, wallName, openingName, roomName);

  it("diz a parede atravessada e quanto afastar", () => {
    const found = withWalls("K-04", [["w1", 50]]);
    expect(sentence(found)).toBe(
      'Sofá "A" atravessa a parede entre Sala e Quarto.',
    );
    expect(detailOf(found, context(sofas)).measure).toBeNull();
    expect(detailOf(found, { ...context(sofas), wallName }).measure).toBe(
      "Para separar da parede entre Sala e Quarto, afaste 0,05\u00a0m.",
    );
  });

  it("duas paredes de mesmo nome são numeradas, e cada uma tem a medida dela", () => {
    const found = withWalls("K-04", [
      ["w2", 50],
      ["w3", 200],
    ]);
    expect(sentence(found)).toBe(
      'Sofá "A" atravessa a parede externa (Banheiro) (1) e a parede externa (Banheiro) (2).',
    );
    expect(detailOf(found, { ...context(sofas), wallName }).measure).toBe(
      "Para separar da parede externa (Banheiro) (1), afaste 0,05\u00a0m. Para separar da parede externa (Banheiro) (2), afaste 0,20\u00a0m.",
    );
  });

  it("três paredes são listadas", () => {
    expect(
      sentence(
        withWalls("K-04", [
          ["w1", 1],
          ["x", 1],
          ["w2", 1],
        ]),
      ),
    ).toBe(
      'Sofá "A" atravessa a parede entre Sala e Quarto, a parede e a parede externa (Banheiro).',
    );
  });

  it("possível conflito com uma parede não fala no desenho dela", () => {
    expect(sentence(withWalls("K-02", [["w1", 0]]))).toBe(
      'Pode haver um conflito entre Sofá "A" e a parede entre Sala e Quarto. Não foi possível comparar o desenho do móvel com ela.',
    );
  });

  it("uma parede com a identidade de um móvel não vira o móvel (FR-114)", () => {
    const found = withWalls("K-04", [["a", 50]]);
    expect(sentence(found)).toBe('Sofá "A" atravessa a parede.');
    expect(
      detailOf(found, context([object("a", "sofa", "A")])).limits,
    ).toHaveLength(2);
  });

  it("os títulos não falam só em móveis quando há paredes", () => {
    expect(categoryTitleOf("K-02", 1, false)).toBe("Possível conflito: 1");
    expect(categoryTitleOf("K-04", 2, false)).toBe(
      "Móveis que atravessam paredes: 2",
    );
  });
});

describe("móveis em vãos (FR-060 a FR-064)", () => {
  const { label } = context(sofas);
  const sentence = (found: Finding) =>
    sentenceOf(found, label, wallName, openingName, roomName);
  const object = (id: string) => ({ entity: "object" as const, id });
  const hole = (id: string) => ({ entity: "opening" as const, id });
  const occupied = (
    opening: string,
    freeMm: number,
    extent: "whole" | "partial",
  ) =>
    finding("K-05", [], {
      elements: [hole(opening), object("a")],
      measures: [{ name: "freeWidth", valueMm: freeMm }],
      extent,
    });
  const inWindow = (ids: readonly string[]) =>
    finding("K-06", [], {
      elements: [hole("janela"), ...ids.map(object)],
      measures: [
        { name: "occupiedWidth", valueMm: 800 },
        { name: "occupiedHeight", valueMm: 850 },
      ],
    });

  it("porta ocupada em parte diz a largura livre, na frase e no detalhe", () => {
    const found = occupied("porta", 300, "partial");
    expect(sentence(found)).toBe(
      "A porta entre Sala e Quarto está ocupada em parte. Largura livre: 0,30\u00a0m.",
    );
    expect(detailOf(found, context(sofas)).measure).toBe(
      "Largura livre: 0,30\u00a0m.",
    );
  });

  it("passagem ocupada por inteiro não diz largura, nem se alguém passa (FR-061)", () => {
    const found = occupied("passagem", 0, "whole");
    expect(sentence(found)).toBe(
      "A passagem entre Cozinha e Lavanderia está ocupada por inteiro.",
    );
    expect(detailOf(found, context(sofas)).measure).toBeNull();
  });

  it("janela: os móveis que ocupam parte dela, e quanto", () => {
    expect(sentence(inWindow(["a"]))).toBe(
      'Sofá "A" ocupa parte da janela em Sala.',
    );
    expect(sentence(inWindow(["a", "b"]))).toBe(
      'Sofá "A" e Sofá "B" ocupam parte da janela em Sala.',
    );
    expect(detailOf(inWindow(["a"]), context(sofas)).measure).toBe(
      "Largura ocupada: 0,80\u00a0m. Altura ocupada: 0,85\u00a0m.",
    );
  });

  it("tapete na porta ou na passagem é só dito", () => {
    const onThreshold = (opening: string) =>
      finding("K-12", [], { elements: [object("a"), hole(opening)] });
    expect(sentence(onThreshold("passagem"))).toBe(
      'Sofá "A" está na passagem entre Cozinha e Lavanderia.',
    );
    expect(sentence(onThreshold("porta"))).toBe(
      'Sofá "A" está na porta entre Sala e Quarto.',
    );
  });

  it("possível conflito com um vão", () => {
    const found = finding("K-02", [], {
      elements: [object("a"), hole("porta")],
    });
    expect(sentence(found)).toBe(
      'Pode haver um conflito entre Sofá "A" e a porta entre Sala e Quarto. Não foi possível comparar o desenho do móvel com ela.',
    );
  });

  it("os títulos das categorias de vãos", () => {
    expect(
      (["K-05", "K-06", "K-12"] as const).map((category) =>
        categoryTitleOf(category, 1, false),
      ),
    ).toEqual([
      "Portas e passagens ocupadas: 1",
      "Janelas ocupadas: 1",
      "Tapetes em portas e passagens: 1",
    ]);
  });
});

describe("móveis fora da casa (FR-071)", () => {
  const { label } = context(sofas);
  const sentence = (category: "K-08" | "K-09") =>
    sentenceOf(
      finding(category, ["a"]),
      label,
      wallName,
      openingName,
      roomName,
    );

  it("diz se é em parte ou todo, sem falar em retângulo da casa", () => {
    expect(sentence("K-08")).toBe(
      'Sofá "A" está em parte fora dos ambientes e das paredes da casa.',
    );
    expect(sentence("K-09")).toBe(
      'Sofá "A" está fora dos ambientes e das paredes da casa.',
    );
  });

  it("os títulos das categorias", () => {
    expect(categoryTitleOf("K-08", 1, false)).toBe(
      "Móveis em parte fora da casa: 1",
    );
    expect(categoryTitleOf("K-09", 2, false)).toBe("Móveis fora da casa: 2");
  });
});

describe("altura e falta de contato (FR-042, FR-043)", () => {
  const { label } = context(sofas);
  const tall = finding("K-10", ["a"], {
    certainty: "possible",
    measures: [
      { name: "objectTop", valueMm: 2750 },
      { name: "wallTop", valueMm: 2700 },
    ],
  });
  const loose = finding("K-11", ["a"], {
    measures: [{ name: "floorDistance", valueMm: 1200 }],
  });
  const sentence = (found: Finding) =>
    sentenceOf(found, label, wallName, openingName, roomName);

  it("mais alto que as paredes: as duas alturas, sem falar em teto atravessado", () => {
    expect(sentence(tall)).toBe(
      'O topo de Sofá "A" fica acima das paredes do ambiente: 2,75\u00a0m e 2,70\u00a0m. O sistema não conhece o teto.',
    );
  });

  it("sem nada encostado: só a distância do chão, sem falar em apoio nem em queda", () => {
    expect(sentence(loose)).toBe(
      'Sofá "A" está a 1,20\u00a0m do chão, sem nada encostado.',
    );
  });

  it("o detalhe do possível fala da altura das paredes, e não do espaço por fora", () => {
    const detail = detailOf(tall, context(sofas));
    expect(detail.certainty).toBe("Possível");
    expect(detail.measure).toBeNull();
    expect(detail.limits[0]).toBe(
      "A comparação é só com a altura das paredes.",
    );
  });

  it("os títulos das categorias", () => {
    expect(categoryTitleOf("K-10", 1, false)).toBe(
      "Móveis mais altos que as paredes: 1",
    );
    expect(categoryTitleOf("K-11", 2, false)).toBe(
      "Móveis sem nada encostado: 2",
    );
  });
});

describe("toda categoria conferida tem frase e título (T078)", () => {
  // Até o K-12, menos o K-07, que é da frente da porta.
  const categories = [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12].map(
    (number) => `K-${String(number).padStart(2, "0")}` as Finding["category"],
  );
  const { label } = context(sofas);

  it.each(categories)("%s", (category) => {
    expect(
      sentenceOf(
        finding(category, ["a", "b"]),
        label,
        wallName,
        openingName,
        roomName,
      ),
    ).not.toMatch(/^Resultado sobre/u);
    expect(categoryTitleOf(category, 1, false)).not.toMatch(
      /^Outros resultados/u,
    );
  });
});

describe("medida da casa não revisada (FR-104)", () => {
  const house = referenceHouse.project;
  const NOTE =
    "Usa medida da casa ainda não revisada. Com a medida real, o resultado pode mudar.";
  const unreviewedWall = (id: string): Project => ({
    ...house,
    walls: house.walls.map((wall) =>
      wall.id === id
        ? { ...wall, height: { ...wall.height, status: "unconfirmed" } }
        : wall,
    ),
  });
  const unreviewedOpening = (id: string): Project => ({
    ...house,
    openings: house.openings.map((opening) =>
      opening.id === id
        ? { ...opening, width: { ...opening.width, status: "unconfirmed" } }
        : opening,
    ),
  });
  const openingId = house.openings[0]?.id ?? "";
  const hostId = house.openings[0]?.wallId ?? "";
  const limitsOf = (found: Finding, project: Project) =>
    detailOf(found, { ...context(sofas), project }).limits;
  const citing = (entity: "wall" | "opening", id: string) =>
    finding("K-04", [], {
      elements: [
        { entity: "object", id: "a" },
        { entity, id },
      ],
    });

  it("é dito quando a parede citada não foi revisada", () => {
    expect(
      limitsOf(citing("wall", "middle"), unreviewedWall("middle")),
    ).toContain(NOTE);
    expect(
      limitsOf(citing("wall", "middle"), unreviewedWall("north")),
    ).not.toContain(NOTE);
  });

  it("é dito quando o vão citado, ou a parede dele, não foi revisado", () => {
    const found = citing("opening", openingId);
    expect(limitsOf(found, unreviewedOpening(openingId))).toContain(NOTE);
    expect(limitsOf(found, unreviewedWall(hostId))).toContain(NOTE);
    expect(limitsOf(found, house)).not.toContain(NOTE);
  });

  it("nos limites da casa, vale qualquer parede; na altura, as do ambiente", () => {
    expect(limitsOf(finding("K-09", ["a"]), unreviewedWall("north"))).toContain(
      NOTE,
    );
    const inRoom = finding("K-10", ["a"], {
      place: { point: { x: 0, y: 0 }, roomIds: ["living"] },
    });
    expect(limitsOf(inRoom, unreviewedWall("middle"))).toContain(NOTE);
    expect(limitsOf(inRoom, unreviewedWall("north"))).not.toContain(NOTE);
  });

  it("entre móveis, a casa não entra", () => {
    expect(
      limitsOf(finding("K-01", ["a", "b"]), unreviewedWall("middle")),
    ).not.toContain(NOTE);
  });
});

describe("o K-07, abaixo da distância pedida (FR-066, contracts/ui-spatial.md)", () => {
  const { label } = context([
    objectAt({ id: "a", type: "cabinet", at: [0, 0] }),
  ]);
  const tooClose = (roomIds: readonly string[]): Finding => ({
    ...finding("K-07", ["a"]),
    elements: [
      { entity: "opening", id: "o" },
      { entity: "object", id: "a" },
    ],
    measures: [
      { name: "frontDistance", valueMm: 50 },
      { name: "requested", valueMm: 600 },
    ],
    place: { point: { x: 0, y: 0 }, roomIds },
  });

  it("diz a medida, o lado e o valor que a pessoa pediu", () => {
    expect(
      sentenceOf(tooClose(["bedroom"]), label, wallName, openingName, roomName),
    ).toMatch(
      /^Há 0,05\sm livres em frente à .+, do lado do ambiente Quarto\. Você pediu 0,60\sm\.$/,
    );
  });

  it("e, do lado de fora, sem ambiente", () => {
    expect(
      sentenceOf(tooClose([]), label, wallName, openingName, roomName),
    ).toContain(", do lado de fora dos ambientes.");
  });
});
