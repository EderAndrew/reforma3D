import type { SaveQueue } from "./save-queue";

/**
 * O que a página sabe da gravação enquanto o editor está aberto (SPEC-004, data-model.md § Abertura da página).
 * Fica fora da store: não é projeto, histórico nem seleção (FR-120).
 */
export interface SavingSession {
  /** `null` quando o navegador não deixou usar o armazenamento: nada será guardado. */
  readonly queue: SaveQueue | null;
  /** O exemplo original, para "Apagar dados salvos" e "Voltar ao exemplo original". */
  readonly example: unknown;
  /** O texto guardado que não pôde ser aberto, mantido para "Baixar os dados guardados". */
  readonly keptText: string | null;
}
