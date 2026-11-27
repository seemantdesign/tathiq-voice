import "server-only";
import type * as HarfBuzz from "harfbuzzjs";
import type { PDFPage, RGB } from "pdf-lib";

// Some Indian scripts (Bangla, Gujarati, Telugu, Kannada) need their letters joined and
// their vowel signs placed by a proper text-shaping engine, which the PDF library
// doesn't do correctly. HarfBuzz shapes the text, and each word is drawn as outlines.
// The result looks right but can't be selected or searched in the PDF.

type Glyph = HarfBuzz.GlyphPosition & { glyph: number };

export type ShapedFont = {
  kind: "shaped";
  hb: typeof HarfBuzz;
  font: HarfBuzz.Font;
  upem: number;
  // Outlines are the same every time a glyph appears, so each is worked out once.
  outlines: Map<number, HarfBuzz.SvgPathCommand[]>;
  // A word is measured and drawn more than once, so recent shapes are kept.
  shapes: Map<string, Glyph[]>;
};

// The fonts never change, so each is loaded once per server and shared by every PDF.
const loaded = new Map<string, Promise<ShapedFont>>();

export function loadShapedFont(
  file: string,
  read: () => Promise<Uint8Array>,
): Promise<ShapedFont> {
  let font = loaded.get(file);
  if (!font) {
    font = createShapedFont(read);
    // A failed load isn't kept, so the next PDF tries again.
    font.catch(() => loaded.delete(file));
    loaded.set(file, font);
  }
  return font;
}

// HarfBuzz starts itself up with a top-level await, which only a dynamic import can
// wait for. It's loaded only when a declaration needs it.
async function createShapedFont(
  read: () => Promise<Uint8Array>,
): Promise<ShapedFont> {
  const hb = await import("harfbuzzjs");
  const face = new hb.Face(new hb.Blob(await read()));
  return {
    kind: "shaped",
    hb,
    font: new hb.Font(face),
    upem: face.upem,
    outlines: new Map(),
    shapes: new Map(),
  };
}

// Shapes are for words people typed, so only a small number is kept at any time.
const MAX_SHAPES = 500;

function shape(font: ShapedFont, text: string): Glyph[] {
  const known = font.shapes.get(text);
  if (known) return known;
  const glyphs = shapeNow(font, text);
  if (font.shapes.size >= MAX_SHAPES) font.shapes.clear();
  font.shapes.set(text, glyphs);
  return glyphs;
}

function shapeNow({ hb, font }: ShapedFont, text: string): Glyph[] {
  const buffer = new hb.Buffer();
  buffer.addText(text);
  buffer.guessSegmentProperties();
  hb.shape(font, buffer);
  const infos = buffer.getGlyphInfos();
  const positions = buffer.getGlyphPositions();
  return infos.map((info, index) => ({
    glyph: info.codepoint,
    ...positions[index],
  }));
}

export function shapedWidth(font: ShapedFont, text: string, size: number) {
  const advance = shape(font, text).reduce(
    (sum, { xAdvance }) => sum + xAdvance,
    0,
  );
  return (advance * size) / font.upem;
}

function outline(font: ShapedFont, glyph: number) {
  let commands = font.outlines.get(glyph);
  if (!commands) {
    commands = font.font.glyphToJson(glyph);
    font.outlines.set(glyph, commands);
  }
  return commands;
}

// One path for the whole run, in font units. Fonts measure upwards and SVG paths
// downwards, so every y is flipped.
function runPath(font: ShapedFont, text: string) {
  let pen = 0;
  const parts: string[] = [];
  for (const { glyph, xAdvance, xOffset, yOffset } of shape(font, text)) {
    for (const { type, values } of outline(font, glyph)) {
      const points: number[] = [];
      for (let i = 0; i < values.length; i += 2) {
        points.push(pen + xOffset + values[i], -(yOffset + values[i + 1]));
      }
      parts.push(type + points.join(" "));
    }
    pen += xAdvance;
  }
  return parts.join("");
}

export function drawShaped(
  page: PDFPage,
  font: ShapedFont,
  text: string,
  { x, y, size, color }: { x: number; y: number; size: number; color: RGB },
) {
  const path = runPath(font, text);
  if (!path) return;
  page.drawSvgPath(path, {
    x,
    y,
    scale: size / font.upem,
    color,
    borderWidth: 0,
  });
}
