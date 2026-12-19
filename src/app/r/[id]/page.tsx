import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import ResultsView from "@/components/ResultsView";
import { usd } from "@/lib/format";
import { getPublicReport } from "@/lib/server/reports";
import { SITE_NAME } from "@/lib/site";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const a = await getPublicReport(id);
  if (!a) return { title: "Report not found", robots: { index: false } };

  const title =
    a.verdict === "low"
      ? `LLM cost report | ${SITE_NAME}`
      : `Could save ${usd(a.annualSavings)} a year on LLM APIs`;
  const count = a.results.length;
  const description = `Monthly LLM spend ${usd(a.currentCost)} → ${usd(a.optimizedCost)} across ${count} workload${count === 1 ? "" : "s"}. Check your own bill.`;

  return {
    title,
    description,
    robots: { index: false, follow: true }, // shared links preview fine; search engines skip them
    openGraph: { title, description, type: "article", siteName: SITE_NAME },
    twitter: { card: "summary_large_image", title, description },
  };
}

async function Report({ params }: Props) {
  const { id } = await params;
  const analysis = await getPublicReport(id);
  if (!analysis) notFound();
  return <ResultsView analysis={analysis} publicMode />;
}

export default function ReportPage({ params }: Props) {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <h1 className="text-3xl font-bold text-gray-900">LLM cost report</h1>
      <p className="text-sm text-gray-700">Estimates from published list prices.</p>
      <Suspense fallback={<p className="text-gray-700">Loading report…</p>}>
        <Report params={params} />
      </Suspense>
    </main>
  );
}