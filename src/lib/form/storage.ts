import { MODELS } from "@/data/models";
import { workloadSchema, type FormLine } from "./schema";

const KEY = "meterline:workload:v1";

/** Returns saved lines, or null if nothing valid is stored. Never throws. */
export function loadLines(): FormLine[] | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = workloadSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    const known = new Set(MODELS.map((m) => m.id));
    // Drop lines that point at a model we no longer list.
    const lines = parsed.data.filter((l) => known.has(l.modelId));
    return lines.length ? lines : null;
  } catch {
    return null;
  }
}

export function saveLines(lines: FormLine[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {
    // Storage full or blocked (private mode). The form still works without it.
  }
}

export function clearLines(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}