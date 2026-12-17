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
// Hardest tasks never accept a tier-3 model, even for "cheapest that works".
// JUDGMENT CALL: justify each entry in MODEL_TIERS.md.
export const TASK_TIER_CAP: Record<TaskType, Tier> = {
  chat: 3, classification: 3, summarisation: 3,
  code: 2, rag: 2, agentic: 2,
};

export function maxTierFor(task: TaskType, q: Quality): Tier {
  return Math.min(MAX_TIER[q], TASK_TIER_CAP[task]) as Tier;
}
/**
 * Quality tier per model and task. Defaults come from model class, then
 * per-model overrides. JUDGMENT CALLS: back every entry with a source in MODEL_TIERS.md.
 */
const all = (t: Tier | null): Partial<Record<TaskType, Tier | null>> => ({
  chat: t, classification: t, summarisation: t, code: t, rag: t, agentic: t,
});

export const TIER_OVERRIDES: Record<string, Partial<Record<TaskType, Tier | null>>> = {
  "gemini-4-neon": all(1),     // near-frontier on AA index
  "mistral-large-4": all(3),   // AA index 26, not frontier
  "mistral-small-4": all(3),   // AA index 4
  "deepseek-v4-pro": all(3),   // AA index 36, Terminal-Bench 14%
  "deepseek-v4.1-flash": {     // strong on knowledge work, weak on terminal/agentic coding
    chat: 2, classification: 2, summarisation: 2, code: 3, rag: 3, agentic: 3,
  },
};

export function tierFor(m: ModelPricing, task: TaskType): Tier | null {
  const override = TIER_OVERRIDES[m.id]?.[task];
  if (override !== undefined) return override;
  if (m.class === "flagship") return 1;
  if (m.class === "mid") return 2;
  return task === "agentic" ? null : 3; // small models: not suitable for agentic work
}

export function eligibleModels(models: ModelPricing[], task: TaskType, q: Quality) {
  const max = maxTierFor(task, q);
  return models.filter((m) => {
    if (m.recommendable === false) return false;
    const t = tierFor(m, task);
    return t !== null && t <= max;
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
  // Routing targets must also respect the task cap and the recommendable flag.
  const cap = TASK_TIER_CAP[line.task];
  const easyTargets = models.filter((m) => {
    const t = tierFor(m, line.task);
    return m.recommendable !== false && t !== null && t <= cap && m.id !== current.id;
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

      const currentTier = tierFor(current, line.task) ?? 1;
  const topOptions: ModelOption[] = eligible
    .map((m) => {
      const tier = tierFor(m, line.task) as Tier;
      const isCurrent = m.id === current.id;
      return {
        modelId: m.id,
        name: m.name,
        tier,
        monthlyCost:
          costSegments([{ model: m, share: 1 }], line, ALL, cacheHitRate) * (1 - committedDiscount),
        isCurrent,
        tradeoff: tradeoffFor(m, tier, currentTier, isCurrent, line),
      };
    })
    .sort((a, b) => a.monthlyCost - b.monthlyCost)
    .slice(0, 3);

  return {
    lineId: line.id,
    label: line.label,
    currentModelName:current.name,
    currentCost: c0,
    optimizedCost: c4,
    monthlySavings: c0 - c4,
    levers: { model: c0 - c1, caching: c1 - c2, batch: c2 - c3, committed: c3 - c4 },
    recommendation: {
      kind: best.kind,
      segments: best.segs.map((s) => ({ modelId: s.model.id, name: s.model.name, share: s.share })),
      reason: explain(best.kind, best.segs, line),
      caution: cautionFor(best.kind, best.segs, line, current),
    },
    topOptions,
  };
}

const TASK_NAMES: Record<TaskType, string> = {
  chat: "chat", classification: "classification and extraction", summarisation: "summarisation",
  code: "code generation", rag: "RAG and Q&A", agentic: "agentic and multi-step work",
};
const QUALITY_NAMES: Record<Quality, string> = {
  frontier: "must stay frontier", good_enough: "good enough is fine", cheapest: "cheapest that works",
};

function explain(kind: string, segs: Segment[], line: WorkloadLine): string {
  const task = TASK_NAMES[line.task];
  if (kind === "downgrade")
    return `${segs[0].model.name} fits your "${QUALITY_NAMES[line.quality]}" requirement for ${task} at a lower price.`;
  if (kind === "routing")
    return `Send about ${Math.round(segs[1].share * 100)}% of easy ${task} requests to ${segs[1].model.name} and keep the rest on your current model.`;
  return "Your current model is already the best fit for this quality requirement; savings come from pricing levers.";
}
function tradeoffFor(
  m: ModelPricing, tier: Tier, currentTier: Tier, isCurrent: boolean, line: WorkloadLine,
): string {
  const parts: string[] = [];
  if (isCurrent) parts.push("Your current model, with caching, batch and the 20% discount applied.");
  else if (tier > currentTier) parts.push("Lower quality tier than your current model; validate on your own prompts.");
  else if (tier < currentTier) parts.push("Higher quality tier than your current model.");
  else parts.push("Same broad quality tier as your current model.");
  if (m.provider === "deepseek" && line.batchableShare > 0)
    parts.push("Its discount applies to off-peak hours, not a batch API.");
  if (m.standard.cacheRead === null && line.repeatedPrefixShare > 0)
    parts.push("No prompt caching, so the repeated prefix is billed in full.");
  return parts.join(" ");
}
function cautionFor(
  kind: string, segs: Segment[], line: WorkloadLine, current: ModelPricing,
): string | null {
  if (kind === "keep") return null;
  if (kind === "routing")
    return "Routing only saves money if the requests you send to the cheaper model really are easy. Run a sample of your own prompts through it and measure before moving traffic.";
  const moved = segs.filter((s) => s.model.id !== current.id);
  const worst = Math.max(...moved.map((s) => tierFor(s.model, line.task) ?? 1));
  const now = tierFor(current, line.task) ?? 1;
  if (worst <= now)
    return "Same broad quality tier as your current model, but scores within a tier can still differ. Test a sample of your own prompts before switching.";
  return "This model sits in a lower quality tier on public benchmarks. Validate it on your own prompts before switching.";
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
export type WorkloadAnalysis = ReturnType<typeof analyzeWorkload>;