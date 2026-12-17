## Day 1 — 2026-12-15
**Hours worked:** 4
**Shipped today:** Created the Next.js + TypeScript + Tailwind scaffold with Vitest and Zod. Added all required root Markdown stubs, the folder structure (engine, intake, data, tests) and a GitHub Actions CI workflow (lint, type-check, test) with a smoke test. Pushed to public GitHub repo, CI green, first Vercel deploy live.Completed PRICING_SOURCES.md for all six required providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek and one open-weight model on a hosted provider), with official URLs, check dates, standard and batch prices, and cache pricing where it exists. Sent interview requests to 5 people.
**Learned:** Vitest's latest version needs a newer @types/node than the Next.js scaffold installs, so I upgraded @types/node to 22 instead of using --force. Newer Next.js generates its LayoutProps type at build time, so CI failed on a clean machine until the type-check script ran `next typegen` first. Providers price caching differently: OpenAI and Anthropic charge extra to write to the cache and less to read it, so caching has a break-even point, while some Mistral models list no caching at all, so the engine must store "no caching" as null instead of 0. Anthropic's Haiku has a second price band for prompts over 100K tokens. Batch pricing was exactly 50% of standard for the providers I checked, but I'll store full price tables instead of computing it.
**Stuck on:** Dependency conflict (fixed), PowerShell vs bash commands on Windows (fixed), CI type-check failure (fixed). Anthropic's cache duration isn't stated on its pricing page, so I'll state my assumption in the engine docs.
**Tomorrow (Day 2):** Build the cost engine as deterministic code with no AI: current cost, downgrade, caching, batch, routing and the flat 20% committed discount, applied in a fixed order so levers aren't double-counted. Write the first tests (5+ on the engine, including one proving no double-counting). Then build the input form with multiple workload lines and persistence across reloads, and the plain-English AI box with Zod-validated output, review-and-edit of inferred fields, and a fallback to the manual form if the call fails.

**Assumptions:** Next.js chosen so UI, API routes and OG image generation live in one codebase. Engine assumes Standard speed and Short context for OpenAI, and the default cache write tier is 30m. Flagship, mid and smallest labels are provisional until MODEL_TIERS.md.

## Day 2- 2026-12-16
**Hours worked:** 5
**Shipped today:** Built the deterministic cost engine for current spend, model downgrade and routing, caching, batch pricing, and the flat 20% committed discount. The savings are calculated in a fixed order to avoid double-counting. Added 10 engine tests, including checks that the lever savings reconcile with total savings. Built a multi-line workload form with persistence across reloads. Added a plain-English intake flow with Zod validation, editable fields marked for review when inferred, and a fallback to the manual form when the AI request fails.

**Learned:** Caching savings depend on provider-specific cache pricing and the assumed hit rate. Sequentially calculating each lever against the remaining cost makes the savings add up cleanly.

**Stuck on:** The Gemini API returns 401 Unauthorized for the AI intake request, so the AI response is unavailable until the API key or authorization is fixed. The manual form remains available.

**Tomorrow (Day 3):** Fix the AI response and build the results page, chart, and database.

**Assumptions:** The engine uses provisional model quality tiers and task-based routing shares. Cache hit rate defaults to 90%; repeated-prefix and batchable shares are workload inputs. The AI helper has request and daily spend limits.

## Day 3- 2026-12-17

**Hours worked:** 3
**Shipped today:** Results page: headline numbers (current spend, optimised spend, annual savings), a verdict banner with three cases (Meterline promotion above $1,000/month, a neutral prompt in between, and an honest "already efficient" message under $50 with a price-drop signup), a per-line breakdown with reasons and cautions, the top three model options per line with price, quality tier and trade-off, and a lever chart. The chart is hand-built HTML/CSS instead of a chart library to keep the bundle small. Added "savings without Meterline's assumed 20%" so the sales discount isn't hidden. Fixed a wrong caution (it compared against tier 1 instead of the current model's tier) and a case where the AI intake didn't flag an ambiguous request count. [CONFIRM: tests added and passing; CI green.]
**Learned:** The engine's "model change" lever combines downgrade and routing, which are alternatives per line, so the chart splits them by each line's chosen recommendation. A same-tier switch can still be a real quality drop because tier bands are wide, so the caution wording says so. Small free models don't always follow prompt rules, so important flags may need a deterministic backup.
**Stuck on:** The actual price calculation and most suitable model selection criteria, lint warning from a leftover helper (fixed)
**Tomorrow:** Supabase storage for reports and leads, email capture after results with optional company/role/spend band, transactional email via Resend, abuse protection on the lead form, and server-side recomputation of every report.
