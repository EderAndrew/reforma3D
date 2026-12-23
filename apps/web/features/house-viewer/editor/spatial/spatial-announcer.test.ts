import type { SpatialReport } from "@repo/spatial-validation/analyze";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Situation } from "./check-state";
import { createSpatialAnnouncer } from "./spatial-announcer";

/**
 * Um anúncio por alteração confirmada, 1 s depois da última, e só se conflitos ou atenções mudaram (SPEC-006, NFR-014,
 * R-16, contracts/ui-spatial.md § Foco, teclado e anúncios).
 */
const report = (conflict: number, info = 0): SpatialReport => ({
  status: "complete",
  findings: [],
  counts: { conflict, attention: 0, info },
  unanalyzed: [],
});
const ready = (conflict: number, info = 0): Situation => ({
  status: "complete",
  report: report(conflict, info),
});
const running: Situation = { status: "running" };

function announcer() {
  const said: string[] = [];
  const speaker = createSpatialAnnouncer((message) => said.push(message));
  const update = (situation: Situation, openedCount = 1) => {
    speaker.update(situation, openedCount, {
      objectCount: 2,
      nameOf: (id) => id,
    });
  };
  return { said, update };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("createSpatialAnnouncer", () => {
  it("o primeiro relatório de uma casa não é anunciado", () => {
    const { said, update } = announcer();
    update(running);
    update(ready(2));
    vi.advanceTimersByTime(5000);
    update(ready(0), 2);
    vi.advanceTimersByTime(5000);
    expect(said).toEqual([]);
  });

  it("anuncia uma vez, 1 s depois da última alteração", () => {
    const { said, update } = announcer();
    update(ready(0));
    update(running);
    update(ready(1));
    vi.advanceTimersByTime(999);
    update(running);
    update(ready(2));
    vi.advanceTimersByTime(999);
    expect(said).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(said).toEqual([
      "2 conflitos. Portas, janelas e limites da casa ainda não são conferidos.",
    ]);
  });

  it("fica calado quando conflitos e atenções não mudam", () => {
    const { said, update } = announcer();
    update(ready(1));
    update(ready(1, 3));
    update(running);
    update(ready(2));
    update(running);
    update(ready(1));
    vi.advanceTimersByTime(5000);
    expect(said).toEqual([]);
  });

  it("arraste, cancelamento e falha não anunciam", () => {
    const { said, update } = announcer();
    update(ready(1));
    update({ status: "editing", report: report(1) });
    vi.advanceTimersByTime(5000);
    update(ready(1));
    update({ status: "unavailable" });
    vi.advanceTimersByTime(5000);
    expect(said).toEqual([]);
  });

  it("um arraste que começa antes do anúncio o adia, sem perder", () => {
    const { said, update } = announcer();
    update(ready(0));
    update(ready(1));
    update({ status: "editing", report: report(1) });
    vi.advanceTimersByTime(5000);
    expect(said).toEqual([]);
    update(ready(1));
    vi.advanceTimersByTime(1000);
    expect(said).toHaveLength(1);
  });
});
