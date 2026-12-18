import { describe, expect, test } from "vitest";
import { MODELS } from "../src/data/models";
import { analyzeWorkload } from "../src/lib/engine/engine";
import { publicView } from "../src/lib/engine/summary";
import { newLine } from "../src/lib/form/schema";
import { leadSchema } from "../src/lib/leads/schema";

const ok = { reportId: "abcDEF123_-x", email: "  Person@Example.COM " };

describe("lead validation", () => {
  test("accepts a valid lead and normalises the email", () => {
    const r = leadSchema.safeParse(ok);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.email).toBe("person@example.com");
      expect(r.data.kind).toBe("report");
    }
  });

  test("rejects bad emails and malformed report ids", () => {
    expect(leadSchema.safeParse({ ...ok, email: "not-an-email" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...ok, reportId: "../etc/passwd" }).success).toBe(false);
  });

  test("rejects an unknown spend band", () => {
    expect(leadSchema.safeParse({ ...ok, spendBand: "a million" }).success).toBe(false);
  });
});

describe("public report view", () => {
  test("replaces free-text line names so a company name can't leak", () => {
    const a = analyzeWorkload([newLine({ label: "Acme Corp support bot" })], MODELS);
    const pub = publicView(a);
    expect(JSON.stringify(pub)).not.toContain("Acme");
    expect(pub.results[0].label).toBe("Line 1");
    expect(pub.annualSavings).toBe(a.annualSavings);
  });
});