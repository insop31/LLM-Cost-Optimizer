import { ImageResponse } from "next/og";
import { ogCopy } from "@/lib/og-copy";
import { getPublicReport } from "@/lib/server/reports";
import { SITE_NAME } from "@/lib/site";

export const alt = "LLM cost report";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await getPublicReport(id);
  const c = a
    ? ogCopy(a)
    : { low: true, kicker: "LLM cost report", headline: "Report not found", sub: "", footer: "" };

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column",
          justifyContent: "space-between", background: "#111827", color: "#ffffff", padding: 64,
        }}
      >
        <div style={{ display: "flex", fontSize: 32, color: "#a5b4fc", fontWeight: 700 }}>{SITE_NAME}</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 38, color: "#d1d5db" }}>{c.kicker}</div>
          <div style={{ display: "flex", fontSize: 150, fontWeight: 700, lineHeight: 1.05, color: c.low ? "#e5e7eb" : "#4ade80" }}>
            {c.headline}
          </div>
          <div style={{ display: "flex", fontSize: 38, color: "#d1d5db" }}>{c.sub}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 30, color: "#9ca3af" }}>
          <div style={{ display: "flex" }}>{c.footer}</div>
          <div style={{ display: "flex" }}>Check your own LLM bill</div>
        </div>
      </div>
    ),
    size,
  );
}