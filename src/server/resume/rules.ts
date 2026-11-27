// Rules for resume links and device codes that don't need the database.

export const CODE_LIFETIME_MS = 10 * 60 * 1000;
// Wrong tries, the 15-minute lock and the lifetime cap are counted in the database, in
// check_device_code, so they can't be raced.
export const CODE_RESEND_GAP_MS = 60 * 1000;
export const MAX_LINKS_PER_HOUR = 5;
export const MAX_CODES_PER_HOUR = 5;
export const REMINDER_AFTER_DAYS = 25;

// "priya@gmail.com" becomes "pr••••@gmail.com": enough to recognise, not to read.
export function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  if (!domain) return "••••";
  return `${name.slice(0, 2)}••••@${domain}`;
}

export function formatDate(date: Date) {
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}
