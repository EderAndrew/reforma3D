import { describe, expect, it } from "vitest";

import { houseFileName } from "./house-file-name";

describe("houseFileName", () => {
  it("usa a data e a hora locais, em 24 horas, com zeros à esquerda", () => {
    expect(houseFileName(new Date(2026, 0, 5, 7, 9))).toBe(
      "casa-reforma3d-2026-01-05-0709.json",
    );
    expect(houseFileName(new Date(2026, 11, 14, 23, 59, 59))).toBe(
      "casa-reforma3d-2026-12-14-2359.json",
    );
    expect(houseFileName(new Date(2026, 5, 1, 0, 0))).toBe(
      "casa-reforma3d-2026-06-01-0000.json",
    );
  });
});
