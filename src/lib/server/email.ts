import { usd } from "@/lib/format";

export type EmailStatus = "sent" | "skipped" | "failed";

export async function sendReportEmail(opts: {
  to: string;
  reportUrl: string;
  annualSavings: number;
  kind: "report" | "price_alert";
}): Promise<EmailStatus> {
  const { RESEND_API_KEY: key, RESEND_FROM: from } = process.env;
  if (!key || !from) return "skipped";

  const big = opts.annualSavings >= 600;
  const subject =
    opts.kind === "price_alert"
      ? "You're on the list: we'll tell you when prices drop"
      : big
        ? `Your LLM cost report: about ${usd(opts.annualSavings)} a year in savings`
        : "Your LLM cost report";
  const intro =
    opts.kind === "price_alert"
      ? "Thanks. We'll email you when a provider price change makes switching worthwhile for your stack."
      : "Here is the link to your LLM cost report.";

  // Only our own numbers and URL go into the email: no user-typed text, so nothing to inject.
  const html = `<div style="font-family:system-ui,sans-serif;max-width:520px;line-height:1.5">
<p>${intro}</p>
<p><a href="${opts.reportUrl}" style="background:#4338ca;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">Open your report</a></p>
<p style="color:#555;font-size:13px">Estimates use published list prices and an assumed 20% committed-use discount. You received this because you entered your email on the LLM Cost Optimizer.</p>
</div>`;
  const text = `${intro}\n\n${opts.reportUrl}\n\nEstimates use published list prices and an assumed 20% committed-use discount.`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({ from, to: [opts.to], subject, html, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.error("resend failed:", res.status, (await res.text()).slice(0, 200));
      return "failed";
    }
    return "sent";
  } catch (e) {
    console.error("resend error:", e instanceof Error ? e.message : e);
    return "failed";
  }
}