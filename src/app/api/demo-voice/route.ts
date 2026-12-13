import { NextResponse } from "next/server";
import { z } from "zod";
import { DEMO_LINES } from "@/flow/demo";
import { speakOverLimit } from "@/server/chat/limits";
import { azureSpeechAvailable } from "@/server/keyless";
import { logServerError } from "@/server/log";
import { speakWithAzure } from "@/server/speech/azure";

const MAX_BODY_BYTES = 200;

// Only the demo's own lines can be voiced, named by key, so this can't read out
// anything else.
const requestSchema = z.object({
  line: z.enum(Object.keys(DEMO_LINES) as [keyof typeof DEMO_LINES]),
});

const problem = (name: string, status: number) =>
  NextResponse.json({ problem: name }, { status });

// The made-up person's line in the hands-free demo, spoken so it can be played and
// then sent through the same listening as a real microphone turn.
export async function POST(request: Request) {
  if (!azureSpeechAvailable()) return problem("key-not-set", 501);
  const size = Number(request.headers.get("content-length") ?? NaN);
  if (!(size <= MAX_BODY_BYTES)) return problem("too-large", 413);
  const parsed = requestSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) return problem("bad-request", 400);
  if (await speakOverLimit()) return problem("limit", 429);
  try {
    const audio = await speakWithAzure(
      DEMO_LINES[parsed.data.line],
      "demo-person",
    );
    return new Response(new Uint8Array(audio), {
      headers: { "content-type": "audio/wav", "cache-control": "no-store" },
    });
  } catch (error) {
    logServerError("demo voice", error);
    return problem("failed", 502);
  }
}
