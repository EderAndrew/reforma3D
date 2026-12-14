import { analyzeProject } from "@repo/geometry/analysis";
import { partitionedRoom } from "@repo/geometry/fixtures/integrated";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { reverseWall } from "@repo/geometry/reverse-wall";
import { describe, expect, it } from "vitest";
import {
  type Appearance,
  checkAppearance,
  EMPTY_APPEARANCE,
  parseColor,
  reverseWallIn,
} from "./appearance.ts";
import { MAX_COLORS } from "./limits.ts";

/** Regras de specs/004-interactive-residential-editor/contracts/house-file.md § Regras. */

const { project } = referenceHouse;
const analysis = analyzeProject(project);
const check = (input: unknown) => checkAppearance(input, project, analysis);

const wall = (
  wallId: string,
  side: string,
  roomId: string | null,
  color = "#c3d9e8",
) => ({ wallId, side, roomId, color });
const walls = (...items: unknown[]) => ({ walls: items, floors: [] });
const floors = (...items: unknown[]) => ({ walls: [], floors: items });

describe("parseColor", () => {
  it.each([
    ["#c3d9e8", "#c3d9e8"],
    ["#C3D9E8", "#c3d9e8"],
    ["  #ffffff ", "#ffffff"],
  ])("aceita %j", (text, color) => {
    expect(parseColor(text)).toBe(color);
  });

  it.each([
    "",
    "c3d9e8",
    "#fff",
    "#c3d9e80",
    "#c3d9eg",
    "red",
    "rgb(0,0,0)",
    "#ffffff;background:url(x)",
    "#ffffff\n#000000",
    "var(--x)",
  ])("recusa %j (SEC-005)", (text) => {
    expect(parseColor(text)).toBeNull();
  });
});

describe("checkAppearance", () => {
  it("aceita lados diferentes da mesma parede, o lado de fora e pisos", () => {
    const appearance = {
      walls: [
        wall("middle", "right", "bedroom"),
        wall("middle", "left", "living", "#f2cdb4"),
        wall("south", "right", null),
      ],
      floors: [{ roomId: "bedroom", color: "#dcbf9c" }],
    };
    expect(check(appearance)).toMatchObject({ ok: true });
    expect(check(EMPTY_APPEARANCE)).toEqual({
      ok: true,
      appearance: EMPTY_APPEARANCE,
    });
  });

  it("devolve sempre a mesma ordem, qualquer que seja a da entrada", () => {
    const items = [
      wall("south", "right", null),
      wall("middle", "right", "laundry"),
      wall("middle", "right", "bedroom"),
      wall("middle", "left", "living"),
    ];
    const roomsOf = (ids: string[]) =>
      ids.map((roomId) => ({ roomId, color: "#ffffff" }));
    const one = check({
      walls: items,
      floors: roomsOf(["living", "bathroom"]),
    });
    const other = check({
      walls: items.toReversed(),
      floors: roomsOf(["bathroom", "living"]),
    });
    expect(one).toMatchObject({ ok: true });
    expect(other).toEqual(one);
    expect(JSON.stringify(other)).toBe(JSON.stringify(one));
  });

  it("os dois lados de uma divisória são do mesmo ambiente, e distintos", () => {
    const { project: room } = partitionedRoom;
    expect(
      checkAppearance(
        walls(
          wall("partition", "left", "room"),
          wall("partition", "right", "room", "#000000"),
        ),
        room,
        analyzeProject(room),
      ).ok,
    ).toBe(true);
  });

  it.each([
    ["parede inexistente", walls(wall("nowhere", "left", "living"))],
    ["ambiente inexistente", walls(wall("middle", "left", "attic"))],
    // O quarto cita o lado direito de `middle`.
    ["lado que o ambiente não cita", walls(wall("middle", "left", "bedroom"))],
    ["lado de fora de uma parede interna", walls(wall("middle", "left", null))],
    ["lado de dentro como se fosse fora", walls(wall("south", "left", null))],
    ["piso de ambiente inexistente", floors({ roomId: "x", color: "#ffffff" })],
  ])("referência: %s (EC-50)", (_, input) => {
    expect(check(input)).toEqual({ ok: false, problem: "unknown-reference" });
  });

  it.each([
    [
      "o mesmo trecho",
      walls(
        wall("middle", "right", "bedroom"),
        wall("middle", "right", "bedroom", "#000000"),
      ),
    ],
    [
      "o mesmo piso",
      floors(
        { roomId: "living", color: "#ffffff" },
        { roomId: "living", color: "#ffffff" },
      ),
    ],
  ])("repetido: %s", (_, input) => {
    expect(check(input)).toEqual({ ok: false, problem: "repeated" });
  });

  it.each([
    ["nada", undefined],
    ["nulo", null],
    ["lista", []],
    ["sem pisos", { walls: [] }],
    ["campo a mais", { walls: [], floors: [], roofs: [] }],
    ["campo a mais no item", walls({ ...wall("south", "right", null), x: 1 })],
    ["cor em maiúsculas", walls(wall("south", "right", null, "#FFFFFF"))],
    ["cor que não é cor", walls(wall("south", "right", null, "red"))],
    ["lado desconhecido", walls(wall("south", "top", null))],
    [
      "sem dizer para onde dá",
      walls({ wallId: "south", side: "right", color: "#ffffff" }),
    ],
    ["identificador vazio", walls(wall("", "right", null))],
    ["item que não é objeto", walls("south")],
  ])("malformado: %s", (_, input) => {
    expect(check(input)).toEqual({ ok: false, problem: "malformed" });
  });

  it("recusa itens demais antes de olhar cada um", () => {
    const many = (count: number) =>
      Array.from({ length: count }, () => "não é um item");
    expect(check(walls(...many(MAX_COLORS + 1)))).toEqual({
      ok: false,
      problem: "too-many",
    });
    expect(check(walls(...many(MAX_COLORS)))).toEqual({
      ok: false,
      problem: "malformed",
    });
    const half = many(MAX_COLORS / 2 + 1);
    expect(check({ walls: half, floors: half })).toEqual({
      ok: false,
      problem: "too-many",
    });
  });

  it("não altera a entrada", () => {
    const input: Appearance = {
      walls: [
        {
          wallId: "south",
          side: "right",
          roomId: null,
          color: "#ffffff",
        },
      ],
      floors: [],
    };
    const snapshot = JSON.stringify(input);
    check(input);
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});

describe("reverseWallIn (FR-097, EC-60)", () => {
  const painted: Appearance = {
    walls: [
      wall("middle", "left", "living", "#f2cdb4"),
      wall("middle", "right", "bedroom"),
      wall("south", "right", null, "#202020"),
    ],
    floors: [{ roomId: "bedroom", color: "#dcbf9c" }],
  } as Appearance;

  it("troca os lados só da parede invertida, e cada cor continua voltada para o mesmo ambiente", () => {
    const reversed = reverseWallIn(painted, "middle");
    expect(reversed.walls).toEqual([
      wall("middle", "left", "bedroom"),
      wall("middle", "right", "living", "#f2cdb4"),
      wall("south", "right", null, "#202020"),
    ]);
    expect(reversed.floors).toBe(painted.floors);
  });

  it("acompanha `reverseWall`: a aparência continua válida e apontando para os mesmos ambientes", () => {
    const flipped = reverseWall(project, "middle");
    if (!flipped.ok) throw new Error("reverseWall falhou");
    const result = checkAppearance(
      reverseWallIn(painted, "middle"),
      flipped.value,
      analyzeProject(flipped.value),
    );
    expect(result.ok).toBe(true);
  });

  it("inverter duas vezes devolve a aparência, e o lado de fora acompanha", () => {
    expect(reverseWallIn(reverseWallIn(painted, "middle"), "middle")).toEqual(
      painted,
    );
    expect(reverseWallIn(painted, "south").walls).toContainEqual(
      wall("south", "left", null, "#202020"),
    );
  });

  it("parede sem cor não muda nada, e a entrada não é alterada", () => {
    const snapshot = JSON.stringify(painted);
    expect(reverseWallIn(painted, "east").walls).toEqual(painted.walls);
    reverseWallIn(painted, "middle");
    expect(JSON.stringify(painted)).toBe(snapshot);
  });
});
