import "server-only";

// With no secret keys the app still starts, so anyone can run it from docker-compose.
// Each stand-in here works only off the live site: a fake must never serve real people.

function notInProduction(what: string) {
  if (process.env.VERCEL_ENV === "production") {
    throw new Error(`${what} can't run in production`);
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
