import { z } from "zod";
import { REPORT_ID_RE } from "@/lib/report-id";

export const SPEND_BANDS = [
  "Under $100", "$100 to $1,000", "$1,000 to $10,000", "$10,000 to $50,000", "Over $50,000", "Not sure",
] as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const leadSchema = z.object({
  reportId: z.string().regex(REPORT_ID_RE),
  email: z.string().trim().toLowerCase().max(254).regex(EMAIL_RE),
  company: z.string().trim().max(100).optional(),
  role: z.string().trim().max(100).optional(),
  spendBand: z.enum(SPEND_BANDS).optional(),
  wantsCall: z.boolean().optional(),
  kind: z.enum(["report", "price_alert"]).default("report"),
  website: z.string().max(200).optional(), // honeypot: humans never see or fill this
});

export type LeadInput = z.infer<typeof leadSchema>;