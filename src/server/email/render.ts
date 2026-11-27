import "server-only";
import { LOGO_PNG_BASE64 } from "./logo";

const escapeHtml = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c,
  );

// Email apps can't read the site's design tokens or most CSS, so these are the token
// values written out, and the layout uses tables, which every email app supports.
const color = {
  page: "#f5f5f5",
  card: "#ffffff",
  band: "#ffdcc4",
  text: "#14161a",
  subtle: "#5a5f6b",
  border: "#e6e7eb",
  button: "#14161a",
  buttonText: "#ffffff",
};
const fontBody = "Mukta, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const fontHeading =
  "'Anek Latin', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const LOGO_ID = "tathiq-logo";

export type EmailContent = {
  eyebrow: string;
  heading: string;
  // The plain-text version. A paragraph that is exactly the link's address becomes a
  // button, and one that is exactly the code becomes the code box.
  text: string;
  link?: { url: string; label: string };
  code?: string;
  footer: { text: string; link: { url: string; label: string } };
};

function block(part: string, { link, code }: EmailContent) {
  if (link && part === link.url) {
    return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td style="background:${color.button};border-radius:8px"><a href="${escapeHtml(link.url)}" style="display:inline-block;padding:12px 24px;font-family:${fontBody};font-size:16px;line-height:24px;color:${color.buttonText};text-decoration:none">${escapeHtml(link.label)}</a></td></tr></table>`;
  }
  if (code && part === code) {
    // One box rather than a box per digit, so the code copies and autofills cleanly.
    return `<p style="margin:8px 0 24px"><span style="display:inline-block;padding:12px 20px;border:1px solid ${color.border};border-radius:8px;font-family:${fontHeading};font-size:32px;line-height:40px;letter-spacing:8px;color:${color.text}">${escapeHtml(code)}</span></p>`;
  }
  return `<p style="margin:0 0 16px;font-family:${fontBody};font-size:16px;line-height:24px;color:${color.text}">${escapeHtml(part)}</p>`;
}

export function renderEmail(content: EmailContent) {
  const body = content.text
    .split("\n\n")
    .map((part) => block(part.trim(), content))
    .join("");
  const { footer } = content;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(content.heading)}</title></head>
<body style="margin:0;padding:0;background:${color.page}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${color.page}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:${color.card};border-radius:12px;overflow:hidden">
<tr><td align="center" style="padding:28px 24px"><img src="cid:${LOGO_ID}" width="140" height="34" alt="Tathiq" style="display:block;border:0"></td></tr>
<tr><td align="center" style="background:${color.band};padding:36px 24px">
<p style="margin:0 0 8px;font-family:${fontBody};font-size:13px;line-height:20px;letter-spacing:2px;text-transform:uppercase;color:${color.subtle}">${escapeHtml(content.eyebrow)}</p>
<h1 style="margin:0;font-family:${fontHeading};font-size:28px;line-height:36px;font-weight:400;color:${color.text}">${escapeHtml(content.heading)}</h1>
</td></tr>
<tr><td style="padding:32px 32px 16px">${body}</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px"><tr><td align="center" style="padding:20px 24px 0">
<p style="margin:0 0 8px;font-family:${fontBody};font-size:13px;line-height:20px;color:${color.subtle}">${escapeHtml(footer.text)}</p>
<p style="margin:0;font-family:${fontBody};font-size:13px;line-height:20px"><a href="${escapeHtml(footer.link.url)}" style="color:${color.subtle};text-decoration:underline">${escapeHtml(footer.link.label)}</a></p>
</td></tr></table>
</td></tr></table>
</body></html>`;
  return {
    text: `${content.text}\n\n--\n${footer.text}\n${footer.link.label}: ${footer.link.url}`,
    html,
    attachments: [
      {
        filename: "tathiq.png",
        content: LOGO_PNG_BASE64,
        content_type: "image/png",
        content_id: LOGO_ID,
      },
    ],
  };
}
