"use client";

import type {
  Finding,
  Severity,
  SpatialReport,
} from "@repo/spatial-validation/analyze";
import { Info, OctagonAlert, TriangleAlert } from "lucide-react";
import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";

import { Button } from "@/components/ui/button";

import { PANEL } from "../../house-viewer";
import { useEditorStore } from "../editor-store-provider";
import type { ElementNames } from "../element-names";

import { FindingDetail } from "./finding-detail";
import {
  categoryTitleOf,
  countLineOf,
  formatCount,
  LIST_TEXTS,
  moreText,
  sentenceOf,
  SEVERITY_TEXTS,
} from "./finding-texts";
import { useCheck } from "./spatial-check";

/** Quantos resultados a tela cria de cada vez (FR-136, SEC-004). */
const STEP = 50;

const ICONS: Readonly<Record<Severity, typeof Info>> = {
  conflict: OctagonAlert,
  attention: TriangleAlert,
  info: Info,
};

interface Shared {
  readonly names: ElementNames;
  readonly openKey: string | null;
  readonly onToggle: (key: string) => void;
  readonly onSelectObject: (objectId: string) => void;
  /** Ligado quando o item com o foco sai da tela. */
  readonly hasLostFocus: RefObject<boolean>;
}

/**
 * A lista da conferência do espaço, no painel (SPEC-006, US-008, FR-130 a FR-133, FR-136). Os conflitos e pontos de
 * atenção e as informações, recolhidas, são mostrados de 50 em 50, e a quantidade dita é sempre a real. Enquanto a análise
 * seguinte não termina, o relatório anterior continua aqui, sem os móveis que saíram, para o foco não se perder
 * (NFR-015): o resumo diz que a conferência está em andamento.
 */
export function FindingList({
  names,
  onSelectObject,
}: {
  names: ElementNames;
  onSelectObject: (objectId: string) => void;
}) {
  const { lastReport } = useCheck();
  const objects = useEditorStore((state) => state.house.objects);
  const openedCount = useEditorStore((state) => state.openedCount);
  const report = useMemo(() => {
    if (!lastReport) return null;
    const ids = new Set(objects.map(({ id }) => id));
    return {
      ...lastReport,
      findings: lastReport.findings.filter(({ elements }) =>
        elements.every(({ entity, id }) => entity !== "object" || ids.has(id)),
      ),
    };
  }, [lastReport, objects]);
  if (!report || objects.length === 0) return null;
  return (
    <Findings
      key={openedCount}
      report={report}
      names={names}
      onSelectObject={onSelectObject}
    />
  );
}

function Findings({
  report,
  names,
  onSelectObject,
}: {
  report: SpatialReport;
  names: ElementNames;
  onSelectObject: (objectId: string) => void;
}) {
  const { situation, listTitleId } = useCheck();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const hasLostFocus = useRef(false);
  const { findings, status } = report;
  // Um resultado que sai do relatório é fechado, e não reabre se voltar (EC-43).
  if (openKey !== null && !findings.some(({ key }) => key === openKey))
    setOpenKey(null);
  useLayoutEffect(() => {
    if (!hasLostFocus.current) return;
    hasLostFocus.current = false;
    title.current?.focus();
  });
  const onToggle = useCallback((key: string) => {
    setOpenKey((open) => (open === key ? null : key));
  }, []);
  const problems = findings.filter(({ severity }) => severity !== "info");
  const infos = findings.filter(({ severity }) => severity === "info");
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const isIncomplete = status === "incomplete";
  const shared = {
    names,
    openKey,
    onToggle,
    onSelectObject,
    hasLostFocus,
  };
  return (
    <section
      aria-labelledby={listTitleId}
      aria-busy={situation.status === "running"}
      className={PANEL}
    >
      <h2
        ref={title}
        id={listTitleId}
        tabIndex={-1}
        className="text-base font-semibold outline-offset-4"
      >
        {LIST_TEXTS.title}
      </h2>
      {findings.length === 0 && (
        <p className="mt-2 text-sm text-muted-foreground">{LIST_TEXTS.empty}</p>
      )}
      <Paged findings={problems} isIncomplete={isIncomplete} shared={shared} />
      {infos.length > 0 && (
        <details
          className="mt-3"
          onToggle={(event) => {
            setIsInfoOpen(event.currentTarget.open);
          }}
        >
          <summary className="cursor-pointer rounded-md py-2 text-sm font-semibold">
            {LIST_TEXTS.info}: {formatCount(infos.length)}
          </summary>
          {/* Recolhidas, não são criadas na tela (SEC-004). */}
          {isInfoOpen && (
            <Paged
              findings={infos}
              isIncomplete={isIncomplete}
              shared={shared}
            />
          )}
        </details>
      )}
    </section>
  );
}

/** Um título por categoria, com a quantidade real dela, e 50 itens por vez (R-13). */
function Paged({
  findings,
  isIncomplete,
  shared,
}: {
  findings: readonly Finding[];
  isIncomplete: boolean;
  shared: Shared;
}) {
  const [count, setCount] = useState(STEP);
  const next = useRef<HTMLDivElement>(null);
  const [focusAt, setFocusAt] = useState<number | null>(null);
  // Quando "Mostrar mais" sai da tela, o foco vai para o primeiro item que ele mostrou.
  useLayoutEffect(() => {
    if (focusAt === null) return;
    next.current
      ?.querySelectorAll<HTMLButtonElement>("button[aria-expanded]")
      [focusAt]?.focus();
  }, [focusAt]);
  const totals = new Map<Finding["category"], number>();
  for (const { category } of findings)
    totals.set(category, (totals.get(category) ?? 0) + 1);
  const shown = findings.slice(0, count);
  return (
    <div ref={next}>
      {[...Map.groupBy(shown, ({ category }) => category)].map(
        ([category, group]) => (
          <Category
            key={category}
            title={categoryTitleOf(
              category,
              totals.get(category) ?? 0,
              isIncomplete,
            )}
            findings={group}
            shared={shared}
          />
        ),
      )}
      {findings.length > STEP && (
        <p className="mt-3 text-sm text-muted-foreground">
          {countLineOf(shown.length, findings.length, isIncomplete)}
        </p>
      )}
      {findings.length > count && (
        <Button
          type="button"
          variant="outline"
          className="mt-2"
          onClick={() => {
            if (count + STEP >= findings.length) setFocusAt(count);
            setCount(count + STEP);
          }}
        >
          {moreText(Math.min(STEP, findings.length - count))}
        </Button>
      )}
    </div>
  );
}

function Category({
  title,
  findings,
  shared,
}: {
  title: string;
  findings: readonly Finding[];
  shared: Shared;
}) {
  const id = useId();
  return (
    <>
      <h3 id={id} className="mt-3 text-sm font-semibold">
        {title}
      </h3>
      <ul aria-labelledby={id} className="divide-y divide-border">
        {findings.map((finding) => (
          <Item key={finding.key} finding={finding} shared={shared} />
        ))}
      </ul>
    </>
  );
}

function Item({
  finding,
  shared: { names, openKey, onToggle, onSelectObject, hasLostFocus },
}: {
  finding: Finding;
  shared: Shared;
}) {
  const { label } = useCheck();
  const id = useId();
  const item = useRef<HTMLLIElement>(null);
  // A limpeza roda antes de o item sair da tela, quando ainda dá para saber se o foco estava nele.
  useLayoutEffect(() => {
    const element = item.current;
    return () => {
      if (element?.contains(document.activeElement))
        hasLostFocus.current = true;
    };
  }, [hasLostFocus]);
  const isOpen = openKey === finding.key;
  const Icon = ICONS[finding.severity];
  return (
    <li ref={item}>
      <Button
        type="button"
        variant="ghost"
        aria-expanded={isOpen}
        aria-controls={isOpen ? id : undefined}
        className="h-auto w-full items-start justify-start gap-2 px-1 py-2 text-left font-normal wrap-anywhere whitespace-normal"
        onClick={() => {
          onToggle(finding.key);
        }}
      >
        <Icon aria-hidden="true" className="mt-0.5 shrink-0" />
        <span className="min-w-0">
          <span className="font-semibold">
            {SEVERITY_TEXTS[finding.severity]}:
          </span>{" "}
          {sentenceOf(finding, label, names.wall, names.opening)}
        </span>
      </Button>
      {isOpen && (
        <FindingDetail
          id={id}
          finding={finding}
          names={names}
          onSelectObject={onSelectObject}
        />
      )}
    </li>
  );
}
