"use client";

import { useState, type FormEvent } from "react";

const MAX_BYTES = 5 * 1024 * 1024;

type ExtractPdfResponse = {
  fileName: string;
  pageCount: number;
  characterCount: number;
  text: string;
};

type ExtractedEvent = {
  title: string;
  type: "exam" | "quiz" | "assignment" | "project" | "other";
  date: string | null;
  time: string | null;
  source_line: string;
};

type ExtractEventsResponse = {
  course: string | null;
  events: ExtractedEvent[];
};

export default function HomePage() {
  const [file, setFile] = useState<File | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfResult, setPdfResult] = useState<ExtractPdfResponse | null>(null);

  const [term, setTerm] = useState("Spring 2027");
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [eventsResult, setEventsResult] = useState<ExtractEventsResponse | null>(null);

  function handleFileChange(nextFile: File | null) {
    setPdfError(null);
    setPdfResult(null);
    setEventsResult(null);
    setEventsError(null);

    if (!nextFile) {
      setFile(null);
      return;
    }

    const isPdf =
      nextFile.type === "application/pdf" ||
      nextFile.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setFile(null);
      setPdfError("Only PDF files are supported.");
      return;
    }

    if (nextFile.size > MAX_BYTES) {
      setFile(null);
      setPdfError("PDF must be 5 MB or smaller.");
      return;
    }

    setFile(nextFile);
  }

  async function handleExtractPdf(e: FormEvent) {
    e.preventDefault();
    if (!file) {
      setPdfError("Choose a PDF first.");
      return;
    }

    setLoadingPdf(true);
    setPdfError(null);
    setEventsResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/extract-pdf", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setPdfResult(null);
        setPdfError(data.error ?? "Failed to extract PDF text.");
        return;
      }

      setPdfResult(data as ExtractPdfResponse);
    } catch {
      setPdfError("Network error while uploading the PDF.");
    } finally {
      setLoadingPdf(false);
    }
  }

  async function handleFindDeadlines() {
    if (!pdfResult?.text) return;

    setLoadingEvents(true);
    setEventsError(null);

    try {
      const res = await fetch("/api/extract-events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: pdfResult.text,
          term: term.trim() || "Spring 2027",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setEventsResult(null);
        setEventsError(data.error ?? "Failed to extract deadlines.");
        return;
      }

      setEventsResult(data as ExtractEventsResponse);
    } catch {
      setEventsError("Network error while extracting deadlines.");
    } finally {
      setLoadingEvents(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-12 space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Syllabus to Calendar</h1>
        <p className="text-sm text-neutral-600">
          Step 1: Upload a PDF syllabus (max 5 MB). Step 2: Extract deadlines with source lines.
        </p>
      </header>

      <form onSubmit={handleExtractPdf} className="flex flex-wrap items-center gap-4">
        <input
          type="file"
          accept=".pdf,application/pdf"
          onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
          className="block text-sm file:mr-4 file:rounded-md file:border-0 file:bg-neutral-900 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-neutral-800"
        />
        <button
          type="submit"
          disabled={!file || loadingPdf}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {loadingPdf ? "Extracting..." : "Extract Text"}
        </button>
      </form>

      {pdfError && (
        <div
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {pdfError}
        </div>
      )}

      {pdfResult && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-neutral-600">
            <span className="font-medium text-neutral-900">{pdfResult.fileName}</span>
            <span>
              {pdfResult.pageCount} pages · {pdfResult.characterCount.toLocaleString()} chars
            </span>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-neutral-700">Term</span>
              <input
                type="text"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Spring 2027"
                className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>
            <button
              type="button"
              onClick={handleFindDeadlines}
              disabled={loadingEvents}
              className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {loadingEvents ? "Finding deadlines..." : "Find deadlines"}
            </button>
          </div>

          <pre className="max-h-[320px] overflow-auto rounded-lg border border-neutral-200 bg-neutral-950 p-4 text-xs leading-relaxed text-neutral-100 whitespace-pre-wrap">
            {pdfResult.text}
          </pre>
        </section>
      )}

      {eventsError && (
        <div
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {eventsError}
        </div>
      )}

      {eventsResult && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">
            Extracted Events{eventsResult.course ? ` — ${eventsResult.course}` : ""}
          </h2>
          <ul className="space-y-2">
            {eventsResult.events.map((ev, idx) => (
              <li key={`${ev.title}-${idx}`} className="rounded-md border border-neutral-200 p-3 text-sm">
                <div className="font-medium">
                  {ev.title} <span className="text-neutral-500">({ev.type})</span>
                </div>
                <div className="text-neutral-600">
                  Date: {ev.date ?? "null"} · Time: {ev.time ?? "null"}
                </div>
                <div className="mt-1 text-xs text-neutral-500">Source: {ev.source_line}</div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
