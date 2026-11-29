import "server-only";

// With no secret keys the app still starts, so anyone can run it from docker-compose.
// A fake must never serve real people, so stand-ins never run on the live site, and a
// production server elsewhere (such as a Docker image) only uses them when told to
// with TATHIQ_KEYLESS=1, as docker-compose.yml does.

function notInProduction(what: string) {
  const live = process.env.VERCEL_ENV === "production";
  const unapproved =
    process.env.NODE_ENV === "production" && process.env.TATHIQ_KEYLESS !== "1";
  if (live || unapproved) {
    throw new Error(
      `${what} can't run in production. Set its key, or TATHIQ_KEYLESS=1 for a demo.`,
    );
  }
}

const isSet = (name: string) => Boolean(process.env[name]?.trim());

// Answers are kept in this server's memory, and lost when it restarts.
export function usesMemoryStore() {
  if (isSet("SUPABASE_URL")) return false;
  notInProduction("The in-memory store");
  return true;
}

// The scripted AI answers when no Claude key is set.
export function defaultAiProvider() {
  if (isSet("ANTHROPIC_API_KEY")) return "claude";
  notInProduction("The scripted AI");
  return "fake";
}

// Emailed links need a real database, so they can be opened on another device.
export function emailLinksAvailable() {
  if (usesMemoryStore()) return false;
  return isSet("RESEND_API_KEY") || process.env.EMAIL_PROVIDER === "fake";
}

// Speech goes to Wispr Flow only when its key is set; otherwise the browser's own.
export function wisprAvailable() {
  return isSet("WISPR_API_KEY");
}

// Sarvam reads replies in a natural Indian voice, and backs up Wispr for listening.
export function sarvamAvailable() {
  return isSet("SARVAM_API_KEY");
}

// Azure reads replies when Sarvam can't, and listens when Wispr and Sarvam can't.
export function azureSpeechAvailable() {
  return isSet("AZURE_SPEECH_KEY") && isSet("AZURE_SPEECH_REGION");
}

// A spoken turn is turned into text by a speech service; otherwise by the browser.
export function listeningServiceAvailable() {
  return wisprAvailable() || sarvamAvailable() || azureSpeechAvailable();
}

// Replies are read by a speech service; otherwise by the browser's own voice.
export function voiceServiceAvailable() {
  return sarvamAvailable() || azureSpeechAvailable();
}
