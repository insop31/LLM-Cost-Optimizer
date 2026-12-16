import { describe, expect, test } from "vitest";
import { newLine, workloadSchema } from "../src/lib/form/schema";

// newLine() uses crypto.randomUUID, which exists in Node 20+.
describe("workload schema", () => {
  test("accepts a valid line", () => {
    expect(workloadSchema.safeParse([newLine()]).success).toBe(true);
  });

  test("rejects shares outside 0..1 (e.g. an AI returning 60 instead of 0.6)", () => {
    expect(workloadSchema.safeParse([newLine({ repeatedPrefixShare: 60 })]).success).toBe(false);
  });

  test("rejects an unknown task type and negative volumes", () => {
    const bad = { ...newLine(), task: "poetry" };
    expect(workloadSchema.safeParse([bad]).success).toBe(false);
    expect(workloadSchema.safeParse([newLine({ requestsPerMonth: -5 })]).success).toBe(false);
  });
});