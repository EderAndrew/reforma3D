"use client";

import type {
  Finding,
  Severity,
  SpatialReport,
} from "@repo/spatial-validation/analyze";
import { Info, OctagonAlert, TriangleAlert } from "lucide-react";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

import { Button } from "@/components/ui/button";

import { PANEL } from "../../house-viewer";
import type { Selection } from "../editor-store";
import { useEditorStore } from "../editor-store-provider";
import type { ElementNames } from "../element-names";

import { FindingDetail } from "./finding-detail";
import {
  countToShow,
  filterFindings,
  INITIAL_VIEW,
  isFiltering,
  neighboursOf,
  sequenceOf,
  STEP,
  withFilters,
} from "./finding-filters";
import { FindingFilters, FindingSteps } from "./finding-navigation";
import {
  categoryTitleOf,
  countLineOf,
  filteredLineOf,
  formatCount,
  LIST_TEXTS,
  moreText,
  sentenceOf,
  SEVERITY_TEXTS,
} from "./finding-texts";
import { useCheck, useOpened } from "./spatial-check";

const ICONS: Readonly<Record<Severity, typeof Info>> = {
  conflict: OctagonAlert,
  attention: TriangleAlert,
  info: Info,
};

export interface Shared {
  /** O nível do título de categoria; na lista, `h3`. */
  readonly CategoryHeading?: "h5";
  readonly names: ElementNames;
  readonly openKey: string | null;
  readonly onToggle: (key: string) => void;
  readonly onSelect: (selection: Selection) => void;
  /** Ligado quando o item com o foco sai da tela. */
  readonly hasLostFocus: RefObject<boolean>;
  /** "Anterior" e "Próximo" do resultado aberto; só na lista. */
  readonly stepsOf?: (key: string) => ReactNode;
}

/**
 * A lista da conferência do espaço, no painel (SPEC-006, US-008, FR-130 a FR-133, FR-136). Os conflitos e pontos de
 * atenção e as informações, recolhidas, são mostrados de 50 em 50, e a quantidade dita é sempre a real. Os filtros e
 * "Anterior" e "Próximo" (FR-135) mudam só o que aparece aqui; o resumo continua com tudo (FR-137). Enquanto a análise
 * seguinte não termina, o relatório anterior continua aqui, sem os móveis que saíram, para o foco não se perder
 * (NFR-015): o resumo diz que a conferência está em andamento.
 */
export function FindingList({
  names,
  onSelect,
}: {
  names: ElementNames;
  onSelect: (selection: Selection) => void;
}) {
  const { report } = useCheck();
  const objectCount = useEditorStore((state) => state.house.objects.length);
  const openedCount = useEditorStore((state) => state.openedCount);
  if (!report || objectCount === 0) return null;
  return (
    <Findings
      key={openedCount}
      report={report}
      names={names}
      onSelect={onSelect}
    />
  );
}

function Findings({
  report,
  names,
  onSelect,
}: {
  report: SpatialReport;
  names: ElementNames;
  onSelect: (selection: Selection) => void;
}) {
  const { situation, listTitleId } = useCheck();
  const { openKey, onToggle } = useOpened("list");
  const title = useRef<HTMLHeadingElement>(null);
  const hasLostFocus = useRef(false);
  const { findings, status } = report;
  useLayoutEffect(() => {
    if (!hasLostFocus.current) return;
    hasLostFocus.current = false;
    title.current?.focus();
  });
  const [view, setView] = useState(INITIAL_VIEW);
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const list = useRef<HTMLElement>(null);
  const focusKey = useRef<string | null>(null);
  // Depois de "Anterior" ou "Próximo", o foco vai para o resultado que abriu.
  useLayoutEffect(() => {
    const key = focusKey.current;
    if (key === null) return;
    focusKey.current = null;
    [...(list.current?.querySelectorAll("button") ?? [])]
      .find((button) => button.dataset.findingKey === key)
      ?.focus();
  });
  const filtered = filterFindings(findings, view.filters);
  const problems = filtered.filter(({ severity }) => severity !== "info");
  const infos = filtered.filter(({ severity }) => severity === "info");
  const sequence = sequenceOf(filtered);
  const isIncomplete = status === "incomplete";

  const goTo = ({ key, severity }: Finding) => {
    const isInfo = severity === "info";
    const part = isInfo ? infos : problems;
    const needed = countToShow(part.findIndex((other) => other.key === key));
    if (isInfo) setIsInfoOpen(true);
    setView((now) =>
      isInfo
        ? { ...now, shownInfos: Math.max(now.shownInfos, needed) }
        : { ...now, shown: Math.max(now.shown, needed) },
    );
    onToggle(key);
    focusKey.current = key;
  };
  const shared: Shared = {
    names,
    openKey,
    onToggle,
    onSelect,
    hasLostFocus,
    stepsOf: (key) => (
      <FindingSteps
        {...neighboursOf(sequence, key)}
        total={sequence.length}
        onGo={goTo}
      />
    ),
  };
  return (
    <section
      ref={list}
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
      {findings.length > 0 && (
        <FindingFilters
          findings={findings}
          filters={view.filters}
          roomName={names.room}
          onChange={(filters) => {
            // O resultado que o filtro esconde é fechado, para o destaque não ficar na cena sem ele na lista.
            if (
              openKey !== null &&
              !filterFindings(findings, filters).some(
                ({ key }) => key === openKey,
              )
            )
              onToggle(openKey);
            if (filters.severity === "info") setIsInfoOpen(true);
            setView((now) => withFilters(now, filters));
          }}
        />
      )}
      {/* Sempre na tela, para o leitor de tela ouvir a mudança. */}
      <p aria-live="polite" className="mt-2 text-sm text-muted-foreground">
        {isFiltering(view.filters) &&
          filteredLineOf(filtered.length, findings.length, isIncomplete)}
      </p>
      <Paged
        findings={problems}
        isIncomplete={isIncomplete}
        shared={shared}
        count={view.shown}
        onCount={(shown) => {
          setView((now) => ({ ...now, shown }));
        }}
      />
      {infos.length > 0 && (
        <details
          className="mt-3"
          open={isInfoOpen}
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
              count={view.shownInfos}
              onCount={(shownInfos) => {
                setView((now) => ({ ...now, shownInfos }));
              }}
            />
          )}
        </details>
      )}
    </section>
  );
}

/** Um título por categoria, com a quantidade real dela, e 50 itens por vez (R-13). */
export function Paged({
  findings,
  isIncomplete,
  shared,
  count,
  onCount,
}: {
  findings: readonly Finding[];
  isIncomplete: boolean;
  shared: Shared;
  count: number;
  onCount: (count: number) => void;
}) {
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
            onCount(count + STEP);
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
  const Heading = shared.CategoryHeading ?? "h3";
  return (
    <>
      <Heading id={id} className="mt-3 text-sm font-semibold">
        {title}
      </Heading>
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
  shared: { names, openKey, onToggle, onSelect, hasLostFocus, stepsOf },
}: {
  finding: Finding;
  shared: Shared;
}) {
  const { label, movingId } = useCheck();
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
  const isWaiting = finding.elements.some(
    (element) => element.entity === "object" && element.id === movingId,
  );
  const Icon = ICONS[finding.severity];
  return (
    <li ref={item}>
      <Button
        type="button"
        variant="ghost"
        aria-expanded={isOpen}
        data-finding-key={finding.key}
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
          {sentenceOf(finding, label, names.wall, names.opening, names.room)}
          {isWaiting && (
            <span className="block text-muted-foreground">
              {LIST_TEXTS.waiting}
            </span>
          )}
        </span>
      </Button>
      {isOpen && (
        <FindingDetail
          id={id}
          finding={finding}
          names={names}
          onSelect={onSelect}
        />
      )}
      {isOpen && stepsOf?.(finding.key)}
    </li>
  );
}
