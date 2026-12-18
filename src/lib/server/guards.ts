const WINDOWS = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const recent = (WINDOWS.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    WINDOWS.set(key, recent);
    return { ok: false, retryAfterSec: Math.ceil((windowMs - (now - recent[0])) / 1000) };
  }
  recent.push(now);
  WINDOWS.set(key, recent);
  if (WINDOWS.size > 5000) {
    for (const [k, v] of WINDOWS) if (!v.some((t) => now - t < windowMs)) WINDOWS.delete(k);
  }
  return { ok: true, retryAfterSec: 0 };
}

let day = "";
let spentUsd = 0;
const today = () => new Date().toISOString().slice(0, 10);
function roll() {
  if (day !== today()) { day = today(); spentUsd = 0; }
}
/** Fails closed: refuses if the worst case for this call would cross the cap. */
export function spendAllowed(capUsd: number, worstCaseUsd: number): boolean {
  roll();
  return spentUsd + worstCaseUsd <= capUsd;
}
export function recordSpend(usd: number): void {
  roll();
  spentUsd += usd;
}

export function clientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

/** Returns parsed JSON, or null if the body is too large or not JSON. */
export async function readJson(req: Request, maxBytes: number): Promise<unknown | null> {
  const raw = await req.text();
  if (raw.length > maxBytes) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}