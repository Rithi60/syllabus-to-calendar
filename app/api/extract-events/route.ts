import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { extractEvents } from "@/lib/extract";

const MAX_TEXT_CHARS = 120_000;

const RequestSchema = z.object({
  text: z.string().trim().min(1, "Syllabus text is required.").max(MAX_TEXT_CHARS, "Syllabus text is too long."),
  term: z.string().trim().min(1).max(80).default("Spring 2027"),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  const { text, term } = parsed.data;

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const data = await extractEvents(text, term);
      return NextResponse.json(data);
    } catch (err) {
      lastError = err;
    }
  }

  console.error("extract-events failed after retry:", lastError);
  return NextResponse.json(
    { error: "Could not extract deadlines from this syllabus. Please try again." },
    { status: 502 }
  );
}
