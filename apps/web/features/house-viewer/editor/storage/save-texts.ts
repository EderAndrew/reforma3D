import type { SaveStatus } from "./save-queue";

/** Os textos da gravação (SPEC-004, contracts/ui-editor.md § Gravação e § Trocar de casa). Sem código de erro nem nome interno. */

export const SAVE_TEXTS: Record<SaveStatus, string> = {
  unchanged: "Nenhuma mudança para salvar",
  unsaved: "Mudanças ainda não salvas",
  saving: "Salvando…",
  saved: "Salvo neste navegador",
  failed: "Não foi possível salvar",
  "other-tab": "Este projeto mudou em outra aba",
  disabled: "Mudanças não serão salvas: os dados guardados têm problema",
};

/** Só falha, conflito e gravação desligada são anunciados: os outros mudam a cada alteração e só atrapalhariam. */
export const ANNOUNCED: ReadonlySet<SaveStatus> = new Set([
  "failed",
  "other-tab",
  "disabled",
]);

/** O navegador não deixou usar o armazenamento: aviso fixo, no lugar da situação (data-model.md § Abertura da página). */
export const UNAVAILABLE_TEXT =
  "Este navegador não deixou guardar o projeto. Nada será salvo, e as mudanças se perdem ao fechar a página";

export const FILE_MENU_NOTE =
  "Este projeto fica salvo só neste navegador. Se os dados dele forem limpos, ele se perde. Exporte para um arquivo para guardar uma cópia.";

export const DAMAGED_TITLE =
  "Não conseguimos abrir o projeto salvo neste navegador. Nada foi apagado.";

export const ERASE_QUESTION =
  "Apagar o projeto salvo neste navegador? Isso não pode ser desfeito.";

export const ERASE_FAILED =
  "Não foi possível apagar os dados salvos. Nada foi alterado.";

export const OTHER_TAB_FAILED =
  "Não foi possível abrir o projeto da outra aba. Nada foi trocado.";
