import type { Issue } from "@repo/geometry/issues";
import type { OpenedProject } from "@repo/renderer/open-project";
import {
  Blocks,
  CircleDashed,
  FilePen,
  Maximize,
  Ruler,
  TriangleAlert,
} from "lucide-react";

import { NOTICE_TEXTS } from "./review-texts";

/**
 * O que aparece no lugar da casa quando ela não pode ser mostrada (US-009, contracts/ui-visualization.md § Textos por
 * situação). Não depende do código 3D, e por isso nada dele é baixado para dizer que não há casa.
 */

const STATUS = {
  empty: { Icon: CircleDashed, ...NOTICE_TEXTS.empty },
  incomplete: {
    Icon: Ruler,
    title: "Faltam medidas",
    text: "Não é possível mostrar a casa sem todas as medidas das paredes e aberturas.",
  },
  unsupported: {
    Icon: Blocks,
    title: "Ainda não conseguimos mostrar esta casa",
    text: "O projeto usa um recurso que a visualização ainda não aceita.",
  },
  draft: {
    Icon: FilePen,
    title: "Este projeto é um rascunho",
    text: "Ele precisa ser concluído e validado antes de aparecer em 3D.",
  },
  invalid: {
    Icon: TriangleAlert,
    title: "Este projeto tem problemas",
    text: "Não é possível mostrar a casa até que eles sejam corrigidos.",
  },
  "too-complex": {
    Icon: Maximize,
    title: "Casa grande demais para a visualização",
    text: "Este projeto passa do tamanho que a visualização aceita.",
  },
} as const;

const MAX_MESSAGES = 10;

/** Um projeto `ready` só chega aqui quando está vazio (EC-01). */
export function ProjectStatus({ opened }: { opened: OpenedProject }) {
  return (
    <StatusMessage kind={opened.kind === "ready" ? "empty" : opened.kind}>
      {"issues" in opened && (
        <Problems
          issues={opened.issues}
          truncated={opened.kind === "invalid" && opened.truncated}
        />
      )}
    </StatusMessage>
  );
}

/** Sobre `bg-secondary`, `text-muted-foreground` fica em 4,3:1 e reprova no AA: só o ícone e o marcador o usam. */
export function StatusMessage({
  kind,
  children,
}: {
  kind: keyof typeof STATUS;
  children?: React.ReactNode;
}) {
  const { Icon, title, text } = STATUS[kind];
  return (
    <div className="flex min-h-[26rem] flex-1 flex-col items-center justify-center bg-secondary px-6 py-10 text-center">
      <Icon aria-hidden="true" className="mb-3 size-10 text-muted-foreground" />
      <h3 className="font-semibold text-balance">{title}</h3>
      <p className="mt-2 max-w-prose text-pretty">{text}</p>
      {children}
    </div>
  );
}

/**
 * Só as mensagens do Geometry Core, que são textos fixos: código, campo e identificador são detalhes internos (SEC-008).
 * A mesma mensagem em doze paredes ocupa uma linha, com a quantidade. `truncated` diz que nem todos os problemas vieram.
 */
export function Problems({
  issues,
  truncated,
  className = "mt-6 max-w-prose text-left",
}: {
  issues: readonly Issue[];
  truncated: boolean;
  className?: string;
}) {
  const counts = new Map<string, number>();
  for (const { message } of issues)
    counts.set(message, (counts.get(message) ?? 0) + 1);
  const shown = [...counts].slice(0, MAX_MESSAGES);
  const hidden =
    issues.length - shown.reduce((total, [, count]) => total + count, 0);
  const remaining = remainingText(hidden, truncated);

  return (
    <div className={className}>
      <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-muted-foreground">
        {shown.map(([message, count]) => (
          <li key={message}>
            {message}
            {count > 1 &&
              ` (${truncated ? "pelo menos " : ""}${String(count)} vezes)`}
          </li>
        ))}
      </ul>
      {remaining && <p className="mt-3 font-medium">{remaining}</p>}
    </div>
  );
}

function remainingText(hidden: number, truncated: boolean): string | null {
  if (hidden === 0) return truncated ? "Pode haver outros problemas." : null;
  const noun = hidden === 1 ? "problema" : "problemas";
  return `Mais ${truncated ? "de " : ""}${String(hidden)} ${noun}.`;
}
