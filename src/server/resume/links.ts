import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { headers } from "next/headers";
import { copy } from "@/copy/en";
import {
  checkDeviceCode,
  countCodesSince,
  countLinksSince,
  createCode,
  createLink,
  deleteLink,
  findLink,
  findTombstone,
  latestCodeCreatedAt,
  replaceOlderLinks,
  sessionExpiry,
} from "@/server/db/resume-links";
import { addSessionKey, sessionIdForKey } from "@/server/db/sessions";
import { emailOverLimit } from "@/server/chat/limits";
import { sendEmail } from "@/server/email/send";
import { renderEmail } from "@/server/email/render";
import { usesMemoryStore } from "@/server/keyless";
import {
  CODE_LIFETIME_MS,
  CODE_RESEND_GAP_MS,
  formatDate,
  maskEmail,
  MAX_CODES_PER_HOUR,
  MAX_LINKS_PER_HOUR,
} from "./rules";
import {
  createSessionCookie,
  readSessionKeyHash,
} from "@/server/chat/session-cookie";

const HOUR_MS = 60 * 60 * 1000;
const { emails } = copy.resume;

const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const codeHash = (linkId: string, code: string) => hash(`${linkId}:${code}`);

export function productionUrl() {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return host ? `https://${host}` : "https://tathiq.com";
}

// Points at the live site even from a preview, whose pages need a Vercel login.
const emailFooter = () => ({
  text: emails.footer.text,
  link: {
    url: `${productionUrl()}${copy.links.privacy}`,
    label: emails.footer.privacy,
  },
});

// Links in production always use the real address. Elsewhere, such as a preview, they
// use the address the page was opened on, so they work there too.
export async function siteUrl() {
  if (process.env.VERCEL_ENV === "production") return productionUrl();
  const requestHeaders = await headers();
  const host = requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "https";
  return host ? `${protocol}://${host}` : productionUrl();
}

export type SendProblem = "limit" | null;

// Makes a new link and emails it. The older links are replaced only once the email has
// gone, so a failed send never leaves someone without a working link. Nothing about
// anyone's health goes in the email: only the link and how long it works.
export async function emailNewLink(
  sessionId: string,
  email: string,
  baseUrl: string,
  template: "link" | "reminder",
): Promise<SendProblem> {
  if (await emailOverLimit(email)) return "limit";
  const token = randomBytes(32).toString("base64url");
  const expiresAt = await sessionExpiry(sessionId);
  const linkId = await createLink(sessionId, hash(token), email, expiresAt);
  const url = `${baseUrl}/r/${token}`;
  const message = emails[template];
  try {
    await sendEmail({
      to: email,
      subject: message.subject,
      ...renderEmail({
        eyebrow: message.eyebrow,
        heading: message.heading,
        text: message.text(url, formatDate(expiresAt)),
        link: { url, label: message.cta },
        footer: emailFooter(),
      }),
    });
  } catch (error) {
    await deleteLink(linkId);
    throw error;
  }
  await replaceOlderLinks(sessionId, linkId);
  return null;
}

export async function linkLimitReached(sessionId: string) {
  const since = new Date(Date.now() - HOUR_MS);
  return (await countLinksSince(sessionId, since)) >= MAX_LINKS_PER_HOUR;
}

export type LinkStatus =
  | { kind: "same-browser" }
  | { kind: "needs-code"; masked: string; replacesOther: boolean }
  | { kind: "expired" | "deleted" | "replaced" | "invalid" };

export async function linkStatus(token: string): Promise<LinkStatus> {
  // Without a database no link was ever sent, so none can be opened.
  if (usesMemoryStore()) return { kind: "invalid" };
  const tokenHash = hash(token);
  const link = await findLink(tokenHash);
  if (!link) {
    const reason = await findTombstone(tokenHash);
    return { kind: reason ?? "invalid" };
  }
  if (new Date(link.expires_at) <= new Date()) return { kind: "expired" };
  if (link.replaced_at) return { kind: "replaced" };
  // In a browser that already holds this session, no code is needed.
  const keyHash = await readSessionKeyHash();
  const heldHere = keyHash ? await sessionIdForKey(keyHash) : null;
  if (heldHere === link.session_id) return { kind: "same-browser" };
  return {
    kind: "needs-code",
    masked: maskEmail(link.email),
    // Continuing would close a different declaration open in this browser.
    replacesOther: heldHere !== null,
  };
}

async function usableLink(token: string) {
  const link = await findLink(hash(token));
  const usable =
    link && !link.replaced_at && new Date(link.expires_at) > new Date();
  return usable ? link : null;
}

export type CodeSendResult = "sent" | "too-many" | "unusable";

export async function sendDeviceCode(token: string): Promise<CodeSendResult> {
  const link = await usableLink(token);
  if (!link) return "unusable";
  // Reloading the page shouldn't send a new code every time.
  const latest = await latestCodeCreatedAt(link.id);
  if (latest && Date.now() - latest.getTime() < CODE_RESEND_GAP_MS) {
    return "sent";
  }
  const since = new Date(Date.now() - HOUR_MS);
  if ((await countCodesSince(link.id, since)) >= MAX_CODES_PER_HOUR) {
    return "too-many";
  }
  if (await emailOverLimit(link.email)) return "too-many";
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  await createCode(
    link.id,
    codeHash(link.id, code),
    new Date(Date.now() + CODE_LIFETIME_MS),
  );
  await sendEmail({
    to: link.email,
    subject: emails.code.subject,
    ...renderEmail({
      eyebrow: emails.code.eyebrow,
      heading: emails.code.heading,
      text: emails.code.text(code),
      code,
      footer: emailFooter(),
    }),
  });
  return "sent";
}

export type CodeEntryResult =
  "right" | "wrong" | "locked" | "expired" | "disabled" | "unusable";

// Checked in one database step, so guesses sent all at once still take turns. The right
// code gives this browser its own key to the session.
export async function enterDeviceCode(
  token: string,
  code: string,
): Promise<CodeEntryResult> {
  const link = await usableLink(token);
  if (!link) return "unusable";
  const result = await checkDeviceCode(link.id, codeHash(link.id, code.trim()));
  if (result !== "right") return result;
  const secondsLeft = Math.floor(
    (new Date(link.expires_at).getTime() - Date.now()) / 1000,
  );
  await addSessionKey(link.session_id, await createSessionCookie(secondsLeft));
  return "right";
}
