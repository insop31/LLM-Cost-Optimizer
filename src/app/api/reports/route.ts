import { NextResponse } from "next/server";
import { MODELS } from "@/data/models";
import { analyzeWorkload } from "@/lib/engine/engine";
import { workloadSchema } from "@/lib/form/schema";
import { lineProblems } from "@/lib/form/validate";
import { db } from "@/lib/server/db";
import { clientIp, rateLimit, readJson } from "@/lib/server/guards";
import { newReportId } from "@/lib/server/ids";

const fail = (status: number, message: string, headers?: Record<string, string>) =>
  NextResponse.json({ ok: false, message }, { status, headers });

export async function POST(req: Request) {
  const ip = clientIp(req);
  const hour = rateLimit(`reports:h:${ip}`, 20, 60 * 60_000);
  const day = rateLimit(`reports:d:${ip}`, 60, 24 * 60 * 60_000);
  if (!hour.ok || !day.ok) {
    const wait = Math.max(hour.retryAfterSec, day.retryAfterSec);
    return fail(429, "Too many reports saved. Try again later.", { "Retry-After": String(wait) });
  }

  const body = (await readJson(req, 20_000)) as { lines?: unknown } | null;
  if (!body) return fail(400, "That request could not be read.");

  const parsed = workloadSchema.safeParse(body.lines);
  if (!parsed.success) return fail(400, "The workload is not valid.");
  const lines = parsed.data.map((l) => {
    const copy = { ...l };
    delete copy.inferred; // UI-only flag, not part of the report
    return copy;
  });
  if (lineProblems(lines).length) return fail(400, "The workload is not valid.");

  // Never trust numbers from the browser: recompute here with the same engine.
  const analysis = analyzeWorkload(lines, MODELS);
  const id = newReportId();

  try {
    const { error } = await db().from("reports").insert({
      id,
      lines,
      analysis,
      monthly_savings: analysis.monthlySavings,
      annual_savings: analysis.annualSavings,
    });
    if (error) throw new Error(error.message);
  } catch (e) {
    console.error("report save failed:", e instanceof Error ? e.message : e);
    return fail(503, "Saving is unavailable right now.");
  }
  return NextResponse.json({ ok: true, id });
}