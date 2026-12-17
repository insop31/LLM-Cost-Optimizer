import { describe, expect, test } from "vitest";
import { MODELS } from "../src/data/models";
import { analyzeWorkload } from "../src/lib/engine/engine";
import { leverTotals } from "../src/lib/engine/summary";
import { newLine } from "../src/lib/form/schema";

const brief = [
  newLine({ id: "a", modelId: "gpt-6.2-sol", requestsPerMonth: 40000, avgInputTokens: 1500,
            avgOutputTokens: 300, repeatedPrefixShare: 0.6 }),
  newLine({ id: "b", modelId: "gpt-6.2-sol", requestsPerMonth: 200000, avgInputTokens: 500,
            avgOutputTokens: 50, task: "classification", batchableShare: 1 }),
];

describe("lever totals", () => {
  test("the five lever totals add up to the workload's monthly savings", () => {
    const a = analyzeWorkload(brief, MODELS);
    const t = leverTotals(a.results);
    const sum = t.downgrade + t.routing + t.caching + t.batch + t.committed;
    expect(sum).toBeCloseTo(a.monthlySavings, 6);
  });

  test("each line's model saving lands in exactly one of downgrade or routing", () => {
    const a = analyzeWorkload(brief, MODELS);
    const t = leverTotals(a.results);
    const modelSum = a.results.reduce((s, r) => s + r.levers.model, 0);
    expect(t.downgrade + t.routing).toBeCloseTo(modelSum, 6);
  });
});