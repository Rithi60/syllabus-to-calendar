"use client";

import EventTable from "@/components/EventTable";
import { downloadCalendar } from "@/lib/calendar";
import type { SyllabusExtraction } from "@/lib/extract";

import { useState, useRef } from "react";

const MAX_BYTES = 4 * 1024 * 1024;

type ExtractPdfResponse = {
  fileName: string;
  pageCount: number;
  characterCount: number;
  text: string;
};

type ExtractEventsResponse = SyllabusExtraction;

export default function HomePage() {
  const [file, setFile] = useState<File | null>(null);
  const [showPasteInput, setShowPasteInput] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfResult, setPdfResult] = useState<ExtractPdfResponse | null>(null);

  const [term, setTerm] = useState("");
  const [needsTerm, setNeedsTerm] = useState(false);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [eventsResult, setEventsResult] = useState<ExtractEventsResponse | null>(null);
  const [selectedEvents, setSelectedEvents] = useState<boolean[]>([]);
  const [exportError, setExportError] = useState<string | null>(null);
  const processingFile = useRef(false);

  async function handleFileChange(nextFile: File | null) {
    if (processingFile.current) return;

    setPdfError(null);
    setPdfResult(null);
    setEventsResult(null);
    setSelectedEvents([]);
    setEventsError(null);
    setTerm("");
    setNeedsTerm(false);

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
      setPdfError("PDF must be 4 MB or smaller.");
      return;
    }

    processingFile.current = true;
    setFile(nextFile);
    setLoadingPdf(true);

    try {
      const formData = new FormData();
      formData.append("file", nextFile);

      const res = await fetch("/api/extract-pdf", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        setPdfError(data.error ?? "Failed to extract PDF text.");
        return;
      }

      const extracted = data as ExtractPdfResponse;
      setPdfResult(extracted);

      // Switch from PDF loading to event-extraction loading.
      setLoadingPdf(false);
      await handleFindDeadlines(extracted.text);
    } catch {
      setPdfError("Network error while uploading the PDF. Please try again.");
    } finally {
      setLoadingPdf(false);
      processingFile.current = false;
    }
  }

  async function handleFindDeadlines(sourceText: string) {
    if (!sourceText.trim()) return;

    setLoadingEvents(true);
    setEventsError(null);

    try {
      const res = await fetch("/api/extract-events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: sourceText,
          term: term.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setEventsResult(null);
        setEventsError(data.error ?? "Failed to extract deadlines.");
        return;
      }

      const extracted = data as ExtractEventsResponse;
      const needsAcademicYear =
        !extracted.term &&
        extracted.events.some((event) => {
          const wording = event.date_text ?? "";
          const hasMonthAndDay =
            /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+\d{1,2}\b|\b\d{1,2}[/-]\d{1,2}\b/i.test(wording);
          const hasYear = /\b(?:19|20)\d{2}\b/.test(wording);
          return !event.date && hasMonthAndDay && !hasYear;
        });

      if (needsAcademicYear) {
        setEventsResult(null);
        setSelectedEvents([]);
        setNeedsTerm(true);
        return;
      }

      setTerm(extracted.term ?? "");
      setNeedsTerm(false);
      setEventsResult(extracted);
      setSelectedEvents(
        extracted.events.map(
          (event) =>
            event.type === "exam" ||
            event.type === "project"
        )
      );
    } catch {
      setEventsError("Network error while extracting deadlines.");
    } finally {
      setLoadingEvents(false);
    }
  }

  function handleExportCalendar() {
    setExportError(null);

    try {
      const eventsToExport =
        eventsResult?.events.filter((event, index) =>
          selectedEvents[index] && Boolean(event.date)
        ) ?? [];

      downloadCalendar(
        eventsToExport,
        eventsResult?.course ?? null
      );
    } catch (error) {
      setExportError(
        error instanceof Error ? error.message : "Calendar export failed."
      );
    }
  }

  const datedSelectedCount =
    eventsResult?.events.filter((event, index) =>
      selectedEvents[index] && Boolean(event.date)
    ).length ?? 0;

  const selectedUndatedCount =
    eventsResult?.events.filter((event, index) =>
      selectedEvents[index] && !event.date
    ).length ?? 0;

  return (
    <main className="mx-auto max-w-4xl px-6 py-12 space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Syllabus to Calendar</h1>
        <p className="text-sm text-neutral-600">
          Turn any course syllabus, exam schedule, or assignment sheet into a ready-to-import .ics calendar file in under two minutes with no account needed.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-4">
        <label className="flex cursor-pointer flex-col gap-2 rounded-lg border-2 border-dashed border-neutral-300 px-6 py-5 text-sm text-neutral-700 hover:border-blue-400">
          <span className="font-medium">Choose a course PDF (max 4 MB)</span>
          <input
            type="file"
            accept=".pdf,application/pdf"
            disabled={loadingPdf || loadingEvents}
            onChange={(e) => {
              const selectedFile = e.target.files?.[0] ?? null;
              e.currentTarget.value = "";
              void handleFileChange(selectedFile);
            }}
          />
        </label>
      </div>

      {(loadingPdf || loadingEvents) && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900"
        >
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-300 border-t-blue-700" />
          <span className="font-medium">
            {loadingPdf ? "Reading PDF..." : "Finding assessments with Gemini..."}
          </span>
        </div>
      )}

      <p className="text-xs text-neutral-500">
        Works best with documents that list specific dates: such as a syllabus with a schedule table, a course calendar, or an exam sheet.
      </p>
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setShowPasteInput((current) => !current)}
          aria-expanded={showPasteInput}
          className="text-sm font-medium text-blue-700 underline"
        >
          {showPasteInput ? "Hide paste option" : "Paste schedule text instead"}
        </button>

        {showPasteInput && (
          <section className="space-y-3 rounded-lg border border-neutral-200 p-4">
            <label className="block space-y-2 text-sm">
              <span className="font-medium text-neutral-900">
                Paste your course schedule or syllabus text
              </span>
              <textarea
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                maxLength={120000}
                placeholder="Copy and paste schedule text from your course webpage..."
                rows={9}
                className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
              />
              <span className="text-xs text-neutral-500">
                {pastedText.length.toLocaleString()} / 120,000 characters
              </span>
            </label>

            <label className="flex max-w-sm flex-col gap-1 text-sm">
              <span className="font-medium text-neutral-700">
                Academic term (optional)
              </span>
              <input
                type="text"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="e.g. Spring 2027"
                className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
              />
            </label>

            <button
              type="button"
              onClick={() => handleFindDeadlines(pastedText)}
              disabled={loadingEvents || !pastedText.trim() || (needsTerm && !term.trim())}
              className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {loadingEvents ? "Finding deadlines..." : needsTerm ? "Continue" : "Find deadlines"}
            </button>
          </section>
        )}
      </div>

      {pdfError && (
        <div
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <p>{pdfError}</p>
          {file && (
            <button
              type="button"
              onClick={() => void handleFileChange(file)}
              disabled={loadingPdf || loadingEvents}
              className="mt-2 font-medium underline disabled:opacity-50"
            >
              Retry PDF extraction
            </button>
          )}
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
                <span className="font-medium text-neutral-700">Academic term (detected automatically when possible; you can edit it).</span>
                <input
                  type="text"
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  placeholder="e.g. Spring 2027"
                  className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
                />
              </label>
            <button
              type="button"
              onClick={() => handleFindDeadlines(pdfResult.text)}
              disabled={loadingEvents || (needsTerm && !term.trim())}
              className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {loadingEvents ? "Finding deadlines..." : needsTerm ? "Continue" : "Find deadlines"}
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
            Extracted Events{eventsResult.course ? ` — ${eventsResult.course}` : ""}{eventsResult.term ? ` · ${eventsResult.term}` : ""}
          </h2>

          <button
            type="button"
            onClick={handleExportCalendar}
            disabled={datedSelectedCount === 0}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-neutral-300"
          >
            Export {datedSelectedCount} events (.ics)
          </button>
          {selectedUndatedCount > 0 && (
            <p className="text-sm text-amber-700">
              {selectedUndatedCount} selected event(s) have no exact date and will stay in your review list, but will not be exported.
            </p>
          )}
          {exportError && (
            <div
              role="alert"
              className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {exportError}
            </div>
          )}
          <EventTable
            events={eventsResult.events}
            onChange={(events) =>
              setEventsResult((previous) =>
                previous ? { ...previous, events } : previous
              )
            }
            selectedEvents={selectedEvents}
            onSelectionChange={setSelectedEvents}
          />
        </section>
      )}
      <p className="text-xs text-neutral-500">
        <strong>Privacy:</strong> Detected email addresses, phone numbers, URLs, and meeting credentials are redacted before text is sent to Google Gemini’s free tier. Google may use data submitted through the free tier to improve its products.
      </p>
      <footer className="border-t border-neutral-200 pt-4 text-xs text-neutral-500">
        Built by a Purdue student · Free, independent student project (not affiliated with any university) · <a href="https://github.com/Rithi60/syllabus-to-calendar" target="_blank" rel="noreferrer" className="underline">Source on GitHub</a>
      </footer>
    </main>
  );
}
