import { referenceHouse } from "@repo/geometry/fixtures/reference-house";

/** TEMPORÁRIO: uma casa de teste, sempre fictícia. `project` é um dado qualquer, como chegaria de fora. */
export interface VerificationProject {
  readonly id: string;
  readonly label: string;
  readonly project: unknown;
}

/** TEMPORÁRIO: a casa que a página abre enquanto não há projetos de verdade (FR-160, FR-165). */
export const defaultProject: VerificationProject = {
  id: "F",
  label: `F: ${referenceHouse.project.name}`,
  project: referenceHouse.project,
};
