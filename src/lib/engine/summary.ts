import type { LineResult } from "./types";
import type { WorkloadAnalysis } from "./engine";

export interface LeverTotals {
  downgrade: number;
  routing: number;
  caching: number;
  batch: number;
  committed: number;
}

/** Splits each line's "model" saving into downgrade or routing, then sums every lever. */
export function leverTotals(results: LineResult[]): LeverTotals {
  const t: LeverTotals = { downgrade: 0, routing: 0, caching: 0, batch: 0, committed: 0 };
  for (const r of results) {
    if (r.recommendation.kind === "routing") t.routing += r.levers.model;
    else t.downgrade += r.levers.model;
    t.caching += r.levers.caching;
    t.batch += r.levers.batch;
    t.committed += r.levers.committed;
  }
  return t;
}

/** Public version of a report: free-text line names are replaced because they may name a company. */
export function publicView(a: WorkloadAnalysis): WorkloadAnalysis {
  return { ...a, results: a.results.map((r, i) => ({ ...r, label: `Line ${i + 1}` })) };
}