export type Provider =
  | "openai" | "anthropic" | "google" | "mistral" | "deepseek" | "open-weight";
export type TaskType =
  | "chat" | "classification" | "summarisation" | "code" | "rag" | "agentic";
export type Quality = "frontier" | "good_enough" | "cheapest";
export type ModelClass = "flagship" | "mid" | "small";
export type Tier = 1 | 2 | 3; // 1 = frontier, 2 = strong, 3 = basic but adequate

/** USD per 1M tokens. null = not offered. */
export interface Rates {
  input: number;
  output: number;
  cacheRead: number | null;
  cacheWrite: number | null;
}

export interface ModelPricing {
  id: string;
  provider: Provider;
  name: string;
  class: ModelClass;
  /** false = selectable as a current model, but never recommended
   *  (e.g. enterprise-only pricing a visitor can't just sign up for). Default true. */
  recommendable?: boolean;
  standard: Rates;
  batch: Rates | null;
  /** Optional price band for long prompts (e.g. Haiku above 100K tokens). */
  longPrompt?: { aboveTokens: number; standard: Rates; batch: Rates | null };
}

export interface WorkloadLine {
  id: string;
  label: string;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  task: TaskType;
  quality: Quality;
  repeatedPrefixShare: number; // 0..1
  batchableShare: number; // 0..1
}

export type LeverName = "model" | "caching" | "batch" | "committed";

export interface ModelOption {
  modelId: string;
  name: string;
  tier: Tier;
  monthlyCost: number;
  isCurrent: boolean;
  tradeoff: string;
}

export interface LineResult {
  lineId: string;
  label: string;
  currentModelName: string;
  currentCost: number;
  optimizedCost: number;
  monthlySavings: number;
  levers: Record<LeverName, number>;
  recommendation: {
    kind: "keep" | "downgrade" | "routing";
    segments: { modelId: string; name: string; share: number }[];
    reason: string;
    /** Shown next to any change. null only when the current model is kept. */
    caution: string | null;
  };
  topOptions: ModelOption[];
}