import { MODELS } from "@/data/models";

export const MAX_OUTPUT_TOKENS = 900;
const TIMEOUT_MS = 45_000;
const MAX_RETRIES = 2;

export interface LlmResult { text: string; inputTokens: number; outputTokens: number }

export function costUsd(inputTokens: number, outputTokens: number): number {
  const rates = MODELS.find((m) => m.id === process.env.LLM_PRICING_ID)?.standard;
  if (!rates) throw new Error("LLM_PRICING_ID does not match a model in models.ts");
  return (inputTokens * rates.input + outputTokens * rates.output) / 1_000_000;
}

async function failIfBad(res: Response): Promise<void> {
  if (res.ok) return;
  const body = (await res.text()).slice(0, 300);
  throw new Error(`LLM HTTP ${res.status}: ${body}`);
}

async function fetchWithRetry(
  url: string,
  options: RequestInit,
): Promise<Response> {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const res = await fetchWithRetry(url, options);

    // Success: return immediately
    if (res.ok) return res;

    // Retry only temporary server errors
    const retryable = [408, 429, 500, 502, 503, 504]
      .includes(res.status);

    if (!retryable || attempt === MAX_RETRIES) {
      return res;
    }

    // Exponential backoff: 1 second, then 2 seconds
    const delay = 1000 * Math.pow(2, attempt);

    console.log(
      `Gemini returned ${res.status}. Retrying in ${delay}ms...`
    );

    await res.body?.cancel();

    await new Promise((resolve) =>
      setTimeout(resolve, delay)
    );
  }

  throw new Error("Gemini request failed after retries");
}


// OpenAI-compatible chat completions (used by OpenAI and OpenRouter)
async function chatCompletions(
  url: string, key: string, model: string, system: string, user: string,
  signal: AbortSignal, tokenParam: "max_tokens" | "max_completion_tokens",
): Promise<LlmResult> {
  const res = await fetchWithRetry(url, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      [tokenParam]: MAX_OUTPUT_TOKENS,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
    }),
    signal,
  });
  await failIfBad(res);
  const data = await res.json();
  return {
    text: data.choices?.[0]?.message?.content ?? "",
    inputTokens: data.usage?.prompt_tokens ?? 0,
    outputTokens: data.usage?.completion_tokens ?? 0,
  };
}

export async function callLlm(system: string, user: string): Promise<LlmResult> {
  const { LLM_PROVIDER: provider, LLM_API_KEY: key, LLM_MODEL: model } = process.env;
  if (!provider || !key || !model) throw new Error("LLM is not configured");
  const signal = AbortSignal.timeout(TIMEOUT_MS);

  if (provider === "openrouter")
    return chatCompletions("https://openrouter.ai/api/v1/chat/completions", key, model, system, user, signal, "max_tokens");

  if (provider === "openai")
    return chatCompletions("https://api.openai.com/v1/chat/completions", key, model, system, user, signal, "max_completion_tokens");

  if (provider === "anthropic") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model, max_tokens: MAX_OUTPUT_TOKENS, system, messages: [{ role: "user", content: user }] }),
      signal,
    });
    await failIfBad(res);
    const data = await res.json();
    const text = (data.content ?? [])
      .filter((b: { type: string }) => b.type === "text")
      .map((b: { text: string }) => b.text)
      .join("");
    return { text, inputTokens: data.usage?.input_tokens ?? 0, outputTokens: data.usage?.output_tokens ?? 0 };
  }

  if (provider === "gemini") {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: user }] }],
          generationConfig: { maxOutputTokens: MAX_OUTPUT_TOKENS, temperature: 0, responseMimeType: "application/json" },
        }),
        signal,
      },
    );
    await failIfBad(res);
    const data = await res.json();
    const text = (data.candidates?.[0]?.content?.parts ?? [])
      .map((p: { text?: string }) => p.text ?? "")
      .join("");
    const u = data.usageMetadata ?? {};
    return {
      text,
      inputTokens: u.promptTokenCount ?? 0,
      outputTokens: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0),
    };
  }

  throw new Error("Unknown LLM_PROVIDER");
}