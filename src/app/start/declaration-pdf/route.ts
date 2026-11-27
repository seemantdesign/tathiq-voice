import { connection } from "next/server";
import { copy } from "@/copy/en";
import { savedDocument } from "@/server/chat/service";
import { logServerError } from "@/server/log";
import { renderDeclarationPdf } from "@/server/pdf/declaration-pdf";

// Only the browser holding the session's cookie gets its declaration.
export async function GET() {
  await connection();
  try {
    const document = await savedDocument();
    if (!document) return new Response(null, { status: 404 });
    const pdf = await renderDeclarationPdf(document);
    return new Response(Buffer.from(pdf), {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="${copy.declaration.pdfFileName(document.isoDate)}"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    logServerError("declaration pdf", error);
    return new Response(null, { status: 500 });
  }
}
