"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import SaveSection, { type ReportState } from "./SaveSection";
import type { WorkloadAnalysis } from "@/lib/engine/engine";
import { leverTotals, type LeverTotals } from "@/lib/engine/summary";
import type { LineResult } from "@/lib/engine/types";
import { pct, usd } from "@/lib/format";

const TIER_LABEL = { 1: "Tier 1 · Frontier", 2: "Tier 2 · Strong", 3: "Tier 3 · Basic" } as const;

const LEVER_ROWS: { key: keyof LeverTotals; label: string; color: string }[] = [
  { key: "downgrade", label: "Switch to a cheaper model", color: "bg-indigo-700" },
  { key: "routing", label: "Route easy requests to a small model", color: "bg-violet-700" },
  { key: "caching", label: "Prompt caching", color: "bg-sky-700" },
  { key: "batch", label: "Batch / off-peak pricing", color: "bg-teal-700" },
  { key: "committed", label: "Meterline committed capacity (assumed 20% off)", color: "bg-amber-600" },
];

function LeverChart({ totals }: { totals: LeverTotals }) {
  const max = Math.max(...LEVER_ROWS.map((r) => totals[r.key]), 0.0001);
  return (
    <section aria-labelledby="lever-heading" className="rounded-2xl border border-gray-200 bg-white p-6">
      <h3 id="lever-heading" className="text-lg font-semibold text-gray-900">
        Where the savings come from (per month)
      </h3>
      <ul className="mt-4 space-y-4">
        {LEVER_ROWS.map((row) => {
          const value = totals[row.key];
          const width = value > 0 ? Math.max(2, (value / max) * 100) : 0;
          return (
            <li key={row.key}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-gray-800">{row.label}</span>
                <span className="font-semibold tabular-nums text-gray-900">{usd(value)}</span>
              </div>
              <div className="mt-1 h-3 rounded-full bg-gray-100" aria-hidden="true">
                <div className={`h-3 rounded-full ${row.color}`} style={{ width: `${width}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-xs text-gray-700">
        Levers are applied in this order: model change, caching, batch, then Meterline&apos;s discount, so
        nothing is counted twice. Routing and switching are alternatives: each line uses whichever saves more.
      </p>
    </section>
  );
}

function recommendationHeadline(r: LineResult): string {
  const { kind, segments } = r.recommendation;
  if (kind === "keep") return `Keep ${r.currentModelName}`;
  if (kind === "downgrade") return `Switch to ${segments[0].name}`;
  return `Route ${pct(segments[1].share)} of requests to ${segments[1].name}, keep ${pct(segments[0].share)} on ${segments[0].name}`;
}

function LineCard({ r, index }: { r: LineResult; index: number }) {
  const title = r.label.trim() || `Line ${index + 1}`;
  return (
    <article className="space-y-4 rounded-2xl border border-gray-200 bg-white p-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        <p className="text-sm text-gray-700">
          {r.currentModelName}: <strong>{usd(r.currentCost)}</strong> → <strong>{usd(r.optimizedCost)}</strong> a month
        </p>
      </header>

      <div className="rounded-lg bg-indigo-50 p-4">
        <p className="font-semibold text-gray-900">
          {recommendationHeadline(r)}{" "}
          <span className="text-green-800">(saves {usd(r.monthlySavings)}/mo)</span>
        </p>
        <p className="mt-1 text-sm text-gray-800">{r.recommendation.reason}</p>
        {r.recommendation.caution && (
          <p className="mt-2 text-sm text-amber-900">{r.recommendation.caution}</p>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <caption className="sr-only">Top model options for {title}</caption>
          <thead>
            <tr className="border-b border-gray-300 text-gray-700">
              <th scope="col" className="py-2 pr-3 font-medium">Option</th>
              <th scope="col" className="py-2 pr-3 font-medium">Quality tier</th>
              <th scope="col" className="py-2 pr-3 font-medium">Est. cost / month</th>
              <th scope="col" className="py-2 font-medium">Trade-off</th>
            </tr>
          </thead>
          <tbody>
            {r.topOptions.map((o) => (
              <tr key={o.modelId} className="border-b border-gray-100 align-top">
                <th scope="row" className="py-2 pr-3 font-medium text-gray-900">
                  {o.name}
                  {o.isCurrent && <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-xs font-normal">current</span>}
                </th>
                <td className="py-2 pr-3 text-gray-800">{TIER_LABEL[o.tier]}</td>
                <td className="py-2 pr-3 tabular-nums text-gray-900">{usd(o.monthlyCost)}</td>
                <td className="py-2 text-gray-800">{o.tradeoff}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </article>
  );
}

function VerdictBanner({ analysis }: { analysis: WorkloadAnalysis }) {
  const { verdict, annualSavings, monthlySavings } = analysis;
  const allKeep = analysis.results.every((r) => r.recommendation.kind === "keep");

  if (verdict === "high") {
    return (
      <section aria-labelledby="verdict-heading" className="rounded-2xl bg-gray-900 p-6 text-white">
        <h3 id="verdict-heading" className="text-xl font-bold">
          Capture more of this {usd(annualSavings)} a year with Meterline
        </h3>
        <p className="mt-2 text-gray-100">
          At this volume, committed capacity and smart routing matter. Meterline sells committed-use API
          capacity at a discount and runs a gateway that sends each request to the cheapest model that can
          handle it. This estimate assumes a flat 20% discount.
        </p>
        <a href="#save-report" className="mt-4 inline-block rounded-md bg-white px-5 py-2 text-sm font-semibold text-gray-900">
          Talk to Meterline
        </a>
      </section>
    );
  }

  if (verdict === "low" || allKeep) {
    return (
      <section aria-labelledby="verdict-heading" className="rounded-2xl border border-gray-300 bg-gray-50 p-6">
        <h3 id="verdict-heading" className="text-xl font-bold text-gray-900">
          Your setup is already efficient
        </h3>
        <p className="mt-2 text-gray-800">
          We found about {usd(monthlySavings)} a month in savings. That is too small to justify a migration,
          and we won&apos;t invent savings to make the report look better. Prices change often, so we can
          tell you when a drop makes a switch worthwhile.
        </p>
        <a href="#save-report" className="mt-4 inline-block rounded-md bg-indigo-700 px-5 py-2 text-sm font-semibold text-white">
          Tell me when prices drop for my stack
        </a>
      </section>
    );
  }

  return (
    <section aria-labelledby="verdict-heading" className="rounded-2xl border border-indigo-200 bg-indigo-50 p-6">
      <h3 id="verdict-heading" className="text-xl font-bold text-gray-900">Worth a look</h3>
      <p className="mt-2 text-gray-800">
        These changes could save about {usd(annualSavings)} a year. Test each one on a sample of your own
        prompts first. Save the report to keep these numbers.
      </p>
      <a href="#save-report" className="mt-4 inline-block rounded-md bg-indigo-700 px-5 py-2 text-sm font-semibold text-white">
        Save this report
      </a>
    </section>
  );
}

 export default function ResultsView({
  analysis, report, publicMode = false,
}: { analysis: WorkloadAnalysis; report?: ReportState; publicMode?: boolean }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    headingRef.current?.focus();
    headingRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, []);

  const { currentCost, optimizedCost, monthlySavings, annualSavings, results } = analysis;
  const totals = leverTotals(results);
  const withoutMeterline = monthlySavings - totals.committed;
  const savedShare = currentCost > 0 ? monthlySavings / currentCost : 0;

  return (
    <div className="space-y-6" aria-live="polite">
      <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-gray-900 outline-none">
        Your results
      </h2>

      <section aria-label="Headline numbers" className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-gray-200 bg-white p-6">
          <p className="text-sm text-gray-700">You spend today</p>
          <p className="mt-1 text-3xl font-bold tabular-nums text-gray-900">{usd(currentCost)}</p>
          <p className="text-sm text-gray-700">per month</p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-6">
          <p className="text-sm text-gray-700">Optimised</p>
          <p className="mt-1 text-3xl font-bold tabular-nums text-gray-900">{usd(optimizedCost)}</p>
          <p className="text-sm text-gray-700">per month ({pct(savedShare)} less)</p>
        </div>
        <div className="rounded-2xl bg-green-800 p-6 text-white">
          <p className="text-sm text-green-50">You could save</p>
          <p className="mt-1 text-4xl font-bold tabular-nums">{usd(annualSavings)}</p>
          <p className="text-sm text-green-50">per year</p>
        </div>
      </section>
      <p className="text-sm text-gray-700">
        Without Meterline&apos;s assumed 20% discount, savings are {usd(withoutMeterline)} a month
        ({usd(withoutMeterline * 12)} a year).
      </p>

          {publicMode ? (
        <section aria-labelledby="growth-heading" className="rounded-2xl bg-indigo-700 p-6 text-white">
          <h3 id="growth-heading" className="text-xl font-bold">How much are you overpaying for LLM APIs?</h3>
          <p className="mt-2 text-indigo-50">Describe your own workload and get your numbers in a minute. It&apos;s free, and no login is needed.</p>
                   <Link href="/" className="mt-4 inline-block rounded-md bg-white px-5 py-2 text-sm font-semibold text-indigo-900">
            Check your own LLM bill
          </Link>
        </section>
      ) : (
        <VerdictBanner analysis={analysis} />
      )}
      <LeverChart totals={totals} />

      <div className="space-y-4">
        {results.map((r, i) => (
          <LineCard key={r.lineId} r={r} index={i} />
        ))}
      </div>

      {/* Day 4 replaces this with real email capture */}
            {!publicMode && (
        <SaveSection report={report ?? { status: "failed" }} verdict={analysis.verdict} />
      )}
    </div>
  );
}