import "server-only";
import { db } from "./client";

// Returns how many of this kind the network has made since the given time, this one included.
export async function recordRateEvent(
  networkHash: string,
  kind: string,
  since: Date,
) {
  const { error } = await db()
    .from("rate_events")
    .insert({ network_hash: networkHash, kind });
  if (error) throw error;
  const { count, error: countError } = await db()
    .from("rate_events")
    .select("id", { count: "exact", head: true })
    .eq("network_hash", networkHash)
    .eq("kind", kind)
    .gte("created_at", since.toISOString());
  if (countError) throw countError;
  return count ?? 0;
}
