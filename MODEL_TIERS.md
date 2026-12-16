# Model Tiers

## What a tier means
- **Tier 1 (frontier):** best available quality; use when errors are costly or the task is hard.
- **Tier 2 (strong):** close to frontier on most work; fine for most production tasks.
- **Tier 3 (adequate):** small, cheap models; fine for simple, well-specified tasks.

## How the engine uses tiers
- Quality requirement sets the lowest acceptable tier: "must stay frontier" = tier 1, "good enough" = up to tier 2, "cheapest that works" = up to tier 3.
- Task cap (see judgment 1): code, RAG and agentic work never go below tier 2.
- Default placement by model class: flagship = 1, mid = 2, small = 3 (small models are excluded from agentic). Per-model overrides apply where evidence differs.
- Enterprise-only models (Groq Llama) can be chosen as a "current model" but are never recommended, because a visitor cannot simply sign up for them.

## Where I used judgment

### 1. Code, RAG and agentic tasks are capped at tier 2
- **Agentic (well supported):** Anthropic says Sonnet 5.5 and Opus 5.5 remain better choices than Haiku 5.5 for complex agentic coding — https://www.anthropic.com/claude-haiku-5-5
- Terminal-Bench 4.0: Sonnet 5.5 70.6% (https://www.anthropic.com/claude-sonnet-5-5) vs Haiku 5.5 39.2% vs GPT-6 Luna 16.4% — https://thenewstack.io/?p=22839616 (company-reported figures).
- **Code (partly supported):** Haiku 5.5 is competitive on some suites (e.g. FrontierCode at matched effort) but trails on SWE-Bench Pro (64.8 vs 81.3) — https://apidog.com/blog/claude-haiku-5-5-benchmarks/ (secondary summary of Anthropic's system card; verify against https://www-cdn.anthropic.com/e1080d6bf5ae2018ea3c2f414064be03232f5be5/Claude%20Haiku%205.5%20System%20Card.pdf, section 8). The cap is deliberately conservative.
- **RAG:** no benchmark found yet. [TODO: add a source or relax to tier 3.]

### 2. Benchmarks are a guide, not a guarantee
Vendor-reported scores, and the harness used, can move results by 10-30 points (https://arxiv.org/pdf/2612.00693). Every recommendation therefore carries a "test on your own prompts" caution.

### 3. Enterprise-only models are not recommended
Groq's Llama 3.1 8B and 3.3 70B list "sales quote required" pricing (see PRICING_SOURCES.md).

## Tier rule
Anchor: Artificial Analysis Intelligence Index v5.x (independent, cross-provider).
- Tier 1: within about 10% of the best model (best ≈ 64.8, so ≥ 58).
- Tier 2: index ≥ 40.
- Tier 3: below 40.
This threshold is a judgment call. Where a task-specific benchmark (Terminal-Bench, GDPval-AA) disagrees with the overall index, the per-task row says so.
Version note: Terminal-Bench 4.0 (Anthropic, DeepSeek, Mistral) and 4.1 (OpenAI, Google) are different versions and are not strictly comparable. Index versions v5.0.1 and v5.0.2 differ slightly.


## Placements 
| Model | Tier | Source / note |
|---|---|---|
| Claude Fable 5.2, Opus 5.5 | 1 | Anthropic positions Opus 5.5 for hard agent work: https://www.anthropic.com/claude-sonnet-5-5 |
| Claude Sonnet 5.5 | 2 | 70.6% Terminal-Bench 4.0: https://www.anthropic.com/claude-sonnet-5-5 |
| Claude Haiku 5.5 | 3 (not agentic) | https://www.anthropic.com/claude-haiku-5-5 ; judgment for chat/classification/summarisation: no direct benchmark checked |
| GPT-6 Luna | 3 (not agentic) | 16.4% Terminal-Bench 4.0: https://thenewstack.io/?p=22839616 |
| GPT-6.3 Astra | 1 | AA index 64.0; Terminal-Bench 4.1 67.3% (OpenAI-reported): https://www.openai.com/index/introducing-gpt-6-3-astra/ |
| GPT-6.2 Sol | 2 | AA index 57 in Google's comparison table (vendor-compiled), just under the tier-1 line: https://deepmind.google/en/models/gemini/flash/ |
| GPT-6.1 Terra | 2 | AA index 51 vs Astra 64: https://artificialanalysis.ai/models/comparisons/gpt-6-3-astra-vs-gpt-6-1-terra |
| GPT-6 Luna | 3 (not agentic) | Terminal-Bench 4.0 16.4% (company-reported): https://thenewstack.io/?p=22839616 |
| Claude Fable 5.2 | 1 | AA index 64.8 (as listed on OpenAI's page): https://www.openai.com/index/introducing-gpt-6-3-astra/ |
| Claude Opus 5.5 | 1 | AA index 59.1 (same page) |
| Claude Sonnet 5.5 | 2 | Terminal-Bench 4.0 70.6% (above Opus's 66.4% at xhigh) but Opus led the other benchmarks in the same comparison: https://levelup.gitconnected.com/sonnet-5-5-beat-opus-on-anthropics-coding-test-opus-won-all-7-other-rows-d0285cff2915 ; no AA index found. JUDGMENT. |
| Claude Haiku 5.5 | 3 | Terminal-Bench 4.0 39.2%: https://www.anthropic.com/claude-haiku-5-5 |
| Gemini 4 Carbon | 1 | Leads AA Intelligence Index v5 per Artificial Analysis (quoted via LinkedIn post, so verify on artificialanalysis.ai) |
| Gemini 4 Neon | 1 | AA index 61 (v5.0.1): https://deepmind.google/en/models/gemini/flash/ ; positioned between Carbon and Hydrogen: https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-neon/ |
| Gemini 4 Hydrogen | 2 | Google positions it for fast everyday execution (same blog); no index score found. JUDGMENT. |
| Gemini 3.1 Pro, 3.8 Flash, 3.5 Flash-Lite, 2.5 Flash-Lite | class default (2, 2, 3, 3) | No current benchmark found as of 2026-12-16. JUDGMENT. |
| Mistral Large 4 | 3 | AA index 26: https://artificialanalysis.ai/models/comparisons/mistral-large-4-vs-mistral-small-4 ; Terminal-Bench 4.0 41%: https://mistral.ai/news/mistral-large-4-oss/ |
| Mistral Small 4 | 3 | AA index 4 (same page) |
| Ministral 3 (14B), (8B) | 3 (class default) | Not scored on the AA index; no benchmark found. JUDGMENT. |
| DeepSeek V4 Pro (0813) | 3 | AA index 36, Terminal-Bench 4.0 14%: https://artificialanalysis.ai/models/comparisons/deepseek-v4-1-flash-1017-vs-deepseek-v4-pro |
| DeepSeek V4.1 Flash | 2 for chat, classification, summarisation; 3 for code, RAG, agentic | AA index 45 (same page); GDPval-AA v2.1 1746 vs Haiku 5.5's 1620 (https://apidog.com/blog/claude-haiku-5-5-benchmarks/); but Terminal-Bench 4.0 only 34%. JUDGMENT: split by task. |
| Llama 3.3 70B, 3.1 8B (Groq) | n/a | Never recommended: enterprise-only pricing (see PRICING_SOURCES.md). |
