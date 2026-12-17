"use client";

import { useState } from "react";
import type { FormLine } from "@/lib/form/schema";

const MAX = 1500;

export default function PlainEnglishBox({ onExtract }: { onExtract: (lines: FormLine[]) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function run() {
    setBusy(true);
    setMessage(null);
    setDone(false);
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(20_000),
      });
      const data = await res.json();
      if (data.ok) {
        onExtract(data.lines);
        setDone(true);
      } else {
        setMessage(data.message ?? "The AI helper isn't available. Please fill in the form below.");
      }
    } catch {
      setMessage("The AI helper isn't available right now. Please fill in the form below.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="ai-heading" className="space-y-3 rounded-lg border border-indigo-200 bg-indigo-50 p-4">
      <h2 id="ai-heading" className="text-lg font-semibold text-gray-900">
        Or just describe it in your own words
      </h2>
      <label htmlFor="ai-text" className="sr-only">Describe your LLM workload</label>
      <textarea
        id="ai-text" rows={4} maxLength={MAX} value={text} onChange={(e) => setText(e.target.value)}
        placeholder="We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."
        className="w-full rounded-md border border-gray-300 bg-white p-3 text-sm text-gray-900 focus:outline-2 focus:outline-indigo-600"
      />
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={run} disabled={busy || text.trim().length < 10}
          className="rounded-md bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50">
          {busy ? "Reading…" : "Fill in the form for me"}
        </button>
        <span className="text-xs text-gray-700">{text.length}/{MAX}</span>
      </div>
             <p className="text-xs text-gray-700">
        Your text is sent to an AI model (Google&apos;s Gemma, via OpenRouter&apos;s free tier) to fill the
        form. Free tiers may log or reuse inputs, so don&apos;t include secrets or personal data.
      </p>
      {message && <p role="alert" className="rounded-md bg-amber-100 p-3 text-sm text-amber-950">{message}</p>}
      {done && (
        <p role="status" className="rounded-md bg-green-100 p-3 text-sm text-green-950">
          Done. Fields marked <strong>inferred</strong> are guesses: please check them before calculating.
        </p>
      )}
    </section>
  );
}