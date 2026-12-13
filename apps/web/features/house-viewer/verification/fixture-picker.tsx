import { ChevronRight } from "lucide-react";
import { useId } from "react";

import { Label } from "@/components/ui/label";

import type { VerificationProject } from "./default-project";
import { VERIFICATION_GROUPS } from "./verification-projects";

const projects = new Map(
  VERIFICATION_GROUPS.flatMap((group) =>
    group.projects.map((item) => [item.id, item] as const),
  ),
);

/**
 * TEMPORÁRIO: a região "Verificação", fechada ao abrir a página. Recurso de teste, e não função do produto (FR-162,
 * P-07). A lista é a do navegador: com 40 casas, um grupo de rádio ocuparia várias telas.
 */
export function FixturePicker({
  chosenId,
  onChoose,
}: {
  chosenId: string;
  onChoose: (project: VerificationProject) => void;
}) {
  const id = useId();
  const helpId = `${id}-help`;
  return (
    <section
      aria-label="Verificação"
      className="mt-6 rounded-xl border border-border bg-card px-6 py-4 shadow-card"
    >
      <details className="group">
        <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 rounded-md font-semibold hover:underline [&::-webkit-details-marker]:hidden">
          <ChevronRight
            aria-hidden="true"
            className="size-4 shrink-0 transition-transform group-open:rotate-90"
          />
          Verificação
        </summary>
        <p id={helpId} className="mt-2 max-w-prose text-pretty">
          Recurso de teste. Escolha uma casa fictícia para abrir no lugar da
          atual.
        </p>
        <Label htmlFor={id} className="mt-4">
          Casa de teste
        </Label>
        <select
          id={id}
          aria-describedby={helpId}
          value={chosenId}
          onChange={(event) => {
            const project = projects.get(event.target.value);
            if (project) onChoose(project);
          }}
          className="mt-2 mb-2 min-h-10 w-full max-w-md rounded-md border border-input bg-card px-3 transition-colors hover:border-primary-text hover:bg-accent"
        >
          {VERIFICATION_GROUPS.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.projects.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </details>
    </section>
  );
}
