import { NextResponse } from "next/server";
import { leadSchema } from "@/lib/leads/schema";
import { db } from "@/lib/server/db";
import { sendReportEmail } from "@/lib/server/email";
import { clientIp, rateLimit, readJson } from "@/lib/server/guards";

const fail = (status: number, message: string, headers?: Record<string, string>) =>
  NextResponse.json({ ok: false, message }, { status, headers });

export async function POST(req: Request) {
  const ip = clientIp(req);
  const hour = rateLimit(`leads:h:${ip}`, 5, 60 * 60_000);
  const day = rateLimit(`leads:d:${ip}`, 15, 24 * 60 * 60_000);
  if (!hour.ok || !day.ok) {
    const wait = Math.max(hour.retryAfterSec, day.retryAfterSec);
    return fail(429, "Too many attempts. Please try again later.", { "Retry-After": String(wait) });
  }

  const body = await readJson(req, 4_000);
  if (!body || typeof body !== "object") return fail(400, "That request could not be read.");

  // Honeypot: a filled hidden field means a bot. Pretend success, store nothing.
  const trap = (body as Record<string, unknown>).website;
  if (typeof trap === "string" && trap.trim() !== "")
    return NextResponse.json({ ok: true, emailStatus: "skipped" });

  const parsed = leadSchema.safeParse(body);
  if (!parsed.success) return fail(400, "Please enter a valid email address.");
  const lead = parsed.data;

  // Limits how many emails one address can be sent (stops using us to spam someone).
  if (!rateLimit(`leads:email:${lead.email}`, 3, 24 * 60 * 60_000).ok)
    return fail(429, "That address has reached its limit for today.");

  try {
    const { data: report } = await db()
      .from("reports")
      .select("id, annual_savings")
      .eq("id", lead.reportId)
      .maybeSingle();
    if (!report) return fail(404, "We couldn't find that report.");

    const { error } = await db().from("leads").insert({
      report_id: lead.reportId,
      email: lead.email,
      company: lead.company || null,
      role: lead.role || null,
      spend_band: lead.spendBand ?? null,
      wants_call: lead.wantsCall ?? false,
      kind: lead.kind,
    });
    // 23505 = already saved for this report: succeed quietly and do not email again.
    if (error?.code === "23505") return NextResponse.json({ ok: true, already: true, emailStatus: "skipped" });
    if (error) throw new Error(error.message);

    const base = process.env.APP_URL ?? "http://localhost:3000";
    const emailStatus = await sendReportEmail({
      to: lead.email,
      reportUrl: `${base}/r/${lead.reportId}`,
      annualSavings: Number((report as { annual_savings: number }).annual_savings),
      kind: lead.kind,
    });
    return NextResponse.json({ ok: true, emailStatus });
  } catch (e) {
    console.error("lead save failed:", e instanceof Error ? e.message : e);
    return fail(503, "We couldn't save that right now. Please try again later.");
  }
}