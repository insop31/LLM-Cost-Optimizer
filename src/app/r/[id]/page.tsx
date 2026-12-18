import { Suspense } from "react";
import { notFound } from "next/navigation";
import ResultsView from "@/components/ResultsView";
import type { WorkloadAnalysis } from "@/lib/engine/engine";
import { publicView } from "@/lib/engine/summary";
import { REPORT_ID_RE } from "@/lib/report-id";
import { db } from "@/lib/server/db";

async function Report({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!REPORT_ID_RE.test(id)) notFound();

  // Only the reports table is read here: the leads table (emails, companies) is never touched.
  const { data } = await db().from("reports").select("analysis").eq("id", id).maybeSingle();
  if (!data) notFound();

  const analysis = publicView((data as { analysis: WorkloadAnalysis }).analysis);
  return <ResultsView analysis={analysis} publicMode />;
}

export default function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <p className="text-sm text-gray-700">LLM cost report: estimates from published list prices.</p>
      <Suspense fallback={<p className="text-gray-700">Loading report…</p>}>
        <Report params={params} />
      </Suspense>
    </main>
  );
}