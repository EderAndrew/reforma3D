import { cn } from "@/lib/utils";

/**
 * Logo Reforma3D: marca em SVG estático (geometria de docs/design/reforma3d-logo.svg) mais o
 * wordmark com "3D" em sálvia (`.logo` de docs/design/figma-tokens.css). Sem scripts, handlers,
 * `<foreignObject>` nem `href` externos (SEC-011). O conjunto é uma única imagem acessível.
 */
export function Reforma3DLogo({ className }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="Reforma3D"
      className={cn("flex items-center gap-[9px] whitespace-nowrap", className)}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="-6 -6 41 41"
        width="41"
        height="41"
        aria-hidden="true"
        focusable="false"
        className="-m-1.5 shrink-0"
      >
        <g
          transform="rotate(30 14.5 14.5)"
          fill="var(--background)"
          stroke="var(--primary)"
          strokeWidth="2"
        >
          <rect x="1" y="1" width="27" height="27" rx="4" />
          <rect x="6" y="6" width="7" height="7" rx="1" />
          <rect x="19" y="12" width="5" height="12" rx="1" />
          <rect x="6" y="19" width="5" height="5" rx="1" />
        </g>
      </svg>
      <strong className="text-xl font-bold tracking-[-0.6px] text-foreground">
        Reforma<span className="text-primary-text">3D</span>
      </strong>
    </span>
  );
}
