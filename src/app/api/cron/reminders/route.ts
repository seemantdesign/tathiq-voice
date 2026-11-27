import { NextResponse } from "next/server";
import {
  claimReminder,
  releaseReminder,
  sessionsDueReminder,
} from "@/server/db/resume-links";
import { logServerError } from "@/server/log";
import { emailNewLink, productionUrl } from "@/server/resume/links";
import { REMINDER_AFTER_DAYS } from "@/server/resume/rules";

const DAY_MS = 24 * 60 * 60 * 1000;

// Runs daily from vercel.json. Anyone who gave an email gets one reminder on day 25,
// with a fresh link, before their declaration is deleted.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse(null, { status: 401 });
  }
  const due = await sessionsDueReminder(
    new Date(Date.now() - REMINDER_AFTER_DAYS * DAY_MS),
  );
  let sent = 0;
  for (const session of due) {
    // Claimed first, so a repeated or overlapping run can't send it twice.
    if (!(await claimReminder(session.id))) continue;
    try {
      const problem = await emailNewLink(
        session.id,
        session.email,
        productionUrl(),
        "reminder",
      );
      if (problem) throw new Error(`Reminder not sent: ${problem}`);
      sent += 1;
    } catch (error) {
      logServerError("reminder", error);
      await releaseReminder(session.id);
    }
  }
  return NextResponse.json({ due: due.length, sent });
}
