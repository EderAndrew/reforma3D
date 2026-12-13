"use client";

import { useState } from "react";

import { HouseViewer } from "../house-viewer";

import { defaultProject } from "./default-project";
import { FixturePicker } from "./fixture-picker";

/** TEMPORÁRIO: entrega à visualização a casa fixa, ou outra casa de teste, por propriedade (FR-162, FR-165). */
export function VerificationViewer() {
  const [chosen, setChosen] = useState(defaultProject);
  return (
    <>
      <HouseViewer project={chosen.project} />
      <FixturePicker chosenId={chosen.id} onChoose={setChosen} />
    </>
  );
}
