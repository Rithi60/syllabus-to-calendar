"use client";

import { useState, type FormEvent } from "react";

const MAX_BYTES = 5 * 1024 * 1024;

type ExtractResponse = {
  fileName: string;
  pageCount: number;
  characterCount: number;
  text: string;
};

export default function HomePage() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ExtractResponse | null>(null);

  function handleFileChange(nextFile: File | null) {
    setError(null);
    setResult(null);

    if (!nextFile) {
      setFile(null);
      return;
    }

    const isPdf =
      nextFile.type === "application/pdf" ||
      nextFile.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setFile(null);
      setError("Only PDF files are supported.");
      return;
    }

    if (nextFile.size > MAX_BYTES) {
      setFile(null);
      setError("PDF must be 5 MB or smaller.");
      return;
    }

    setFile(nextFile);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Choose a PDF first.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/extract-pdf", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setResult(null);
        setError(data.error ?? "Failed to extract PDF text.");
        return;
      }

      setResult(data as ExtractResponse);
    } catch {
      setError("Network error while uploading the PDF.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-12 space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Syllabus to Calendar</h1>
        <p className="text-sm text-neutral-600">
          Step 1: Upload a text-based PDF syllabus (max 5 MB) to preview extracted text.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-4">
        <input
          type="file"
          accept=".pdf,application/pdf"
          onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
          className="block text-sm file:mr-4 file:rounded-md file:border-0 file:bg-neutral-900 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-neutral-800"
        />
        <button
          type="submit"
          disabled={!file || loading}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {loading ? "Extracting..." : "Extract Text"}
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {result && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-neutral-600">
            <span className="font-medium text-neutral-900">{result.fileName}</span>
            <span>
              {result.pageCount} pages · {result.characterCount.toLocaleString()} chars
            </span>
          </div>
          <pre className="max-h-[480px] overflow-auto rounded-lg border border-neutral-200 bg-neutral-950 p-4 text-xs leading-relaxed text-neutral-100 whitespace-pre-wrap">
            {result.text}
          </pre>
        </section>
      )}
    </main>
  );
}
