import { cacheLife } from "next/cache";
import type { WorkloadAnalysis } from "@/lib/engine/engine";
import { publicView } from "@/lib/engine/summary";
import { REPORT_ID_RE } from "@/lib/report-id";
import { db } from "./db";

async function loadCached(id: string): Promise<WorkloadAnalysis> {
  "use cache";
  cacheLife("max");
  const { data, error } = await db().from("reports").select("analysis").eq("id", id).maybeSingle();
  if (error || !data) throw new Error("report-not-found");
  // Only the reports table is read: the leads table (emails, companies) is never touched.
  return publicView((data as { analysis: WorkloadAnalysis }).analysis);
}

export async function getPublicReport(id: string): Promise<WorkloadAnalysis | null> {
  if (!REPORT_ID_RE.test(id)) return null;
  try {
    return await loadCached(id);
  } catch {
    return null;
  }
}