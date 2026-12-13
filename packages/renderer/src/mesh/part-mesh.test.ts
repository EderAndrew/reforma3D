import { describe, expect, it } from "vitest";
import {
  buildPartMesh,
  countTriangles,
  type PartSource,
  type Triangle,
} from "./part-mesh.ts";

/**
 * Montador de `PartMesh` (data-model.md `PartMesh.positions`, `PartMesh.normals` e `PartMesh.parts`). Partes
 * contíguas e sem sobra, números finitos, normais unitárias, e o limite conferido antes de alocar (SEC-002,
 * SEC-004).
 */

/** Anti-horário visto de cima: na tela, X à direita e −Z para cima. */
const floorTriangle: Triangle = [
  [0, 0, 0],
  [1, 0, 0],
  [0, 0, -1],
];

const wallTriangles: readonly Triangle[] = [
  [
    [0, 0, 0],
    [1, 0, 0],
    [1, 1, 0],
  ],
  [
    [0, 0, 0],
    [1, 1, 0],
    [0, 1, 0],
  ],
];

const floor: PartSource = {
  role: "floor",
  origin: { roomId: "room" },
  triangles: [floorTriangle],
};

const top: PartSource = {
  role: "top",
  origin: { wallId: "south" },
  triangles: wallTriangles,
};

const build = (parts: readonly PartSource[], maxTriangles = 100) => {
  const result = buildPartMesh(parts, maxTriangles);
  if (!result.ok) throw new Error(result.reason);
  return result.mesh;
};

describe("buildPartMesh", () => {
  it("põe as partes em sequência, sem sobra, com papel e origem", () => {
    const mesh = build([floor, top]);

    expect(mesh.parts).toEqual([
      { start: 0, count: 3, role: "floor", origin: { roomId: "room" } },
      { start: 3, count: 6, role: "top", origin: { wallId: "south" } },
    ]);
    expect(mesh.positions).toHaveLength(9 * 3);
    expect(mesh.normals).toHaveLength(9 * 3);
  });

  it("copia os vértices na ordem, em precisão simples", () => {
    const mesh = build([floor]);

    expect([...mesh.positions]).toEqual([0, 0, 0, 1, 0, 0, 0, 0, -1]);
    expect(mesh.positions).toBeInstanceOf(Float32Array);
    expect(mesh.normals).toBeInstanceOf(Float32Array);
  });

  it("a normal segue a ordem anti-horária e é unitária", () => {
    const mesh = build([floor, top]);
    const normals = [...mesh.normals];

    // Piso visto de cima: para +Y. Parede no plano XY, anti-horária vista de +Z: para +Z.
    expect(normals.slice(0, 3).map((value) => value + 0)).toEqual([0, 1, 0]);
    expect(normals.slice(9, 12).map((value) => value + 0)).toEqual([0, 0, 1]);
    for (let index = 0; index < normals.length; index += 3) {
      const length = Math.hypot(
        normals[index] ?? 0,
        normals[index + 1] ?? 0,
        normals[index + 2] ?? 0,
      );
      expect(length).toBeCloseTo(1, 6);
    }
  });

  it("normal de triângulo inclinado", () => {
    const mesh = build([
      {
        role: "top",
        origin: { wallId: "ramp" },
        triangles: [
          [
            [0, 0, 0],
            [1, 0, 0],
            [0, 1, -1],
          ],
        ],
      },
    ]);
    const [x = 0, y = 0, z = 0] = [...mesh.normals];

    expect([x + 0, y, z]).toEqual([
      0,
      Math.fround(Math.SQRT1_2),
      Math.fround(Math.SQRT1_2),
    ]);
  });

  it("omite parte sem triângulos, como uma face toda ocupada por vãos", () => {
    const mesh = build([
      {
        role: "face",
        origin: {
          wallId: "south",
          side: "left",
          space: { kind: "room", roomId: "room" },
          start: { x: 0, y: 0 },
          end: { x: 1000, y: 0 },
        },
        triangles: [],
      },
      floor,
    ]);

    expect(mesh.parts).toEqual([
      { start: 0, count: 3, role: "floor", origin: { roomId: "room" } },
    ]);
  });

  it("sem partes, devolve listas vazias", () => {
    const mesh = build([]);

    expect(mesh.parts).toEqual([]);
    expect(mesh.positions).toHaveLength(0);
  });

  it("não altera a entrada", () => {
    const parts = Object.freeze([Object.freeze({ ...floor })]);

    expect(() => buildPartMesh(parts, 10)).not.toThrow();
  });
});

describe("limite antes de alocar (SEC-002)", () => {
  it("conta os triângulos de todas as partes", () => {
    expect(countTriangles([floor, top])).toBe(3);
  });

  it("aceita exatamente o limite", () => {
    expect(buildPartMesh([floor, top], 3).ok).toBe(true);
  });

  it("recusa acima do limite, sem montar nada", () => {
    expect(buildPartMesh([floor, top], 2)).toEqual({
      ok: false,
      reason: "too-complex",
    });
  });

  it("recusa antes de ler qualquer vértice", () => {
    const untouchable = new Proxy([floorTriangle, floorTriangle], {
      get(target, key, receiver) {
        if (key === "length") return 2;
        if (typeof key === "string" && /^\d+$/.test(key))
          throw new Error("vértice lido antes da contagem");
        return Reflect.get(target, key, receiver) as unknown;
      },
    });

    expect(
      buildPartMesh(
        [{ role: "floor", origin: { roomId: "big" }, triangles: untouchable }],
        1,
      ),
    ).toEqual({ ok: false, reason: "too-complex" });
  });
});

describe("números (SEC-004)", () => {
  it.each([
    ["NaN", Number.NaN],
    ["infinito", Number.POSITIVE_INFINITY],
    ["menos infinito", Number.NEGATIVE_INFINITY],
  ])("vértice %s faz a geração falhar, contida", (_, bad) => {
    const result = buildPartMesh(
      [
        {
          role: "floor",
          origin: { roomId: "room" },
          triangles: [
            [
              [0, 0, 0],
              [bad, 0, -1],
              [1, 0, 0],
            ],
          ],
        },
      ],
      10,
    );

    expect(result).toEqual({ ok: false, reason: "generation-failed" });
  });

  it("valor que estoura a precisão simples faz a geração falhar", () => {
    const result = buildPartMesh(
      [
        {
          role: "floor",
          origin: { roomId: "room" },
          triangles: [
            [
              [0, 0, 0],
              [1e39, 0, -1],
              [1, 0, 0],
            ],
          ],
        },
      ],
      10,
    );

    expect(result).toEqual({ ok: false, reason: "generation-failed" });
  });

  it("triângulo degenerado, sem normal, faz a geração falhar", () => {
    const result = buildPartMesh(
      [
        {
          role: "floor",
          origin: { roomId: "room" },
          triangles: [
            [
              [0, 0, 0],
              [1, 0, 0],
              [2, 0, 0],
            ],
          ],
        },
      ],
      10,
    );

    expect(result).toEqual({ ok: false, reason: "generation-failed" });
  });
});
