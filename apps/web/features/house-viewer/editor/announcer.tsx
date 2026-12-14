/**
 * Anuncia uma vez, para leitores de tela, o que a seleção passou a ser. Não move o foco (SPEC-004, FR-023, EC-07). Um
 * texto igual ao anterior não é anunciado de novo.
 */
export function Announcer({ message }: { message: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
    >
      {message}
    </div>
  );
}
