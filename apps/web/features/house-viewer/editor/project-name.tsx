"use client";

import { useEditorStore } from "./editor-store-provider";
import type { NameEditor } from "./element-properties";
import { NameField } from "./name-field";
import { keyOf, type NameTarget } from "./pending-value";

const TARGET: NameTarget = { type: "project-name" };

/** O campo, antes dos campos do elemento escolhido na ordem da tela (FR-109). */
export const PROJECT_NAME_RANK = -1;

/** A chave do campo, que continua na tela com qualquer seleção. */
export const PROJECT_NAME_KEY = keyOf(TARGET);

/**
 * O nome do projeto na barra (SPEC-004, FR-015, FR-109). Com as regras do nome de ambiente, e só uma mudança real vira
 * passo do histórico. O rótulo "Casa de exemplo" fica ao lado, sempre.
 */
export function ProjectName({
  announce,
}: {
  announce: (message: string) => void;
}) {
  const name = useEditorStore((state) => state.house.project.name);
  const editor: NameEditor = {
    key: PROJECT_NAME_KEY,
    target: TARGET,
    value: name,
    historyLabel: "nome do projeto",
  };
  return (
    <NameField
      editor={editor}
      label="Nome do projeto"
      where="neste projeto"
      rank={PROJECT_NAME_RANK}
      announce={announce}
      className="w-full min-w-0 sm:w-80"
    />
  );
}
