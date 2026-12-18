import { createClient } from "@supabase/supabase-js";

function make() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase is not configured");
  return createClient(url, key, { auth: { persistSession: false } });
}

let client: ReturnType<typeof make> | null = null;

/** Server only. Uses the service-role key, which bypasses row-level security. */
export function db() {
  client ??= make();
  return client;
}