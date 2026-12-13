import type { Project } from "../project/types.ts";
import { buildDimension } from "./build.ts";
import { rectangularRoom } from "./rooms.ts";

/**
 * Fixture I: a Fixture A, de 4,00 × 5,00 m, com duas cotas confirmadas, uma certa e uma que diverge da
 * geometria. Os valores esperados vêm do FR-130 da spec, feitos à mão: não os copie do código.
 */

export interface ExpectedDimension {
  readonly declaredMm: number;
  readonly calculatedMm: number;
  /** Declarada − calculada. */
  readonly divergenceMm: number;
  readonly classification: "within-tolerance" | "divergent";
}

export interface DimensionsFixture {
  readonly project: Project;
  /** Por cota. */
  readonly expected: Readonly<Record<string, ExpectedDimension>>;
  /** Não muda com as cotas. */
  readonly areaMm2: number;
}

export const dimensionedRoom: DimensionsFixture = {
  project: {
    ...rectangularRoom.project,
    id: "fixture-i",
    name: "Ambiente com cotas",
    dimensions: [
      buildDimension("width", "left:west", "left:east", 4000),
      buildDimension("length", "left:south", "left:north", 5050),
    ],
  },
  expected: {
    width: {
      declaredMm: 4000,
      calculatedMm: 4000,
      divergenceMm: 0,
      classification: "within-tolerance",
    },
    length: {
      declaredMm: 5050,
      calculatedMm: 5000,
      divergenceMm: 50,
      classification: "divergent",
    },
  },
  areaMm2: 20_000_000,
};
