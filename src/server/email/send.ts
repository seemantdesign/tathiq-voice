import "server-only";
import { appendFile } from "node:fs/promises";

type InlineImage = {
  filename: string;
  content: string;
  content_type: string;
  content_id: string;
};

export type Email = {
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments?: InlineImage[];
};

const FROM = "Tathiq <links@tathiq.com>";

async function sendWithResend(email: Email) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(15_000),
    headers: {
      "content-type": "application/json",
      Authorization: `Bearer ${process.env.RESEND_API_KEY ?? ""}`,
    },
    body: JSON.stringify({ from: FROM, ...email }),
  });
  if (!response.ok) throw new Error(`Resend returned ${response.status}`);
}

// Tests read emails from a file instead of sending them, so no real email is sent.
async function writeToOutbox(email: Email) {
  if (process.env.VERCEL_ENV === "production") {
    throw new Error("The test outbox can't be used in production");
  }
  const outbox = process.env.FAKE_EMAIL_OUTBOX;
  if (!outbox) throw new Error("FAKE_EMAIL_OUTBOX isn't set");
  await appendFile(outbox, `${JSON.stringify(email)}\n`);
}

export function sendEmail(email: Email) {
  return process.env.EMAIL_PROVIDER === "fake"
    ? writeToOutbox(email)
    : sendWithResend(email);
}
