import "server-only";
// The font helper's Hindi (Devanagari) layout expects this to exist globally.
import "regenerator-runtime/runtime";
import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import {
  PDFDocument,
  rgb,
  type PDFFont,
  type PDFPage,
  type RGB,
} from "pdf-lib";
import { LOGO_HEIGHT, LOGO_SHAPES, LOGO_WIDTH } from "@/brand/logo";
import { copy } from "@/copy/en";
import type { DeclarationDocument, Detail } from "@/flow/document";
import {
  drawShaped,
  loadShapedFont,
  shapedWidth,
  type ShapedFont,
} from "./shaped-text";

// The declaration as an A4 PDF: black text on white, no app around it, made by code
// from the same document as the screen. Never written by the AI.

const { declaration } = copy;

const PAGE = { width: 595.28, height: 841.89 };
const MARGIN = 56;
const WIDTH = PAGE.width - MARGIN * 2;

// The same colours as the screen's tokens: text, subtle text, orange text, accent.
const INK = rgb(0x14 / 255, 0x16 / 255, 0x1a / 255);
const SUBTLE = rgb(0x5a / 255, 0x5f / 255, 0x6b / 255);
const WARNING = rgb(0xc2 / 255, 0x41 / 255, 0x0c / 255);
const ACCENT = rgb(1, 0x68 / 255, 0);

const SIZE = {
  title: 22,
  person: 16,
  body: 11,
  small: 10,
  group: 9.5,
  foot: 9.5,
};
const LEADING = 1.45;

const FONT_DIR = path.join(process.cwd(), "src/server/pdf/fonts");
const LATIN_ONLY = /^[\u0000-\u024f\u2000-\u206f]*$/;

// Mukta covers Latin and Devanagari. Other Indian scripts use Anek's version for that
// script, embedded only when the declaration has text in it, so most PDFs stay small.
// The PDF library joins Gurmukhi, Odia, Tamil and Malayalam correctly when the font is
// subset (whole, it misplaces vowel signs or crashes). It can't join Bangla, Gujarati,
// Telugu or Kannada with any font, so those are shaped by HarfBuzz and drawn as outlines.
// Urdu isn't covered: it reads right to left, which this layout can't do.
const SCRIPTS = [
  {
    name: "Bangla",
    from: 0x0980,
    to: 0x09ff,
    file: "AnekBangla",
    shaped: true,
  },
  {
    name: "Gurmukhi",
    from: 0x0a00,
    to: 0x0a7f,
    file: "AnekGurmukhi",
    shaped: false,
  },
  {
    name: "Gujarati",
    from: 0x0a80,
    to: 0x0aff,
    file: "AnekGujarati",
    shaped: true,
  },
  { name: "Odia", from: 0x0b00, to: 0x0b7f, file: "AnekOdia", shaped: false },
  { name: "Tamil", from: 0x0b80, to: 0x0bff, file: "AnekTamil", shaped: false },
  {
    name: "Telugu",
    from: 0x0c00,
    to: 0x0c7f,
    file: "AnekTelugu",
    shaped: true,
  },
  {
    name: "Kannada",
    from: 0x0c80,
    to: 0x0cff,
    file: "AnekKannada",
    shaped: true,
  },
  {
    name: "Malayalam",
    from: 0x0d00,
    to: 0x0d7f,
    file: "AnekMalayalam",
    shaped: false,
  },
] as const;
type Script = (typeof SCRIPTS)[number]["name"];
// Spaces, digits, punctuation, combining marks and the zero-width joiners stay with
// the letters around them, so a joined word is never shaped in pieces.
const NEUTRAL = /[\s\d\p{P}\p{M}\u200c\u200d]/u;

// A font the PDF library draws itself, or one HarfBuzz shapes.
type TextFont = PDFFont | ShapedFont;
type ScriptFonts = { regular: TextFont; semibold: TextFont };
type Fonts = {
  heading: PDFFont;
  body: PDFFont;
  bold: PDFFont;
  scripts: Map<Script, ScriptFonts>;
};
type Run = { text: string; font: TextFont; color: RGB };

const widthOf = (font: TextFont, text: string, size: number) =>
  "kind" in font
    ? shapedWidth(font, text, size)
    : font.widthOfTextAtSize(text, size);

function scriptOf(char: string): Script | null {
  const code = char.codePointAt(0) ?? 0;
  return (
    SCRIPTS.find(({ from, to }) => code >= from && code <= to)?.name ?? null
  );
}

function scriptsIn(document: DeclarationDocument) {
  const text = document.people
    .flatMap((person) => [
      person.heading,
      ...person.details,
      ...person.checks.map(({ text }) => text),
      ...person.groups.flatMap((group) =>
        group.items.flatMap((item) => [
          item.condition,
          ...item.details.map(({ text }) => text),
        ]),
      ),
    ])
    .join(" ");
  const found = new Set<Script>();
  for (const char of text) {
    const script = scriptOf(char);
    if (script) found.add(script);
  }
  return found;
}

// Splits a run wherever the script changes, giving each part a font that has its letters.
function withScriptFonts(runs: Run[], fonts: Fonts): Run[] {
  return runs.flatMap((run) => {
    const parts: { script: Script | null; text: string }[] = [];
    for (const char of run.text) {
      const last = parts[parts.length - 1];
      const script = NEUTRAL.test(char)
        ? (last?.script ?? null)
        : scriptOf(char);
      if (last && last.script === script) last.text += char;
      else parts.push({ script, text: char });
    }
    return parts.map(({ script, text }) => {
      const scriptFonts = script ? fonts.scripts.get(script) : undefined;
      if (!scriptFonts) return { ...run, text };
      const font =
        run.font === fonts.bold ? scriptFonts.semibold : scriptFonts.regular;
      return { ...run, text, font };
    });
  });
}

class Writer {
  private page: PDFPage;
  private y: number;

  constructor(
    private readonly pdf: PDFDocument,
    readonly fonts: Fonts,
  ) {
    this.page = pdf.addPage([PAGE.width, PAGE.height]);
    this.y = PAGE.height - MARGIN;
  }

  space(points: number) {
    this.y -= points;
  }

  // Starts a new page if the next block wouldn't fit.
  room(height: number) {
    if (this.y - height >= MARGIN) return;
    this.page = this.pdf.addPage([PAGE.width, PAGE.height]);
    this.y = PAGE.height - MARGIN;
  }

  logo(height: number) {
    const scale = height / LOGO_HEIGHT;
    this.room(height);
    for (const { accent, d } of LOGO_SHAPES) {
      this.page.drawSvgPath(d, {
        x: MARGIN,
        y: this.y,
        scale,
        color: accent ? ACCENT : INK,
      });
    }
    this.y -= height;
    return LOGO_WIDTH * scale;
  }

  // Wraps a run of differently coloured words to the page width.
  paragraph(runs: Run[], size: number, width = WIDTH, x = MARGIN) {
    const lines = wrap(withScriptFonts(runs, this.fonts), size, width);
    const lineHeight = size * LEADING;
    for (const line of lines) {
      this.room(lineHeight);
      this.y -= lineHeight;
      let cursor = x;
      for (const run of line) {
        const at = {
          x: cursor,
          y: this.y + size * 0.3,
          size,
          color: run.color,
        };
        if ("kind" in run.font) drawShaped(this.page, run.font, run.text, at);
        else this.page.drawText(run.text, { ...at, font: run.font });
        cursor += widthOf(run.font, run.text, size);
      }
    }
  }

  // The condition on the left and its status on the right, as on screen.
  item(condition: string, status: string | null, details: Detail[]) {
    const { body, bold } = this.fonts;
    const statusWidth = status
      ? body.widthOfTextAtSize(status, SIZE.small) + 18
      : 0;
    const lineHeight = SIZE.body * LEADING;
    const detailLines = details.length
      ? wrap(
          withScriptFonts(detailRuns(details, body), this.fonts),
          SIZE.small,
          WIDTH,
        ).length
      : 0;
    // Keeps a short item on one page.
    this.room(lineHeight + detailLines * SIZE.small * LEADING + 6);
    const top = this.y;
    this.paragraph(
      [{ text: condition, font: bold, color: INK }],
      SIZE.body,
      WIDTH - statusWidth,
    );
    if (status) {
      this.page.drawText(status, {
        x: MARGIN + WIDTH - body.widthOfTextAtSize(status, SIZE.small),
        y: top - lineHeight + SIZE.body * 0.3,
        size: SIZE.small,
        font: body,
        color: SUBTLE,
      });
    }
    if (details.length) this.paragraph(detailRuns(details, body), SIZE.small);
    this.space(6);
  }
}

function detailRuns(details: Detail[], font: PDFFont): Run[] {
  return details.flatMap((detail, index) => [
    ...(index ? [{ text: " · ", font, color: SUBTLE }] : []),
    { text: detail.text, font, color: detail.warning ? WARNING : SUBTLE },
  ]);
}

// Breaks only at spaces. A word can be several runs (two scripts, or two colours with
// no space between), and those runs always stay on one line together.
function wrap(runs: Run[], size: number, width: number): Run[][] {
  const pieces = runs.flatMap((run) =>
    run.text
      .split(/(\s+)/)
      .filter(Boolean)
      .map((text) => ({ ...run, text })),
  );
  const words: Run[][] = [];
  for (const piece of pieces) {
    const last = words[words.length - 1];
    const isSpace = !piece.text.trim();
    const lastIsSpace = last ? !last[0].text.trim() : true;
    if (last && !isSpace && !lastIsSpace) last.push(piece);
    else words.push([piece]);
  }
  const lines: Run[][] = [[]];
  let used = 0;
  for (const word of words) {
    const wordWidth = word.reduce(
      (sum, piece) => sum + widthOf(piece.font, piece.text, size),
      0,
    );
    const isSpace = !word[0].text.trim();
    if (used + wordWidth > width && used > 0 && !isSpace) {
      lines.push([]);
      used = 0;
    }
    if (isSpace && used === 0) continue;
    lines[lines.length - 1].push(...word);
    used += wordWidth;
  }
  return lines;
}

async function loadFonts(
  pdf: PDFDocument,
  needed: Set<Script>,
): Promise<Fonts> {
  pdf.registerFontkit(fontkit);
  // Subsetting loses most of Mukta's letters, so Mukta is embedded whole. That makes
  // the file about 400 KB.
  const font = async (file: string, subset: boolean) =>
    pdf.embedFont(await readFile(path.join(FONT_DIR, file)), { subset });
  const [heading, body, bold] = await Promise.all([
    font("AnekLatin-Regular.ttf", true),
    font("Mukta-Regular.ttf", false),
    font("Mukta-SemiBold.ttf", false),
  ]);
  const scripts = new Map<Script, ScriptFonts>();
  const shapedFont = (file: string) =>
    loadShapedFont(file, () => readFile(path.join(FONT_DIR, file)));
  for (const { name, file, shaped } of SCRIPTS) {
    if (!needed.has(name)) continue;
    const load = (weight: string) =>
      shaped
        ? shapedFont(`${file}-${weight}.ttf`)
        : font(`${file}-${weight}.ttf`, true);
    const [regular, semibold] = await Promise.all([
      load("Regular"),
      load("SemiBold"),
    ]);
    scripts.set(name, { regular, semibold });
  }
  return { heading, body, bold, scripts };
}

// `note` marks a document that isn't a real declaration, such as the sample.
export async function renderDeclarationPdf(
  document: DeclarationDocument,
  note?: string,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(declaration.docTitle);
  pdf.setCreator(copy.logo.name);
  pdf.setProducer(copy.logo.name);
  const fonts = await loadFonts(pdf, scriptsIn(document));
  const writer = new Writer(pdf, fonts);
  // Anek has Latin letters only, so a name in another script uses Mukta instead.
  const heading = (text: string) =>
    LATIN_ONLY.test(text) ? fonts.heading : fonts.body;

  writer.logo(16);
  writer.space(14);
  writer.paragraph(
    [{ text: declaration.docTitle, font: fonts.heading, color: INK }],
    SIZE.title,
  );
  writer.paragraph(
    [
      {
        text: declaration.docMeta(document.people.length, document.date),
        font: fonts.body,
        color: SUBTLE,
      },
    ],
    SIZE.small,
  );
  if (note) {
    writer.space(6);
    writer.paragraph(
      [{ text: note, font: fonts.bold, color: WARNING }],
      SIZE.small,
    );
  }

  for (const person of document.people) {
    writer.space(24);
    // A heading never sits alone at the bottom of a page.
    writer.room(SIZE.person * LEADING + SIZE.body * LEADING * 3);
    writer.paragraph(
      [{ text: person.heading, font: heading(person.heading), color: INK }],
      SIZE.person,
    );
    if (person.details.length) {
      writer.paragraph(
        [{ text: person.details.join(" · "), font: fonts.body, color: SUBTLE }],
        SIZE.small,
      );
    }
    if (!person.groups.length && !person.checks.length) {
      writer.space(4);
      writer.paragraph(
        [{ text: declaration.nothing, font: fonts.body, color: SUBTLE }],
        SIZE.small,
      );
    }
    for (const group of person.groups) {
      writer.space(10);
      writer.room(SIZE.group * LEADING + SIZE.body * LEADING * 2);
      writer.paragraph(
        [{ text: group.title, font: fonts.bold, color: SUBTLE }],
        SIZE.group,
      );
      for (const item of group.items) {
        writer.item(item.condition, item.status, item.details);
      }
    }
    if (person.checks.length) {
      writer.space(10);
      writer.room(SIZE.group * LEADING + SIZE.body * LEADING * 2);
      writer.paragraph(
        [{ text: declaration.checks.title, font: fonts.bold, color: SUBTLE }],
        SIZE.group,
      );
      for (const check of person.checks) {
        writer.paragraph(
          [
            {
              text: check.text,
              font: fonts.body,
              color: check.warning ? WARNING : SUBTLE,
            },
          ],
          SIZE.small,
        );
      }
    }
  }

  writer.space(28);
  writer.paragraph(
    [
      { text: declaration.footStrong, font: fonts.bold, color: INK },
      { text: ` ${declaration.footRest}`, font: fonts.body, color: SUBTLE },
    ],
    SIZE.foot,
  );
  writer.space(4);
  writer.paragraph(
    [{ text: declaration.footNote, font: fonts.body, color: SUBTLE }],
    SIZE.foot,
  );
  return pdf.save();
}
