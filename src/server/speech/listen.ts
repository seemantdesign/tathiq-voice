import "server-only";
import {
  azureSpeechAvailable,
  sarvamAvailable,
  wisprAvailable,
} from "@/server/keyless";
import { logServerError } from "@/server/log";
import type { SpeechLanguage } from "@/voice/language";
import { transcribeWithAzure } from "./azure";
import { transcribeWithSarvam } from "./sarvam";
import { transcribeWithWispr } from "./wispr";

// Turning a spoken turn into text: Wispr Flow first, then Sarvam, then Azure, each
// used when the one before has no key or fails. After Sarvam fails it's skipped for
// a while, so each turn doesn't wait for a service that's out of credit.
const SARVAM_REST_MS = 10 * 60 * 1000;
let sarvamRestsUntil = 0;

type Service = {
  name: string;
  ready: () => boolean;
  listen: () => Promise<string>;
  failed?: () => void;
};

export async function transcribeTurn(
  audio: string,
  language: SpeechLanguage,
  // The answers on screen, as hints. Only Sarvam takes them.
  hints: string[],
): Promise<string> {
  const services: Service[] = [
    {
      name: "Wispr",
      ready: wisprAvailable,
      listen: () => transcribeWithWispr(audio, language),
    },
    {
      name: "Sarvam",
      ready: () => sarvamAvailable() && Date.now() >= sarvamRestsUntil,
      listen: () => transcribeWithSarvam(audio, language, hints),
      failed: () => {
        sarvamRestsUntil = Date.now() + SARVAM_REST_MS;
      },
    },
    {
      name: "Azure",
      ready: azureSpeechAvailable,
      listen: () => transcribeWithAzure(audio, language),
    },
  ];
  const ready = services.filter((service) => service.ready());
  if (!ready.length) throw new Error("No speech service can listen");
  for (const [index, service] of ready.entries()) {
    try {
      return await service.listen();
    } catch (error) {
      service.failed?.();
      const next = ready[index + 1];
      if (!next) throw error;
      logServerError(
        `transcribe: ${service.name} failed, trying ${next.name}`,
        error,
      );
    }
  }
  throw new Error("Unreachable");
}
