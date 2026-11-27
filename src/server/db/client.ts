import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const DB_TIMEOUT_MS = 15_000;

let client: SupabaseClient | undefined;

export function db() {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!url || !key) throw new Error("Supabase isn't configured");
    client = createClient(url, key, {
      auth: { persistSession: false },
      global: {
        // Without a limit, a stalled connection leaves someone on "Thinking" for good.
        fetch: (input, init) =>
          fetch(input, {
            ...init,
            signal: AbortSignal.timeout(DB_TIMEOUT_MS),
          }),
      },
    });
  }
  return client;
}
