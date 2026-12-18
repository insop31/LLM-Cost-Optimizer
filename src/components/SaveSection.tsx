"use client";

import { useState } from "react";
import { SPEND_BANDS } from "@/lib/leads/schema";

export type ReportState =
  | { status: "saving" }
  | { status: "saved"; id: string }
  | { status: "failed" };

type Verdict = "high" | "medium" | "low";

const inputClass =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-2 focus:outline-indigo-600";

function ShareLink({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}/r/${id}`;
  return (
    <div className="space-y-1">
      <label htmlFor="share-url" className="text-sm font-medium text-gray-800">Shareable link</label>
      <div className="flex gap-2">
        <input id="share-url" readOnly value={url} className={inputClass} onFocus={(e) => e.currentTarget.select()} />
        <button
          type="button"
          onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true)).catch(() => setCopied(false))}
          className="shrink-0 rounded-md border border-gray-400 px-4 py-2 text-sm font-medium text-gray-900 hover:bg-gray-100"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="text-xs text-gray-700">The shared version never shows your email or company name.</p>
    </div>
  );
}

function LeadForm({ reportId, verdict }: { reportId: string; verdict: Verdict }) {
  const alertOnly = verdict === "low";
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState("");
  const [wantsCall, setWantsCall] = useState(false);
  const [website, setWebsite] = useState(""); // honeypot
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          reportId,
          email,
          company: alertOnly ? undefined : company,
          role: alertOnly ? undefined : role,
          spendBand: !alertOnly && spendBand ? spendBand : undefined,
          wantsCall: verdict === "high" ? wantsCall : undefined,
          kind: alertOnly ? "price_alert" : "report",
          website,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const data = await res.json();
      if (!data.ok) {
        setStatus("error");
        setMessage(data.message ?? "Something went wrong. Please try again.");
        return;
      }
      setStatus("done");
      setMessage(
        data.already
          ? "You're already on the list for this report."
          : data.emailStatus === "sent"
            ? `Done. We emailed the link to ${email}.`
            : "Saved. We couldn't send the email in this demo, but your link above works.",
      );
    } catch {
      setStatus("error");
      setMessage("Something went wrong. Please try again.");
    }
  }

  if (status === "done")
    return <p role="status" className="rounded-md bg-green-100 p-3 text-sm text-green-950">{message}</p>;

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <label htmlFor="lead-email" className="mb-1 block text-sm font-medium text-gray-800">Email</label>
        <input id="lead-email" type="email" required autoComplete="email" maxLength={254} className={inputClass}
          value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>

      {!alertOnly && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="lead-company" className="mb-1 block text-sm font-medium text-gray-800">Company (optional)</label>
            <input id="lead-company" maxLength={100} autoComplete="organization" className={inputClass}
              value={company} onChange={(e) => setCompany(e.target.value)} />
          </div>
          <div>
            <label htmlFor="lead-role" className="mb-1 block text-sm font-medium text-gray-800">Role (optional)</label>
            <input id="lead-role" maxLength={100} autoComplete="organization-title" className={inputClass}
              value={role} onChange={(e) => setRole(e.target.value)} />
          </div>
          <div>
            <label htmlFor="lead-spend" className="mb-1 block text-sm font-medium text-gray-800">Monthly LLM spend (optional)</label>
            <select id="lead-spend" className={inputClass} value={spendBand} onChange={(e) => setSpendBand(e.target.value)}>
              <option value="">Prefer not to say</option>
              {SPEND_BANDS.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
        </div>
      )}

      {verdict === "high" && (
        <label className="flex items-start gap-2 text-sm text-gray-900">
          <input type="checkbox" className="mt-1" checked={wantsCall} onChange={(e) => setWantsCall(e.target.checked)} />
          I&apos;d like a call with Meterline about capturing more of these savings.
        </label>
      )}

      {/* Honeypot: hidden from people, tempting for bots */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
      </div>

      <button type="submit" disabled={status === "sending"}
        className="rounded-md bg-indigo-700 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50">
        {status === "sending" ? "Saving…" : alertOnly ? "Tell me when prices drop" : "Email me this report"}
      </button>
      {status === "error" && <p role="alert" className="text-sm text-red-800">{message}</p>}
      <p className="text-xs text-gray-700">
        We store your email (and anything optional you add) with this report. We don&apos;t share it.
      </p>
    </form>
  );
}

export default function SaveSection({ report, verdict }: { report: ReportState; verdict: Verdict }) {
  const title = verdict === "low" ? "Tell me when prices drop for my stack" : "Save this report";
  return (
    <section id="save-report" aria-labelledby="save-heading" className="space-y-4 rounded-2xl border border-gray-200 bg-white p-6">
      <h3 id="save-heading" className="text-lg font-semibold text-gray-900">{title}</h3>
      {report.status === "saving" && <p className="text-sm text-gray-700">Preparing your shareable link…</p>}
      {report.status === "failed" && (
        <p role="status" className="rounded-md bg-amber-100 p-3 text-sm text-amber-950">
          Saving and sharing aren&apos;t available right now. Your results above still work.
        </p>
      )}
      {report.status === "saved" && (
        <>
          <ShareLink id={report.id} />
          <LeadForm reportId={report.id} verdict={verdict} />
        </>
      )}
    </section>
  );
}