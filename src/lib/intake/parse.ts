import { z } from "zod";
import { MODELS } from "@/data/models";
import { QUALITIES, TASKS, newLine, workloadSchema, type FormLine } from "@/lib/form/schema";

export const INFERABLE = [
  "modelId", "requestsPerMonth", "avgInputTokens", "avgOutputTokens",
  "task", "quality", "repeatedPrefixShare", "batchableShare",
] as const;

const llmLineSchema = z.object({
  label: z.string().max(80),
  modelId: z.string().nullable(),
  requestsPerMonth: z.number().nullable(),
  avgInputTokens: z.number().nullable(),
  avgOutputTokens: z.number().nullable(),
  task: z.enum(TASKS).nullable(),
  quality: z.enum(QUALITIES).nullable(),
  repeatedPrefixShare: z.number().nullable(),
  batchableShare: z.number().nullable(),
  inferred: z.array(z.string()).default([]),
});

export const llmOutputSchema = z.object({ lines: z.array(llmLineSchema).min(1).max(10) });
export type LlmOutput = z.infer<typeof llmOutputSchema>;

const KNOWN_MODELS = new Set(MODELS.map((m) => m.id));

/** Null or unknown values keep the form default and are flagged as inferred. */
export function toFormLines(out: LlmOutput): FormLine[] {
  return out.lines.map((l) => {
    const line: Record<string, unknown> = { ...newLine(), label: l.label };
    const inferred = new Set<string>(l.inferred.filter((f) => (INFERABLE as readonly string[]).includes(f)));
    for (const f of INFERABLE) {
      const v = l[f];
      if (v === null || (f === "modelId" && !KNOWN_MODELS.has(v as string))) {
        inferred.add(f);
        continue;
      }
      line[f] = v;
    }
    line.inferred = [...inferred];
    return line as FormLine;
  });
}

export type IntakeResult =
  | { ok: true; lines: FormLine[] }
  | { ok: false; reason: "not_json" | "bad_shape" | "out_of_range" };

/** Turns raw model text into validated form lines. Never throws. */
export function parseIntake(text: string): IntakeResult {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return { ok: false, reason: "not_json" };
  let raw: unknown;
  try {
    raw = JSON.parse(text.slice(start, end + 1));
  } catch {
    return { ok: false, reason: "not_json" };
  }
  const parsed = llmOutputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "bad_shape" };
  const lines = toFormLines(parsed.data);
  if (!workloadSchema.safeParse(lines).success) return { ok: false, reason: "out_of_range" };
  return { ok: true, lines };
}