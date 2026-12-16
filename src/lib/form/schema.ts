import { z } from "zod";

export const TASKS = [
  "chat", "classification", "summarisation", "code", "rag", "agentic",
] as const;
export const QUALITIES = ["frontier", "good_enough", "cheapest"] as const;

export const TASK_LABELS: Record<(typeof TASKS)[number], string> = {
  chat: "Chat",
  classification: "Classification / extraction",
  summarisation: "Summarisation",
  code: "Code generation",
  rag: "RAG / Q&A",
  agentic: "Agentic / multi-step",
};
export const QUALITY_LABELS: Record<(typeof QUALITIES)[number], string> = {
  frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest: "Cheapest that works",
};

export const workloadLineSchema = z.object({
  id: z.string().min(1),
  label: z.string().max(80),
  modelId: z.string().min(1),
  requestsPerMonth: z.number().min(0).max(1_000_000_000),
  avgInputTokens: z.number().min(0).max(2_000_000),
  avgOutputTokens: z.number().min(0).max(1_000_000),
  task: z.enum(TASKS),
  quality: z.enum(QUALITIES),
  repeatedPrefixShare: z.number().min(0).max(1),
  batchableShare: z.number().min(0).max(1),
  /** Names of fields the AI guessed. The UI marks these for review. */
  inferred: z.array(z.string()).optional(),
});

export const workloadSchema = z.array(workloadLineSchema).min(1).max(10);

export type FormLine = z.infer<typeof workloadLineSchema>;

export function newLine(over: Partial<FormLine> = {}): FormLine {
  return {
    id: crypto.randomUUID(),
    label: "",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 10000,
    avgInputTokens: 1000,
    avgOutputTokens: 300,
    task: "chat",
    quality: "good_enough",
    repeatedPrefixShare: 0,
    batchableShare: 0,
    ...over,
  };
}