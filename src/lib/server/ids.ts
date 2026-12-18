import { randomBytes } from "node:crypto";

/** 12 URL-safe characters from 72 random bits: not guessable. */
export const newReportId = () => randomBytes(9).toString("base64url");