import type { ObjectsProblem } from "@repo/editor/house";
import type { BudgetPart, BudgetProblem } from "@repo/materials-budget/budget";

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

/** A causa, junto de "Não foi possível salvar", quando a casa passou do tamanho máximo (SPEC-007, A-10). */
export const TOO_LARGE_CAUSE =
  "O projeto está grande demais. Desfaça mudanças ou remova itens para voltar a salvar.";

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

/** Trocar de casa: abrir um arquivo e voltar ao exemplo original (contracts/ui-editor.md § Trocar de casa). */
export const EXPORT_NOTE =
  "O arquivo contém a planta deste projeto e não tem senha.";

export const OPEN_FILE_NOTE =
  "Abre projetos exportados por este editor. Não lê plantas, imagens nem PDF.";

export const REPLACE_TITLE = "Substituir o projeto?";
export const REPLACE_CURRENT = (name: string) => `Projeto atual: ${name}.`;
export const REPLACE_FROM_FILE = (name: string) =>
  `Projeto do arquivo: ${name}`;
export const REPLACE_NOTE =
  "O projeto atual será substituído, e o histórico, limpo.";

/** Com a gravação desligada: o dado guardado com problema também é substituído (EC-73). */
export const REPLACE_DISABLED_NOTE =
  "Os dados guardados com problema serão substituídos.";

export const RESTORE_TITLE = "Voltar ao exemplo original?";
export const RESTORE_NOTE = (name: string) =>
  `Suas mudanças em ${name} serão substituídas, e o histórico, limpo.`;

/** Os objetos vão junto com a casa, e a confirmação diz quantos são (SPEC-005, FR-133). */
export const REPLACE_OBJECTS = (count: number): string =>
  count === 0
    ? "A casa atual não tem objetos."
    : count === 1
      ? "A casa atual tem 1 objeto, que será trocado junto com ela."
      : `A casa atual tem ${String(count)} objetos, que serão trocados junto com ela.`;

export const REPLACE_WRITE_FAILED =
  "Não foi possível salvar o outro projeto. Nada foi trocado.";

export const CONTINUE_TITLE = "Continuar sem salvar?";
export const CONTINUE_NOTE =
  "O histórico será perdido, e o projeto aberto se perde ao fechar a página. O anterior continua salvo até a próxima gravação dar certo.";

/** O nome do arquivo é só texto: vem da pessoa, e nunca prova o conteúdo (EC-84). */
export const REFUSAL_TITLES = {
  "not-a-house": "Este arquivo não é um projeto salvo pelo Reforma3D.",
  "unsupported-version": "Este arquivo é de uma versão que ainda não abrimos.",
  "too-large": "Este arquivo é grande demais.",
  problems: "Este arquivo tem problemas.",
} as const;

/** O tipo vem de fora: só texto, sem controle nem direção invisível, e no máximo 40 caracteres (EC-42, SEC-006). */
const quoted = (value: string): string =>
  Array.from(value.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ""))
    .slice(0, 40)
    .join("");

/**
 * Por que a lista de objetos do arquivo não serve, em uma frase (house-file-v2.md § Leitura). O número é a posição no
 * arquivo, contada a partir de 1. O nome do objeto nunca entra (SEC-006).
 */
export function objectsProblemText(problem: ObjectsProblem): string {
  if (problem.kind === "too-many") return "O arquivo tem objetos demais.";
  const number = problem.index + 1;
  const of = `O objeto ${String(number)} do arquivo`;
  if (problem.kind === "duplicate-id") return `${of} aparece repetido.`;
  if (problem.issue === "structure") return `${of} não tem o formato esperado.`;
  switch (problem.issue.code) {
    case "unknown-type":
      return `${of} tem um tipo que esta versão não conhece: “${quoted(problem.issue.type)}”.`;
    case "unknown-type-version":
      return `${of} é de uma versão de tipo que esta versão não conhece.`;
    case "out-of-range":
      return `${of} tem uma medida fora do que o Reforma3D aceita.`;
    case "top-too-high":
      return `${of} fica alto demais.`;
    case "outside-envelope":
      return `${of} fica fora do limite da casa.`;
    case "invalid-name":
      return `${of} tem um nome que não pode ser usado.`;
    case "invalid-color":
      return `${of} tem uma cor que não é válida.`;
  }
}

/** O nome de um item de cada lista do orçamento, o plural e a terminação do gênero. */
const BUDGET_ITEMS: Record<
  BudgetPart,
  readonly [one: string, many: string, ending: "o" | "a"]
> = {
  materials: ["O material", "materiais demais", "o"],
  walls: ["A aplicação em parede", "aplicações demais", "a"],
  rooms: ["A aplicação em ambiente", "aplicações demais", "a"],
  links: ["A ligação de auxiliar", "ligações demais", "a"],
  objectPrices: ["O preço de objeto", "preços demais", "o"],
};

/**
 * Por que o orçamento do arquivo não serve, em uma frase (house-file-v3.md § Leitura). Diz a parte e o número do item,
 * contado a partir de 1, e nunca o nome nem o preço (SEC-009).
 */
export function budgetProblemText(problem: BudgetProblem): string {
  if (problem.kind === "malformed")
    return "O orçamento do arquivo não tem o formato esperado.";
  const [one, many, ending] = BUDGET_ITEMS[problem.part];
  if (problem.kind === "too-many") return `O arquivo tem ${many}.`;
  const of = `${one} ${String(problem.index + 1)} do arquivo`;
  switch (problem.kind) {
    case "repeated":
      return `${of} aparece repetid${ending}.`;
    case "invalid":
      return `${of} tem um valor que não é aceito.`;
    case "unknown-reference":
      return `${of} cita algo que não está na casa.`;
  }
}

export const NOTHING_CHANGED = "Nada foi alterado.";

/** A troca encontrou o dado guardado com problema (H08, M03): não é outra aba. */
export const DAMAGED_REPLACE =
  "Os dados guardados neste navegador têm problema. Nada foi trocado.";

/** Baixar o dado guardado com problema antes de apagá-lo ou substituí-lo (M04). */
export const DOWNLOAD_KEPT = "Baixar os dados guardados";

export const OTHER_TAB_REPLACE =
  "Este projeto mudou em outra aba. Nada foi trocado.";
export const EXPORT_TOO_LARGE =
  "Este projeto é grande demais para virar um arquivo.";
export const EXPORTED = "Arquivo exportado.";
export const OPENED_FROM_FILE = "Projeto do arquivo aberto.";
export const OPENED_EXAMPLE = "Exemplo original aberto.";
export const OPENED_UNSAVED =
  "Projeto aberto sem salvar. O projeto anterior continua salvo.";
