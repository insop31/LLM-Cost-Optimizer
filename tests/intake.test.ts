import { describe, expect, test } from "vitest";
import { parseIntake } from "../src/lib/intake/parse";

const good = {
  lines: [{
    label: "Support bot", modelId: "gpt-6.2-sol", requestsPerMonth: 40000,
    avgInputTokens: 1500, avgOutputTokens: 300, task: "chat", quality: "good_enough",
    repeatedPrefixShare: 0.6, batchableShare: 0, inferred: ["avgInputTokens"],
  }],
};

describe("intake output validation", () => {
  test("accepts valid output and keeps the model's inferred flags", () => {
    const r = parseIntake(JSON.stringify(good));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.lines[0].requestsPerMonth).toBe(40000);
      expect(r.lines[0].inferred).toContain("avgInputTokens");
    }
  });

  test("null fields and unknown model ids fall back to defaults and are marked inferred", () => {
    const bad = { lines: [{ ...good.lines[0], modelId: "gpt-4-turbo", requestsPerMonth: null }] };
    const r = parseIntake(JSON.stringify(bad));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.lines[0].inferred).toEqual(expect.arrayContaining(["modelId", "requestsPerMonth"]));
      expect(r.lines[0].requestsPerMonth).toBeGreaterThan(0);
    }
  });

  test("extracts JSON wrapped in chatter or code fences", () => {
    const wrapped = "Sure! Here you go:\n```json\n" + JSON.stringify(good) + "\n```";
    expect(parseIntake(wrapped).ok).toBe(true);
  });

  test("rejects out-of-range values such as a 60 instead of 0.6 share", () => {
    const bad = { lines: [{ ...good.lines[0], repeatedPrefixShare: 60 }] };
    expect(parseIntake(JSON.stringify(bad))).toEqual({ ok: false, reason: "out_of_range" });
  });

  test("rejects non-JSON and wrong-shaped output", () => {
    expect(parseIntake("I cannot help with that.")).toEqual({ ok: false, reason: "not_json" });
    expect(parseIntake('{"result": []}')).toEqual({ ok: false, reason: "bad_shape" });
  });
});