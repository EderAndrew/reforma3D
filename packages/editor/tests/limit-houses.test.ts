import { describe, expect, it } from "vitest";
import { openHouse } from "../src/house.ts";
import { readHouse, writeHouse } from "../src/house-file.ts";
import { MAX_HOUSE_CHARACTERS, MAX_HOUSE_FILE_BYTES } from "../src/limits.ts";
import { ID_FILLERS, limitHouse } from "./limit-houses.ts";

/** V-04: as casas no limite vão e voltam pela versão 3 e cabem (contracts/limits.md § Testes). */

const opened = (filler: string | null, nameFiller?: string) => {
  const { project, appearance, objects, budget } = limitHouse(
    filler,
    nameFiller,
  );
  const result = openHouse(project, appearance, objects, budget);
  if (!result.ok) throw new Error(JSON.stringify(result).slice(0, 500));
  return result.house;
};

const textOf = (house: ReturnType<typeof opened>) => {
  const written = writeHouse(house);
  if (!written.ok) throw new Error(written.reason);
  return written.text;
};

describe("casas no limite, na versão 3", () => {
  it.each(Object.entries(ID_FILLERS))(
    "identidades %s: cabe, e ida e volta dá o mesmo texto",
    (_, filler) => {
      const house = opened(filler);
      expect([
        house.budget.materials.length,
        house.budget.walls.length + house.budget.rooms.length,
        house.budget.links.length,
        house.budget.objectPrices.length,
      ]).toEqual([100, 900, 200, 200]);

      const text = textOf(house);
      expect(text.length).toBeLessThanOrEqual(MAX_HOUSE_CHARACTERS);
      const reread = readHouse(text);
      if (!reread.ok) throw new Error(reread.reason);
      expect(textOf(reread.house)).toBe(text);
    },
  );

  it("com ideogramas nos nomes, o arquivo cabe no limite de bytes", () => {
    const text = textOf(opened(null, "家"));
    expect(new TextEncoder().encode(text).length).toBeLessThanOrEqual(
      MAX_HOUSE_FILE_BYTES,
    );
  });
});
