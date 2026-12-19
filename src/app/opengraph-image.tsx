import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/lib/site";

export const alt = "How much are you overpaying for LLM APIs?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", background: "#111827", color: "#fff", padding: 80 }}>
        <div style={{ display: "flex", fontSize: 34, color: "#a5b4fc", fontWeight: 700 }}>{SITE_NAME}</div>
        <div style={{ display: "flex", fontSize: 88, fontWeight: 700, lineHeight: 1.1, marginTop: 24 }}>
          How much are you overpaying for LLM APIs?
        </div>
        <div style={{ display: "flex", fontSize: 36, color: "#d1d5db", marginTop: 28 }}>Free. No login. Results in a minute.</div>
      </div>
    ),
    size,
  );
}