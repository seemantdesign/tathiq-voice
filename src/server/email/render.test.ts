import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { renderEmail } = await import("./render");

describe("renderEmail", () => {
  const url = "https://tathiq.com/r/abc";
  const footer = {
    text: "You're getting this because you asked.",
    link: { url: "https://tathiq.com/privacy", label: "Privacy policy" },
  };

  it("turns the link's paragraph into a button and keeps the plain text", () => {
    const text = `Here's your link:\n\n${url}\n\nIgnore it if <you> didn't ask.`;
    const email = renderEmail({
      eyebrow: "Your private link",
      heading: "Continue",
      text,
      link: { url, label: "Continue your declaration" },
      footer,
    });
    expect(email.text).toBe(
      `${text}\n\n--\nYou're getting this because you asked.\nPrivacy policy: https://tathiq.com/privacy`,
    );
    expect(email.html).toContain(`<a href="${url}"`);
    expect(email.html).toContain(">Continue your declaration</a>");
    expect(email.html).toContain("Ignore it if &lt;you&gt; didn't ask.");
    expect(email.html).toContain(
      '<a href="https://tathiq.com/privacy" style="color:#5a5f6b;text-decoration:underline">Privacy policy</a>',
    );
  });

  it("shows the code in one box and sends the logo inside the email", () => {
    const email = renderEmail({
      eyebrow: "Confirm it's you",
      heading: "Your 6-digit code",
      text: "Your code is:\n\n123456\n\nIt works for 10 minutes.",
      code: "123456",
      footer,
    });
    expect(email.html).toMatch(/letter-spacing:8px[^>]*>123456<\/span>/);
    expect(email.html).toContain('src="cid:tathiq-logo"');
    expect(email.attachments).toEqual([
      expect.objectContaining({
        content_id: "tathiq-logo",
        content_type: "image/png",
      }),
    ]);
  });
});
