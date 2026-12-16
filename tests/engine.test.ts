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
});