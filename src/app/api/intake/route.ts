import { NextResponse } from "next/server";
import { MAX_INPUT_CHARS, buildSystemPrompt, wrapUserText } from "@/lib/intake/prompt";
import { MAX_OUTPUT_TOKENS, callLlm, costUsd } from "@/lib/intake/llm";
import { parseIntake } from "@/lib/intake/parse";
import { rateLimit, recordSpend, spendAllowed } from "@/lib/server/guards";



const MANUAL = "Please fill in the form below instead.";
const fail = (status: number, message: string, headers?: Record<string, string>) =>
  NextResponse.json({ ok: false, message: `${message} ${MANUAL}` }, { status, headers });

export async function POST(req: Request) {
  // 1. Input checks (before anything costs money)
  const raw = await req.text();
  if (raw.length > 8_000) return fail(413, "That request is too large.");
  let text = "";
  try {
    text = String(JSON.parse(raw).text ?? "").trim();
  } catch {
    return fail(400, "That request could not be read.");
  }
  if (text.length < 10) return fail(400, "Please describe your workload in a sentence or two.");
  if (text.length > MAX_INPUT_CHARS)
    return fail(400, `Please keep the description under ${MAX_INPUT_CHARS} characters.`);

  // 2. Per-IP rate limits
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const burst = rateLimit(`intake:burst:${ip}`, 5, 10 * 60_000);
  const daily = rateLimit(`intake:day:${ip}`, 20, 24 * 60 * 60_000);
  if (!burst.ok || !daily.ok) {
    const wait = Math.max(burst.retryAfterSec, daily.retryAfterSec);
    return fail(429, "You've reached the limit for the AI helper. Try again later.", {
      "Retry-After": String(wait),
    });
  }

  // 3. Daily spend cap (fails closed if misconfigured)
  const system = buildSystemPrompt();
  let worstCase: number;
  try {
    worstCase = costUsd(Math.ceil((system.length + text.length) / 3), MAX_OUTPUT_TOKENS);
  } catch (e) {
    console.error("intake config error:", e instanceof Error ? e.message : e);
    return fail(503, "The AI helper is unavailable right now.");
  }
  const cap = Number(process.env.DAILY_SPEND_CAP_USD ?? "1");
  if (!spendAllowed(cap, worstCase))
    return fail(503, "The AI helper has reached its daily limit.");

  // 4. Call the model, then validate its output in code
  try {
    const res = await callLlm(system, wrapUserText(text));
    const hasUsage = res.inputTokens + res.outputTokens > 0;
    recordSpend(hasUsage ? costUsd(res.inputTokens, res.outputTokens) : worstCase);

    const parsed = parseIntake(res.text);
    if (!parsed.ok) {
      console.error("intake output rejected:", parsed.reason);
      return fail(502, "The AI helper returned something we couldn't use.");
    }
    return NextResponse.json({ ok: true, lines: parsed.lines });
  } catch (e) {
    console.error("intake call failed:", e instanceof Error ? e.message : e);
    return fail(502, "The AI helper didn't respond in time.");
  }
}