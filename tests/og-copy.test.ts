import { describe, expect, test } from "vitest";
import { ogCopy } from "../src/lib/og-copy";

describe("share image copy", () => {
  test("shows the savings figure for a worthwhile report", () => {
    const c = ogCopy({ verdict: "high", annualSavings: 12345, currentCost: 2000, optimizedCost: 971 });
    expect(c.headline).toBe("$12,345");
    expect(c.low).toBe(false);
  });

  test("does not advertise a big saving when the setup is already efficient", () => {
    const c = ogCopy({ verdict: "low", annualSavings: 200, currentCost: 30, optimizedCost: 13 });
    expect(c.headline).toBe("Already efficient");
    expect(c.low).toBe(true);
  });
});