import type {
  LineResult, ModelOption, ModelPricing, Quality, Rates, TaskType, Tier, WorkloadLine,
} from "./types";

export interface EngineOptions {
  cacheHitRate: number; // share of prefix tokens served from cache
  committedDiscount: number; // Meterline flat discount on list price
}
export const DEFAULTS: EngineOptions = { cacheHitRate: 0.9, committedDiscount: 0.2 };

// Share of requests assumed "easy" enough for a small model, per task.
export const ROUTING_SHARE: Record<TaskType, number> = {
  classification: 0.8, chat: 0.5, summarisation: 0.5, rag: 0.4, code: 0.3, agentic: 0.2,
};
export const FRONTIER_ROUTING_FACTOR = 0.5;

const MAX_TIER: Record<Quality, Tier> = { frontier: 1, good_enough: 2, cheapest: 3 };
const M = 1_000_000;

/**
 * Quality tier per model and task. Defaults come from model class, then
 * per-model overrides. JUDGMENT CALLS: back every entry with a source in MODEL_TIERS.md.
 */
export const TIER_OVERRIDES: Record<string, Partial<Record<TaskType, Tier | null>>> = {};

export function tierFor(m: ModelPricing, task: TaskType): Tier | null {
  const override = TIER_OVERRIDES[m.id]?.[task];
  if (override !== undefined) return override;
  if (m.class === "flagship") return 1;
  if (m.class === "mid") return 2;
  return task === "agentic" ? null : 3; // small models: not suitable for agentic work
}

export function eligibleModels(models: ModelPricing[], task: TaskType, q: Quality) {
  return models.filter((m) => {
    const t = tierFor(m, task);
    return t !== null && t <= MAX_TIER[q];
  });
}

function pickRates(m: ModelPricing, inputTokens: number, batch: boolean): Rates {
  const lp = m.longPrompt && inputTokens > m.longPrompt.aboveTokens ? m.longPrompt : null;
  const std = lp ? lp.standard : m.standard;
  const b = lp ? lp.batch : m.batch;
  return batch ? (b ?? std) : std;
}

/** Price per prefix token with caching. Never worse than the normal input price. */
export function effectivePrefixRate(r: Rates, hitRate: number): number {
  if (r.cacheRead === null) return r.input;
  const write = r.cacheWrite ?? r.input;
  const blended = hitRate * r.cacheRead + (1 - hitRate) * write;
  return Math.min(r.input, blended);
}

export interface Segment { model: ModelPricing; share: number }
export interface Levers { caching: boolean; batch: boolean }

export function costSegments(
  segs: Segment[], line: WorkloadLine, levers: Levers, hitRate = DEFAULTS.cacheHitRate,
): number {
  const batchShare = levers.batch ? line.batchableShare : 0;
  const prefix = line.avgInputTokens * line.repeatedPrefixShare;
  const fresh = line.avgInputTokens - prefix;
  let total = 0;
  for (const { model, share } of segs) {
    const reqs = line.requestsPerMonth * share;
    for (const [frac, isBatch] of [[1 - batchShare, false], [batchShare, true]] as const) {
      if (frac <= 0) continue;
      const r = pickRates(model, line.avgInputTokens, isBatch);
      const prefixRate = levers.caching ? effectivePrefixRate(r, hitRate) : r.input;
      const perReq = (fresh * r.input + prefix * prefixRate + line.avgOutputTokens * r.output) / M;
      total += reqs * frac * perReq;
    }
  }
  return total;
}

const NONE: Levers = { caching: false, batch: false };
const ALL: Levers = { caching: true, batch: true };

export function analyzeLine(
  line: WorkloadLine, models: ModelPricing[], opts: Partial<EngineOptions> = {},
): LineResult {
  const { cacheHitRate, committedDiscount } = { ...DEFAULTS, ...opts };
  const current = models.find((m) => m.id === line.modelId);
  if (!current) throw new Error(`Unknown model: ${line.modelId}`);

  const c0 = costSegments([{ model: current, share: 1 }], line, NONE, cacheHitRate);
  const eligible = eligibleModels(models, line.task, line.quality);

  // Step 1: model choice. Candidates must not cost more than today before other levers,
  // so the "model" lever is never negative. Winner = lowest cost with all other levers on.
  type Candidate = { kind: "keep" | "downgrade" | "routing"; segs: Segment[] };
  const candidates: Candidate[] = [{ kind: "keep", segs: [{ model: current, share: 1 }] }];
  for (const m of eligible) {
    if (m.id !== current.id) candidates.push({ kind: "downgrade", segs: [{ model: m, share: 1 }] });
  }
  const easyTargets = models.filter((m) => {
    const t = tierFor(m, line.task);
    return t !== null && t <= 3 && m.id !== current.id;
  });
  const cheapest = [...easyTargets].sort(
    (a, b) =>
      costSegments([{ model: a, share: 1 }], line, ALL, cacheHitRate) -
      costSegments([{ model: b, share: 1 }], line, ALL, cacheHitRate),
  )[0];
  if (cheapest) {
    const base = ROUTING_SHARE[line.task];
    const share = line.quality === "frontier" ? base * FRONTIER_ROUTING_FACTOR : base;
    candidates.push({
      kind: "routing",
      segs: [{ model: current, share: 1 - share }, { model: cheapest, share }],
    });
  }
  const best = candidates
    .filter((c) => costSegments(c.segs, line, NONE, cacheHitRate) <= c0 + 1e-9)
    .sort((a, b) =>
      costSegments(a.segs, line, ALL, cacheHitRate) - costSegments(b.segs, line, ALL, cacheHitRate),
    )[0];

  // Steps 1-4, applied in order. Each saving = cost before - cost after.
  const c1 = costSegments(best.segs, line, NONE, cacheHitRate);
  const c2 = costSegments(best.segs, line, { caching: true, batch: false }, cacheHitRate);
  const c3 = costSegments(best.segs, line, ALL, cacheHitRate);
  const c4 = c3 * (1 - committedDiscount);

  const topOptions: ModelOption[] = eligible
    .map((m) => ({
      modelId: m.id,
      name: m.name,
      tier: tierFor(m, line.task) as Tier,
      monthlyCost:
        costSegments([{ model: m, share: 1 }], line, ALL, cacheHitRate) * (1 - committedDiscount),
    }))
    .sort((a, b) => a.monthlyCost - b.monthlyCost)
    .slice(0, 3);

  return {
    lineId: line.id,
    label: line.label,
    currentCost: c0,
    optimizedCost: c4,
    monthlySavings: c0 - c4,
    levers: { model: c0 - c1, caching: c1 - c2, batch: c2 - c3, committed: c3 - c4 },
    recommendation: {
      kind: best.kind,
      segments: best.segs.map((s) => ({ modelId: s.model.id, share: s.share })),
      reason: explain(best.kind, best.segs, line),
    },
    topOptions,
  };
}

function explain(kind: string, segs: Segment[], line: WorkloadLine): string {
  if (kind === "downgrade")
    return `${segs[0].model.name} meets your "${line.quality}" requirement for ${line.task} at a lower price.`;
  if (kind === "routing")
    return `Send about ${Math.round(segs[1].share * 100)}% of easy ${line.task} requests to ${segs[1].model.name} and keep the rest on your current model.`;
  return "Your current model is already the best fit for this quality requirement; savings come from pricing levers.";
}

export function analyzeWorkload(
  lines: WorkloadLine[], models: ModelPricing[], opts: Partial<EngineOptions> = {},
) {
  const results = lines.map((l) => analyzeLine(l, models, opts));
  const sum = (f: (r: LineResult) => number) => results.reduce((a, r) => a + f(r), 0);
  const monthlySavings = sum((r) => r.monthlySavings);
  return {
    results,
    currentCost: sum((r) => r.currentCost),
    optimizedCost: sum((r) => r.optimizedCost),
    monthlySavings,
    annualSavings: monthlySavings * 12,
    verdict: verdict(monthlySavings),
  };
}

/** Honest messaging: high = promote Meterline, low = don't invent savings. */
export function verdict(monthlySavings: number): "high" | "medium" | "low" {
  if (monthlySavings >= 1000) return "high";
  if (monthlySavings < 50) return "low";
  return "medium";
}