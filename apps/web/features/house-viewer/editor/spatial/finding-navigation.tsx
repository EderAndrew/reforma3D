import type { Finding } from "@repo/spatial-validation/analyze";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

import { roomOptionsOf, type Filters } from "./finding-filters";
import { formatCount, LIST_TEXTS, SEVERITY_TEXTS } from "./finding-texts";

const SEVERITIES = ["conflict", "attention", "info"] as const;

const SELECT =
  "min-h-10 w-full min-w-0 rounded-md border border-input bg-card px-3 text-base transition-colors hover:border-primary-text hover:bg-accent md:text-sm";

/** Os filtros por gravidade e por ambiente (FR-135). */
export function FindingFilters({
  findings,
  filters,
  roomName,
  onChange,
}: {
  findings: readonly Finding[];
  filters: Filters;
  roomName: (roomId: string) => string;
  onChange: (filters: Filters) => void;
}) {
  const severityId = useId();
  const roomId = useId();
  return (
    <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
      <div className="grid gap-1">
        <Label htmlFor={severityId}>{LIST_TEXTS.severity}</Label>
        <select
          id={severityId}
          value={filters.severity}
          onChange={(event) => {
            const severity =
              SEVERITIES.find((value) => value === event.target.value) ?? "all";
            onChange({ ...filters, severity });
          }}
          className={SELECT}
        >
          <option value="all">{LIST_TEXTS.allSeverities}</option>
          {SEVERITIES.map((severity) => (
            <option key={severity} value={severity}>
              {SEVERITY_TEXTS[severity]}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1">
        <Label htmlFor={roomId}>{LIST_TEXTS.room}</Label>
        <select
          id={roomId}
          value={filters.room}
          onChange={(event) => {
            onChange({ ...filters, room: event.target.value });
          }}
          className={SELECT}
        >
          <option value="all">{LIST_TEXTS.allRooms}</option>
          {roomOptionsOf(findings, filters.room, roomName).map(
            ({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ),
          )}
        </select>
      </div>
    </div>
  );
}

/** "Anterior" e "Próximo", junto do resultado aberto (FR-135). Nas pontas, o botão fica desligado. */
export function FindingSteps({
  index,
  total,
  previous,
  next,
  onGo,
}: {
  index: number;
  total: number;
  previous: Finding | undefined;
  next: Finding | undefined;
  onGo: (finding: Finding) => void;
}) {
  if (index < 0 || total < 2) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 pb-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!previous}
        onClick={() => {
          if (previous) onGo(previous);
        }}
      >
        <ChevronLeft aria-hidden="true" />
        {LIST_TEXTS.previous}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!next}
        onClick={() => {
          if (next) onGo(next);
        }}
      >
        {LIST_TEXTS.next}
        <ChevronRight aria-hidden="true" />
      </Button>
      <span className="text-sm text-muted-foreground">
        {formatCount(index + 1)} de {formatCount(total)}
      </span>
    </div>
  );
}
