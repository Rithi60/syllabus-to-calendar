import { NextRequest, NextResponse } from "next/server";
import { extractText, getDocumentProxy } from "unpdf";

export const runtime = "nodejs";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a PDF file." },
        { status: 400 }
      );
    }

    const isPdfMime = file.type === "application/pdf";
    const isPdfName = file.name.toLowerCase().endsWith(".pdf");
    if (!isPdfMime && !isPdfName) {
      return NextResponse.json(
        { error: "Only PDF files are supported." },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: "That file is empty." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "PDF must be 5 MB or smaller." },
        { status: 413 }
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const pdf = await getDocumentProxy(bytes);
    const { totalPages, text } = await extractText(pdf, { mergePages: true });

    const cleanedText = (Array.isArray(text) ? text.join("\n") : text ?? "").trim();
    if (!cleanedText) {
      return NextResponse.json(
        {
          error:
            "No selectable text found in this PDF. It looks like a scanned image PDF, which isn't supported yet.",
          pageCount: totalPages,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      fileName: file.name,
      pageCount: totalPages,
      characterCount: cleanedText.length,
      text: cleanedText,
    });
  } catch (err) {
    console.error("PDF extraction error:", err);
    return NextResponse.json(
      { error: "Could not read that PDF. Make sure it isn't corrupted or password-protected." },
      { status: 500 }
    );
  }
}
