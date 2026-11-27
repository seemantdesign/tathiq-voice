import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "tathiq_session";
const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;

export function hashKey(key: string) {
  return createHash("sha256").update(key).digest("hex");
}

export async function readSessionKeyHash(): Promise<string | null> {
  const key = (await cookies()).get(COOKIE_NAME)?.value;
  return key ? hashKey(key) : null;
}

// A server-set cookie, because Safari deletes storage written by page scripts after 7
// days, which would break the 30-day promise. HttpOnly keeps it away from page scripts.
// A device joining through an emailed link gets a cookie that ends with the session.
export async function createSessionCookie(
  maxAgeSeconds = THIRTY_DAYS_SECONDS,
): Promise<string> {
  const key = randomBytes(32).toString("base64url");
  (await cookies()).set(COOKIE_NAME, key, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSeconds,
  });
  return hashKey(key);
}

export async function clearSessionCookie() {
  (await cookies()).delete(COOKIE_NAME);
}
