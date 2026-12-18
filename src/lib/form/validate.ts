import { MODELS } from "@/data/models";
import type { FormLine } from "./schema";

export function lineProblems(lines: FormLine[]): string[] {
  const known = new Set(MODELS.map((m) => m.id));
  const out: string[] = [];
  lines.forEach((l, i) => {
    if (!known.has(l.modelId)) out.push(`Line ${i + 1}: unknown model.`);
    if (l.requestsPerMonth <= 0) out.push(`Line ${i + 1}: requests per month must be above 0.`);
    if (l.avgInputTokens + l.avgOutputTokens <= 0) out.push(`Line ${i + 1}: enter input or output tokens.`);
  });
  return out;
}