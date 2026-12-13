"use client";

import { ChevronRight } from "lucide-react";
import { useId, useState } from "react";

import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import { HouseViewer } from "../house-viewer";

import { VERIFICATION_PROJECTS } from "./verification-projects";

/** TEMPORÁRIO: a visualização com a escolha de casas de teste, que não é função do produto (FR-162, P-07). */
export function VerificationViewer() {
  const [chosen, setChosen] = useState(VERIFICATION_PROJECTS[0]);
  const id = useId();
  return (
    <>
      <HouseViewer project={chosen.project} />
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
          <p id={id} className="mt-2 max-w-prose text-pretty">
            Recurso de teste. Escolha uma casa fictícia para abrir no lugar da
            atual.
          </p>
          <RadioGroup
            aria-labelledby={id}
            value={chosen.id}
            onValueChange={(value) => {
              const project = VERIFICATION_PROJECTS.find(
                (item) => item.id === value,
              );
              if (project) setChosen(project);
            }}
            className="mt-3 gap-1"
          >
            {VERIFICATION_PROJECTS.map((item, index) => {
              const itemId = `${id}-${String(index)}`;
              return (
                <div key={item.id} className="flex items-center gap-3">
                  <RadioGroupItem id={itemId} value={item.id} />
                  <Label htmlFor={itemId} className="min-h-8 font-normal">
                    {item.label}
                  </Label>
                </div>
              );
            })}
          </RadioGroup>
        </details>
      </section>
    </>
  );
}
