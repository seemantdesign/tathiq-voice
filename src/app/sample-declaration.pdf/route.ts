import { sampleCopy } from "@/copy/sample";
import { sampleDocument } from "@/flow/sample";
import { renderDeclarationPdf } from "@/server/pdf/declaration-pdf";

// The same PDF a real declaration gets, for a made-up family. It holds nobody's data,
// so it's made once at build time and opens in the browser rather than downloading.
export async function GET() {
  const pdf = await renderDeclarationPdf(sampleDocument(), sampleCopy.note);
  return new Response(Buffer.from(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${sampleCopy.fileName}"`,
    },
  });
}
