import { describe, expect, test } from "vitest";
import { MODELS } from "../src/data/models";
import {
  analyzeLine, analyzeWorkload, costSegments, effectivePrefixRate, tierFor, verdict,
} from "../src/lib/engine/engine";
import type { WorkloadLine } from "../src/lib/engine/types";

const byId = (id: string) => MODELS.find((m) => m.id === id)!;
const line = (over: Partial<WorkloadLine> = {}): WorkloadLine => ({
  id: "l1", label: "test", modelId: "gpt-6.2-sol", requestsPerMonth: 1000,
  avgInputTokens: 1000, avgOutputTokens: 500, task: "chat", quality: "good_enough",
  repeatedPrefixShare: 0, batchableShare: 0, ...over,
});

describe("cost engine", () => {
  test("current cost matches hand calculation", () => {
    // 1000 req x (1000 in x $2 + 500 out x $10) / 1M = $7
    expect(analyzeLine(line(), MODELS).currentCost).toBeCloseTo(7, 6);
  });

  test("downgrade never picks a model below the quality requirement", () => {
    const r = analyzeLine(line({ modelId: "gpt-6.3-astra", quality: "frontier" }), MODELS);
    if (r.recommendation.kind === "downgrade") {
      const m = byId(r.recommendation.segments[0].modelId);
      expect(tierFor(m, "chat")).toBe(1);
    }
  });

  test("caching: no cache price means no caching saving", () => {
    const r = byId("mistral-small-4").standard;
    expect(effectivePrefixRate(r, 0.9)).toBe(r.input);
  });

  test("caching: never costs more than normal input (low hit rate)", () => {
    const r = byId("gpt-6.3-astra").standard; // write $10 > input $8
    expect(effectivePrefixRate(r, 0)).toBe(r.input);
    expect(effectivePrefixRate(r, 0.9)).toBeLessThan(r.input);
  });

  test("batch: fully batchable traffic costs half at 50% batch pricing", () => {
    const l = line({ batchableShare: 1 });
    const segs = [{ model: byId("gpt-6.2-sol"), share: 1 }];
    const std = costSegments(segs, l, { caching: false, batch: false });
    const batched = costSegments(segs, l, { caching: false, batch: true });
    expect(batched).toBeCloseTo(std / 2, 9);
  });

  test("levers are not double-counted: savings sum to current minus optimised", () => {
    const l = line({
      modelId: "gpt-6.3-astra", requestsPerMonth: 40000, avgInputTokens: 3000,
      repeatedPrefixShare: 0.6, batchableShare: 0.5, quality: "good_enough",
    });
    const r = analyzeLine(l, MODELS);
    const sum = Object.values(r.levers).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(r.currentCost - r.optimizedCost, 6);
    Object.values(r.levers).forEach((v) => expect(v).toBeGreaterThanOrEqual(-1e-9));
  });

  test("caching saving is computed on the recommended model, not the replaced one", () => {
    const l = line({
      modelId: "gpt-6.3-astra", requestsPerMonth: 40000, avgInputTokens: 3000,
      repeatedPrefixShare: 0.6, quality: "good_enough",
    });
    const r = analyzeLine(l, MODELS);
    expect(r.recommendation.kind).not.toBe("keep");
    const astra = [{ model: byId("gpt-6.3-astra"), share: 1 }];
    const naive =
      costSegments(astra, l, { caching: false, batch: false }) -
      costSegments(astra, l, { caching: true, batch: false });
    expect(r.levers.caching).toBeLessThan(naive);
  });

  test("committed discount is exactly 20% of what remains after other levers", () => {
    const r = analyzeLine(line({ repeatedPrefixShare: 0.5, batchableShare: 0.3 }), MODELS);
    const beforeDiscount = r.currentCost - r.levers.model - r.levers.caching - r.levers.batch;
    expect(r.levers.committed).toBeCloseTo(beforeDiscount * 0.2, 9);
  });

  test("honesty: tiny spend on a cheap model reports low savings", () => {
    const w = analyzeWorkload([line({ modelId: "gpt-6-luna" })], MODELS);
    expect(w.monthlySavings).toBeLessThan(50);
    expect(w.verdict).toBe("low");
    expect(verdict(1500)).toBe("high");
  });
    test("hard tasks never get a tier-3 model, even for 'cheapest that works'", () => {
    for (const task of ["code", "rag", "agentic"] as const) {
      const r = analyzeLine(
        line({ modelId: "gpt-6.3-astra", task, quality: "cheapest", requestsPerMonth: 50000 }),
        MODELS,
      );
      for (const seg of r.recommendation.segments) {
        const m = byId(seg.modelId);
        if (m.id !== "gpt-6.3-astra") expect(tierFor(m, task)!).toBeLessThanOrEqual(2);
      }
      r.topOptions.forEach((o) => expect(o.tier).toBeLessThanOrEqual(2));
    }
  });

  test("non-recommendable models are never suggested but work as the current model", () => {
    const asCurrent = analyzeLine(line({ modelId: "llama-3.3-70b" }), MODELS);
    expect(asCurrent.currentCost).toBeGreaterThan(0);
    const r = analyzeLine(
      line({ modelId: "gpt-6.3-astra", task: "classification", quality: "cheapest" }),
      MODELS,
    );
    const suggested = [
      ...r.recommendation.segments.map((s) => s.modelId),
      ...r.topOptions.map((o) => o.modelId),
    ];
    expect(suggested).not.toContain("llama-3.1-8b");
    expect(suggested).not.toContain("llama-3.3-70b");
  });

    test("every change carries a caution; keeping the current model has none", () => {
    const cases = [
      line({ modelId: "gpt-6.3-astra", requestsPerMonth: 50000 }),
      line({ modelId: "gpt-6-luna", task: "classification", quality: "cheapest" }),
      line({ modelId: "fable-5.2", task: "agentic", quality: "frontier" }),
    ];
    for (const l of cases) {
      const r = analyzeLine(l, MODELS).recommendation;
      expect(r.kind === "keep").toBe(r.caution === null);
    }
  });
    test("caution wording depends on whether the quality tier actually drops", () => {
    const same = analyzeLine(
      line({ modelId: "gpt-6.2-sol", task: "classification", requestsPerMonth: 200000,
             avgInputTokens: 500, avgOutputTokens: 50, batchableShare: 1 }),
      MODELS,
    ).recommendation;
    expect(same.kind).toBe("downgrade");
    expect(same.caution).toMatch(/Same broad/);

    const lower = analyzeLine(
      line({ modelId: "fable-5.2", requestsPerMonth: 50000 }), MODELS,
    ).recommendation;
    expect(lower.kind).toBe("downgrade");
    expect(lower.caution).toMatch(/lower quality tier/);
  });
    test("top options: at most three, cheapest first, each with a trade-off sentence", () => {
    const r = analyzeLine(line({ modelId: "gpt-6.3-astra", requestsPerMonth: 50000 }), MODELS);
    expect(r.topOptions.length).toBeLessThanOrEqual(3);
    expect(r.topOptions.length).toBeGreaterThan(0);
    const costs = r.topOptions.map((o) => o.monthlyCost);
    expect([...costs].sort((a, b) => a - b)).toEqual(costs);
    r.topOptions.forEach((o) => expect(o.tradeoff.length).toBeGreaterThan(10));
  });
});