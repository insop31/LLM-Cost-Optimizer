import type { ModelPricing } from "../lib/engine/types";

// Every number traces to PRICING_SOURCES.md. USD per 1M tokens.
// "class" is a PROVISIONAL placeholder for quality tier; MODEL_TIERS.md is the real source.
// Where a provider lists no cache-write surcharge, cacheWrite equals the input price.
export const MODELS: ModelPricing[] = [
  // ---- OpenAI (cache write = 30m tier) ----
  { id: "gpt-6.3-astra", provider: "openai", name: "GPT-6.3 Astra", class: "flagship",
    standard: { input: 8, output: 40, cacheRead: 0.4, cacheWrite: 10 },
    batch: { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 } },
  { id: "gpt-6.2-sol", provider: "openai", name: "GPT-6.2 Sol", class: "mid",
    standard: { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
    batch: { input: 1, output: 5, cacheRead: 0.05, cacheWrite: 1.25 } },
  { id: "gpt-6.1-terra", provider: "openai", name: "GPT-6.1 Terra", class: "mid",
    standard: { input: 1, output: 5, cacheRead: 0.05, cacheWrite: 1.25 },
    batch: { input: 0.5, output: 2.5, cacheRead: 0.025, cacheWrite: 0.625 } },
  { id: "gpt-6-luna", provider: "openai", name: "GPT-6 Luna", class: "small",
    standard: { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
    batch: { input: 0.05, output: 0.25, cacheRead: 0.005, cacheWrite: 0.0625 } },

  // ---- Anthropic ----
  { id: "fable-5.2", provider: "anthropic", name: "Claude Fable 5.2", class: "flagship",
    standard: { input: 8, output: 40, cacheRead: 0.2, cacheWrite: 10 },
    batch: { input: 4, output: 20, cacheRead: 0.1, cacheWrite: 5 } },
  { id: "opus-5.5", provider: "anthropic", name: "Claude Opus 5.5", class: "flagship",
    standard: { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
    batch: { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 } },
  { id: "sonnet-5.5", provider: "anthropic", name: "Claude Sonnet 5.5", class: "mid",
    standard: { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
    batch: { input: 1, output: 5, cacheRead: 0.05, cacheWrite: 1.25 } },
  { id: "haiku-5.5", provider: "anthropic", name: "Claude Haiku 5.5", class: "small",
    standard: { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
    batch: { input: 0.05, output: 0.25, cacheRead: 0.005, cacheWrite: 0.0625 },
    longPrompt: {
      aboveTokens: 100_000,
      standard: { input: 0.5, output: 2.5, cacheRead: 0.05, cacheWrite: 0.625 },
      batch: { input: 0.25, output: 1.25, cacheRead: 0.025, cacheWrite: 0.3125 },
    } },

  // ---- Google Gemini (cache write = input price; explicit storage fees NOT modelled) ----
  { id: "gemini-4-carbon", provider: "google", name: "Gemini 4 Carbon", class: "flagship",
    standard: { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 4 },
    batch: { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2 } },
  { id: "gemini-4-neon", provider: "google", name: "Gemini 4 Neon", class: "mid",
    standard: { input: 3, output: 15, cacheRead: 0.15, cacheWrite: 3 },
    batch: { input: 1.5, output: 7.5, cacheRead: 0.075, cacheWrite: 1.5 } },
  { id: "gemini-4-hydrogen", provider: "google", name: "Gemini 4 Hydrogen", class: "mid",
    standard: { input: 1.5, output: 7.5, cacheRead: 0.075, cacheWrite: 1.5 },
    batch: { input: 0.75, output: 3.75, cacheRead: 0.0375, cacheWrite: 0.75 } },
  // Preview model, prices apply to prompts up to 200K tokens only.
  { id: "gemini-3.1-pro", provider: "google", name: "Gemini 3.1 Pro (Preview)", class: "mid",
    standard: { input: 2, output: 12, cacheRead: 0.2, cacheWrite: 2 },
    batch: { input: 1, output: 6, cacheRead: 0.2, cacheWrite: 1 } },
  // Listed price is valid THROUGH 2026-12-31 only. Review or remove after that date.
  { id: "gemini-3.8-flash", provider: "google", name: "Gemini 3.8 Flash", class: "mid",
    standard: { input: 0.75, output: 3.75, cacheRead: 0.075, cacheWrite: 0.75 },
    batch: { input: 0.375, output: 1.875, cacheRead: 0.0375, cacheWrite: 0.375 } },
  { id: "gemini-3.5-flash-lite", provider: "google", name: "Gemini 3.5 Flash-Lite", class: "small",
    standard: { input: 0.3, output: 2.5, cacheRead: 0.03, cacheWrite: 0.3 },
    batch: { input: 0.15, output: 1.25, cacheRead: 0.015, cacheWrite: 0.15 } },
  { id: "gemini-2.5-flash-lite", provider: "google", name: "Gemini 2.5 Flash-Lite", class: "small",
    standard: { input: 0.1, output: 0.4, cacheRead: 0.01, cacheWrite: 0.1 },
    batch: { input: 0.05, output: 0.2, cacheRead: 0.005, cacheWrite: 0.05 } },

  // ---- Mistral (Large 4 has cache read only; the other models have no caching) ----
  { id: "mistral-large-4", provider: "mistral", name: "Mistral Large 4", class: "flagship",
    standard: { input: 0.7, output: 2.1, cacheRead: 0.07, cacheWrite: null },
    batch: { input: 0.35, output: 1.05, cacheRead: 0.035, cacheWrite: null } },
  { id: "mistral-small-4", provider: "mistral", name: "Mistral Small 4", class: "mid",
    standard: { input: 0.15, output: 0.6, cacheRead: null, cacheWrite: null },
    batch: { input: 0.075, output: 0.3, cacheRead: null, cacheWrite: null } },
  { id: "ministral-3-14b", provider: "mistral", name: "Ministral 3 (14B)", class: "small",
    standard: { input: 0.2, output: 0.2, cacheRead: null, cacheWrite: null },
    batch: { input: 0.1, output: 0.1, cacheRead: null, cacheWrite: null } },
  { id: "ministral-3-8b", provider: "mistral", name: "Ministral 3 (8B)", class: "small",
    standard: { input: 0.15, output: 0.15, cacheRead: null, cacheWrite: null },
    batch: { input: 0.075, output: 0.075, cacheRead: null, cacheWrite: null } },

  // ---- DeepSeek ("batch" = off-peak 50% pricing; DeepSeek has no dedicated batch API) ----
  { id: "deepseek-v4-pro", provider: "deepseek", name: "DeepSeek V4 Pro", class: "flagship",
    standard: { input: 1.32, output: 3.96, cacheRead: 0.044, cacheWrite: 1.32 },
    batch: { input: 0.66, output: 1.98, cacheRead: 0.022, cacheWrite: 0.66 } },
  { id: "deepseek-v4.1-flash", provider: "deepseek", name: "DeepSeek V4.1 Flash", class: "small",
    standard: { input: 0.3, output: 1.2, cacheRead: 0.006, cacheWrite: 0.3 },
    batch: { input: 0.15, output: 0.6, cacheRead: 0.003, cacheWrite: 0.15 } },

  // ---- Open-weight: Llama on Groq (listed as Enterprise-only, sales quote required) ----
  // Batch discount does not stack with caching: batch cache read equals the batch input price.
  { id: "llama-3.3-70b", provider: "open-weight", name: "Llama 3.3 70B (Groq)", class: "mid",
    recommendable: false, // Enterprise-only on Groq; see PRICING_SOURCES.md
    standard: { input: 0.59, output: 0.79, cacheRead: 0.295, cacheWrite: 0.59 },
    batch: { input: 0.295, output: 0.395, cacheRead: 0.295, cacheWrite: 0.295 } },
  { id: "llama-3.1-8b", provider: "open-weight", name: "Llama 3.1 8B Instant (Groq)", class: "small",
    recommendable: false, // Enterprise-only on Groq; see PRICING_SOURCES.md
    standard: { input: 0.05, output: 0.08, cacheRead: 0.025, cacheWrite: 0.05 },
    batch: { input: 0.025, output: 0.04, cacheRead: 0.025, cacheWrite: 0.025 } },
];