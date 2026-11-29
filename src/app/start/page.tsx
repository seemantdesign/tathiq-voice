import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { copy } from "@/copy/en";
import { getSavedSummary, type SavedSummary } from "@/server/chat/service";
import {
  listeningServiceAvailable,
  voiceServiceAvailable,
  wisprAvailable,
} from "@/server/keyless";
import { logServerError } from "@/server/log";
import { ChatLoading } from "@/ui/chat/ChatLoading";
import { ChatScreen } from "@/ui/chat/ChatScreen";

export const metadata: Metadata = { title: copy.chat.meta.title };

async function SavedChat() {
  // What's saved belongs to this browser, so it's always read at request time.
  await connection();
  let saved: SavedSummary | null = null;
  let lookupFailed = false;
  try {
    saved = await getSavedSummary();
  } catch (error) {
    logServerError("start page", error);
    // Starting fresh is safe: the first save finds the session and reports the mismatch.
    lookupFailed = true;
  }
  return (
    <ChatScreen
      saved={saved}
      lookupFailed={lookupFailed}
      voiceInput={
        wisprAvailable()
          ? "wispr"
          : listeningServiceAvailable()
            ? "service"
            : "browser"
      }
      voiceOutput={voiceServiceAvailable() ? "service" : "browser"}
    />
  );
}

export default function StartPage() {
  return (
    <Suspense fallback={<ChatLoading />}>
      <SavedChat />
    </Suspense>
  );
}
