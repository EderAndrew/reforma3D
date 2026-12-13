import { dimensionedRoom } from "@repo/geometry/fixtures/dimensions";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import { unconfirmedRoom } from "@repo/renderer/fixtures";

/**
 * TEMPORÁRIO: casas de teste da região "Verificação" (FR-162, P-07). Nada fora desta pasta depende delas (FR-165).
 * Todas são fictícias.
 */
export interface VerificationProject {
  readonly id: string;
  readonly label: string;
  readonly project: unknown;
}

/** A Fixture P com as cotas da I e mais uma, certa, que contradiz a de 5,05 m: os dois avisos de uma vez. */
const bothProblems = {
  ...unconfirmedRoom.project,
  id: "verification-both-problems",
  name: "Medidas que não combinam e não confirmadas",
  dimensions: [
    ...dimensionedRoom.project.dimensions,
    ...dimensionedRoom.project.dimensions
      .filter(({ id }) => id === "length")
      .map((dimension) => ({ ...dimension, id: "length-again", value: 5000 })),
  ],
};

/** A primeira é a que a página abre. */
export const VERIFICATION_PROJECTS: readonly [
  VerificationProject,
  ...VerificationProject[],
] = [
  { id: "F", label: "Casa de referência", project: referenceHouse.project },
  {
    id: "I",
    label: "Medida diferente do desenho",
    project: dimensionedRoom.project,
  },
  {
    id: "P",
    label: "Medida não confirmada",
    project: unconfirmedRoom.project,
  },
  { id: "I+P", label: "Os dois problemas", project: bothProblems },
];
