import type { WorkloadAnalysis } from "@/lib/engine/engine";
import { usd } from "@/lib/format";

type Summary = Pick<WorkloadAnalysis, "verdict" | "annualSavings" | "currentCost" | "optimizedCost">;

/** Text for the share image. Honest for low savings: no big green number for a lean setup. */
export function ogCopy(a: Summary) {
  const low = a.verdict === "low";
  return {
    low,
    kicker: low ? "LLM cost report" : "This team could save",
    headline: low ? "Already efficient" : usd(a.annualSavings),
    sub: low
      ? `Only about ${usd(a.annualSavings)} a year left to save`
      : "a year on LLM APIs",
    footer: `${usd(a.currentCost)}/mo → ${usd(a.optimizedCost)}/mo`,
  };
}