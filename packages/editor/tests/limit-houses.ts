import { atLimit } from "@repo/furniture/fixtures";
import type { Project, WallSide } from "@repo/geometry/project";
import type { Budget, Material } from "@repo/materials-budget/budget";

/**
 * As quatro casas no limite da SPEC-007 (V-04, contracts/limits.md), no formato real da versão 3: 200 paredes, 200
 * portas, 50 ambientes, 300 cotas, 200 móveis, 450 cores e, no orçamento, 100 materiais, 900 aplicações, 200 ligações e
 * 200 preços. São 50 salas separadas, para cada parede ter os dois lados voltados para um lugar (400 trechos). Planta
 * sintética, não é uma casa.
 */

/** O caractere que enche as identidades das paredes e dos ambientes até 64; `null` deixa curtas, como as do app. */
export const ID_FILLERS = {
  curtas: null,
  letras: "a",
  aspas: '"',
  controle: "\u0001",
} as const;

const range = (length: number) => Array.from({ length }, (_, index) => index);
const confirmed = <Value>(value: Value) =>
  ({ value, source: "user", status: "confirmed" }) as const;

export function limitHouse(filler: string | null, nameFiller = "n") {
  const id = (short: string) =>
    filler === null ? short : short.padStart(64, filler);
  const name = (index: number) => String(index).padStart(100, nameFiller);

  const rooms = range(50).map((index) => {
    // Coordenadas e cotas com muitas casas, como as que saem de um deslocamento.
    const x = (index % 10) * 6000 - 30_000 + 0.123456789;
    const y = Math.floor(index / 10) * 5000 - 12_000 + 0.987654321;
    const corners = [
      { x, y },
      { x: x + 4000, y },
      { x: x + 4000, y: y + 3000 },
      { x, y: y + 3000 },
    ];
    return {
      id: id(`r${String(index)}`),
      name: name(index),
      walls: corners.map((start, side) => ({
        id: id(`w${String(index * 4 + side)}`),
        start,
        end: corners[(side + 1) % 4] ?? start,
      })),
    };
  });
  const walls = rooms.flatMap((room) => room.walls);

  const project: Project = {
    schemaVersion: 1,
    kind: "project",
    id: "no-limite",
    name: name(0),
    unit: "mm",
    walls: walls.map(({ id: wallId, start, end }) => ({
      id: wallId,
      start: confirmed(start),
      end: confirmed(end),
      thickness: confirmed(150),
      height: confirmed(2700),
      baseElevation: confirmed(0),
    })),
    rooms: rooms.map((room) => ({
      id: room.id,
      name: room.name,
      walls: room.walls.map((wall) => ({ wallId: wall.id, side: "left" })),
    })),
    openings: walls.map(({ id: wallId }, index) => ({
      id: `o${String(index)}`,
      type: "door",
      wallId,
      offset: confirmed(500.123456789),
      width: confirmed(800),
      height: confirmed(2100),
      elevation: confirmed(0),
    })),
    virtualBoundaries: [],
    dimensions: range(300).map((index) => {
      const room = rooms[index % 50];
      const axis = Math.floor(index / 50) % 2;
      return {
        id: `d${String(index)}`,
        from: { wallId: room?.walls[axis]?.id ?? "", side: "left" },
        to: { wallId: room?.walls[axis + 2]?.id ?? "", side: "left" },
        value: (axis === 0 ? 2850 : 3850) + 0.000000001,
        source: "user",
        status: "confirmed",
      };
    }),
  };

  const stretches = rooms.flatMap((room) =>
    room.walls.flatMap(({ id: wallId }) => [
      { wallId, side: "left" as WallSide, roomId: room.id },
      { wallId, side: "right" as WallSide, roomId: null },
    ]),
  );
  const appearance = {
    walls: stretches.map((stretch) => ({ ...stretch, color: "#a0c4ff" })),
    floors: rooms.map((room) => ({ roomId: room.id, color: "#a0c4ff" })),
  };

  const objects = atLimit.objects.map(({ object }, index) => ({
    ...object,
    name: name(index),
  }));

  return {
    project,
    appearance,
    objects,
    budget: fullBudget(
      stretches,
      rooms.map((room) => room.id),
      objects.map((object) => object.id),
      name,
    ),
  };
}

/**
 * Tinta e revestimento em cada trecho, piso e rodapé em cada ambiente, preço em cada objeto, 100 materiais e 200
 * ligações (4 auxiliares em 50 pisos e revestimentos).
 */
export function fullBudget(
  stretches: readonly {
    wallId: string;
    side: WallSide;
    roomId: string | null;
  }[],
  roomIds: readonly string[],
  objectIds: readonly string[],
  name: (index: number) => string = (index) => String(index).padStart(100, "n"),
): Budget {
  const counts = {
    paint: 23,
    covering: 25,
    floor: 25,
    baseboard: 23,
    auxiliary: 4,
  } as const;
  const types = Object.entries(counts).flatMap(([type, count]) =>
    Array<keyof typeof counts>(count).fill(type as keyof typeof counts),
  );
  const materials = types.map((type, index): Material => {
    const common = {
      id: `material-${String(index + 1)}`,
      name: name(index),
      note: "o".repeat(200),
      marginPerMille: 100,
      priceCents: 99_999_999,
    };
    switch (type) {
      case "paint":
        return {
          ...common,
          type,
          yieldMm2: 10_000_000,
          yieldPer: "liter",
          yieldBasis: "coat",
          coats: 2,
          contentMl: 3600,
        };
      case "floor":
      case "covering":
        return { ...common, type, coverageMm2: 2_000_000 };
      case "baseboard":
        return { ...common, type, pieceMm: 2400 };
      case "auxiliary":
        return { ...common, type, gramsPerM2: 5000, contentG: 20_000 };
    }
  });
  const of = (type: Material["type"]) =>
    materials.filter((material) => material.type === type);
  const pick = (type: Material["type"], index: number) => {
    const list = of(type);
    return list[index % list.length]?.id ?? "";
  };

  return {
    materials,
    walls: stretches.flatMap((stretch, index) => [
      { ...stretch, materialId: pick("paint", index) },
      { ...stretch, materialId: pick("covering", index) },
    ]),
    rooms: roomIds.flatMap((roomId, index) => [
      { roomId, materialId: pick("floor", index) },
      { roomId, materialId: pick("baseboard", index) },
    ]),
    links: of("auxiliary").flatMap(({ id: auxiliaryId }) =>
      [...of("covering"), ...of("floor")].map(({ id: materialId }) => ({
        auxiliaryId,
        materialId,
      })),
    ),
    objectPrices: objectIds.map((objectId) => ({
      objectId,
      priceCents: 99_999_999,
    })),
  };
}
