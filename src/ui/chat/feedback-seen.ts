// Whether this browser has seen the feedback form, so Tathiq never asks twice. It lives
// only in this browser: losing it means at worst one more polite ask.
const KEY = "tathiq-feedback-seen";

export function feedbackSeen(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    // Blocked storage: asking now and then is better than an error.
    return false;
  }
}

export function markFeedbackSeen() {
  try {
    window.localStorage.setItem(KEY, "1");
  } catch {
    // Nothing to do; the ask may simply come again.
  }
}
