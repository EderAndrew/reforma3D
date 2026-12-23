import { useId } from "react";

import { PANEL } from "../../house-viewer";

import { NOT_CHECKED, NOT_CHECKED_TITLE } from "./spatial-texts";

/**
 * "O que não é conferido", logo depois da lista de resultados (SPEC-006, US-007, FR-090, FR-161). Aparece com e sem
 * conflitos, e também quando não há lista: a falta de avisos não pode ser lida como garantia.
 */
export function NotChecked() {
  const id = useId();
  return (
    <section aria-labelledby={id} className={PANEL}>
      <h2 id={id} className="text-base font-semibold">
        {NOT_CHECKED_TITLE}
      </h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        {NOT_CHECKED.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
