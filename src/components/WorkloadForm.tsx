"use client";

import { useEffect, useState } from "react";
import PlainEnglishBox from "./PlainEnglishBox";
import { MODELS } from "@/data/models";
import { analyzeWorkload } from "@/lib/engine/engine";
import {
  newLine, workloadSchema, TASKS, QUALITIES, TASK_LABELS, QUALITY_LABELS,
  type FormLine,
} from "@/lib/form/schema";
import { clearLines, loadLines, saveLines } from "@/lib/form/storage";

const PROVIDER_LABELS: Record<string, string> = {
  openai: "OpenAI", anthropic: "Anthropic", google: "Google", mistral: "Mistral",
  deepseek: "DeepSeek", "open-weight": "Open-weight (Groq)",
};

const usd = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: Math.abs(n) < 10 ? 2 : 0,
  }).format(n);

const inputClass =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-2 focus:outline-indigo-600";

function Field({ id, label, hint, inferred, children }: {
  id: string; label: string; hint?: string; inferred?: boolean; children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 flex items-center gap-2 text-sm font-medium text-gray-800">
        {label}
                {inferred && (
          <span
            title="Guessed by the AI: please check"
            className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-normal text-amber-900"
          >
            inferred<span className="sr-only">: please check</span>
          </span>
        )}
       
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );
}

function NumberField({ id, label, value, onChange, max, step = 1, hint, inferred }: {
  id: string; label: string; value: number; onChange: (n: number) => void;
  max?: number; step?: number; hint?: string; inferred?: boolean;
}) {
  return (
    <Field id={id} label={label} hint={hint} inferred={inferred}>
      <input
        id={id} type="number" inputMode="decimal" min={0} max={max} step={step}
        className={inputClass} value={Number.isFinite(value) ? value : ""}
        onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))}
      />
    </Field>
  );
}

export default function WorkloadForm() {
  // This component only renders in the browser, so reading storage here is safe.
  const [lines, setLines] = useState<FormLine[]>(() => loadLines() ?? [newLine()]);
  const [errors, setErrors] = useState<string[]>([]);
  const [summary, setSummary] = useState<ReturnType<typeof analyzeWorkload> | null>(null);

  useEffect(() => saveLines(lines), [lines]);

  const update = (id: string, patch: Partial<FormLine>) =>
    setLines((ls) =>
      ls.map((l) => {
        if (l.id !== id) return l;
        // Once the user edits a field, it is no longer "inferred".
        const touched = Object.keys(patch);
        const inferred = l.inferred?.filter((f) => !touched.includes(f));
        return { ...l, ...patch, inferred };
      }),
    );

  function calculate() {
    const parsed = workloadSchema.safeParse(lines);
    const problems: string[] = [];
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const idx = typeof issue.path[0] === "number" ? issue.path[0] + 1 : 0;
        problems.push(`Line ${idx}: ${String(issue.path[1] ?? "value")} is out of range.`);
      }
    }
    lines.forEach((l, i) => {
      if (l.requestsPerMonth <= 0) problems.push(`Line ${i + 1}: requests per month must be above 0.`);
      if (l.avgInputTokens + l.avgOutputTokens <= 0)
        problems.push(`Line ${i + 1}: enter input or output tokens.`);
    });
    setErrors(problems);
    setSummary(problems.length ? null : analyzeWorkload(lines, MODELS));
  }

  const providers = Object.keys(PROVIDER_LABELS);

  return (
    <section aria-labelledby="form-heading" className="space-y-6">
      <h2 id="form-heading" className="text-xl font-semibold text-gray-900">Your workload</h2>
        <PlainEnglishBox
        onExtract={(extracted) => { setLines(extracted); setSummary(null); setErrors([]); }}
      />

      {lines.map((line, i) => {
        const p = `line-${line.id}`;
        const isInferred = (f: string) => line.inferred?.includes(f) ?? false;
        return (
          <fieldset key={line.id} className="space-y-4 rounded-lg border border-gray-300 bg-gray-50 p-4">
            <legend className="px-2 text-sm font-semibold text-gray-900">Line {i + 1}</legend>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field id={`${p}-label`} label="Name (optional)" hint="e.g. Support chatbot">
                <input id={`${p}-label`} className={inputClass} maxLength={80} value={line.label}
                  onChange={(e) => update(line.id, { label: e.target.value })} />
              </Field>
              <Field id={`${p}-model`} label="Current model" inferred={isInferred("modelId")} hint={isInferred("modelId")? "Pick the model you actually use. This sets your baseline.": undefined}>
                <select id={`${p}-model`} className={inputClass} value={line.modelId}
                  onChange={(e) => update(line.id, { modelId: e.target.value })}>
                  {providers.map((prov) => (
                    <optgroup key={prov} label={PROVIDER_LABELS[prov]}>
                      {MODELS.filter((m) => m.provider === prov).map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <NumberField id={`${p}-req`} label="Requests per month" value={line.requestsPerMonth}
                inferred={isInferred("requestsPerMonth")}
                onChange={(n) => update(line.id, { requestsPerMonth: n })} />
              <NumberField id={`${p}-in`} label="Avg input tokens" value={line.avgInputTokens}
                hint="About 750 words = 1,000 tokens" inferred={isInferred("avgInputTokens")}
                onChange={(n) => update(line.id, { avgInputTokens: n })} />
              <NumberField id={`${p}-out`} label="Avg output tokens" value={line.avgOutputTokens}
                inferred={isInferred("avgOutputTokens")}
                onChange={(n) => update(line.id, { avgOutputTokens: n })} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field id={`${p}-task`} label="Task type" inferred={isInferred("task")}>
                <select id={`${p}-task`} className={inputClass} value={line.task}
                  onChange={(e) => update(line.id, { task: e.target.value as FormLine["task"] })}>
                  {TASKS.map((t) => <option key={t} value={t}>{TASK_LABELS[t]}</option>)}
                </select>
              </Field>
              <Field id={`${p}-quality`} label="Quality requirement" inferred={isInferred("quality")}>
                <select id={`${p}-quality`} className={inputClass} value={line.quality}
                  onChange={(e) => update(line.id, { quality: e.target.value as FormLine["quality"] })}>
                  {QUALITIES.map((q) => <option key={q} value={q}>{QUALITY_LABELS[q]}</option>)}
                </select>
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField id={`${p}-prefix`} label="Repeated prefix (% of input)" max={100}
                value={Math.round(line.repeatedPrefixShare * 100)}
                hint="System prompt or shared context sent with every request"
                inferred={isInferred("repeatedPrefixShare")}
                onChange={(n) => update(line.id, { repeatedPrefixShare: Math.min(100, n) / 100 })} />
              <NumberField id={`${p}-batch`} label="Can wait 24h (% of requests)" max={100}
                value={Math.round(line.batchableShare * 100)}
                hint="Jobs that don't need an instant answer"
                inferred={isInferred("batchableShare")}
                onChange={(n) => update(line.id, { batchableShare: Math.min(100, n) / 100 })} />
            </div>

            {lines.length > 1 && (
              <button type="button" onClick={() => setLines((ls) => ls.filter((l) => l.id !== line.id))}
                className="text-sm text-red-700 underline">
                Remove line {i + 1}
              </button>
            )}
          </fieldset>
        );
      })}

      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={lines.length >= 10}
          onClick={() => setLines((ls) => [...ls, newLine()])}
          className="rounded-md border border-gray-400 px-4 py-2 text-sm font-medium text-gray-900 hover:bg-gray-100 disabled:opacity-50">
          + Add another line
        </button>
        <button type="button" onClick={calculate}
          className="rounded-md bg-indigo-700 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-800">
          Calculate savings
        </button>
        <button type="button"
          onClick={() => { clearLines(); setLines([newLine()]); setSummary(null); setErrors([]); }}
          className="px-2 py-2 text-sm text-gray-700 underline">
          Reset
        </button>
      </div>

      {errors.length > 0 && (
        <ul role="alert" className="list-disc space-y-1 rounded-md bg-red-50 p-4 pl-8 text-sm text-red-900">
          {errors.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}

      {/* Temporary preview so you can see the engine working. Replaced by the real results page on Day 4. */}
      {summary && (
        <div aria-live="polite" className="space-y-3">
          <div className="grid gap-4 rounded-lg bg-indigo-50 p-4 sm:grid-cols-3">
            <div><p className="text-sm text-gray-700">Current monthly spend</p>
              <p className="text-2xl font-bold text-gray-900">{usd(summary.currentCost)}</p></div>
            <div><p className="text-sm text-gray-700">Optimised monthly spend</p>
              <p className="text-2xl font-bold text-gray-900">{usd(summary.optimizedCost)}</p></div>
            <div><p className="text-sm text-gray-700">Annual savings</p>
              <p className="text-2xl font-bold text-green-800">{usd(summary.annualSavings)}</p></div>
          </div>
          {summary.results.map((r, i) =>
            r.recommendation.caution ? (
              <p key={r.lineId} className="rounded-md bg-amber-50 p-3 text-sm text-amber-950">
                <strong>Line {i + 1}:</strong> {r.recommendation.reason} {r.recommendation.caution}
              </p>
            ) : null,
          )}
        </div>
      )}
    </section>
  );
}