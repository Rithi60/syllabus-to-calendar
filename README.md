# Syllabus to Calendar

Turn any university syllabus, exam schedule, or assignment sheet into a clean, ready-to-import `.ics` calendar file in under two minutes, with no account or calendar OAuth permissions required.

**Live Demo:** [syllabus-to-calendar-pearl.vercel.app](https://vercel.app)

---

## Why I Built This

At the start of every semester, students spend a significant amount of time manually copying exam dates, project milestones, and lab deadlines from static PDFs and course webpages into Google, Apple, or Outlook Calendar.

Existing tools tend to fall short in two ways:
1. **Heavy permissions:** Many ask for full read/write OAuth access to your personal calendar just to add a semester's worth of events.
2. **Brittle parsing:** Real course documents rarely follow a single template. Dates appear across separate HTML schedules, lack explicit end times, use date ranges (e.g., `"Oct 19-22"`), or list midterms as `"TBD"`.

**Syllabus to Calendar** treats course documents as a multi-input extraction pipeline with a human-in-the-loop review step, exporting a standard `.ics` file that works natively across calendar clients without storing user accounts or calendar tokens.

---

## System Architecture

```text
  [ PDF Upload (<= 4 MB) ] --> POST /api/extract-pdf --+
                                                       +--> lib/sanitizeSyllabus.ts
  [ Pasted Schedule Text ] ----------------------------+             |
                                                                     v
  [ Download .ics File ]  <-- Editable Review Table <-- POST /api/extract-events
                                     ^                   (Gemini + Zod Schema)
                                     |
                        [ Sample Syllabus (0ms / Static) ]
```

### Key Engineering Decisions & Trade-Offs

* **Chained Auto-Extraction Pipeline:** Uploading a PDF automatically triggers `/api/extract-pdf` followed by `/api/extract-events` with stage-specific loading feedback (`Reading PDF...` to `Finding assessments with Gemini...`). A `useRef` lock (`processingFile`) prevents duplicate concurrent requests if a user double-clicks or re-triggers an upload.
* **Local Privacy Sanitization (`lib/sanitizeSyllabus.ts`):** Because free-tier LLM APIs may retain submitted prompts for model improvement, raw syllabus text is sanitized locally *before* leaving the server. The sanitizer redacts email addresses, phone numbers, URLs, and Zoom/meeting passcodes, strips non-date prose paragraphs, and avoids logging raw document text. *(Trade-off: Regex redaction reduces exposure of PII and lowers token usage, though it does not guarantee 100% anonymization.)*
* **Strict Schema Validation (`Zod` + Structured Outputs):** Rather than parsing free-form markdown from Gemini, `/api/extract-events` enforces a strict Zod schema with a fixed category enum (`exam`, `quiz`, `assignment`, `project`, `presentation`, `lab`, `admin`, `other`), nullable dates/times, and a `source_line` quote field so users can verify every extracted row against the original text.
* **Date Integrity:** Early testing on my own and my friends' university syllabi revealed that LLMs tend to guess exact dates when given ranges (`"Oct 19-22"`) or invent times for `"TBD"` exams. The extraction prompt and schema explicitly preserve original range text and keep undated items nullable, preventing invalid rows from entering the `.ics` export while keeping them visible during review.
* **Multi-Input Support & Payload Caps:** Many courses publish schedules on HTML webpages rather than inside the syllabus PDF. Alongside PDF uploads (capped at **4 MB** to stay safely beneath Vercel's 4.5 MB serverless body limit), a **Paste schedule text** path (up to 120,000 characters) feeds directly into `/api/extract-events`.
* **Zero-OAuth `.ics` Export:** Generating a client-side `.ics` file prefixed with the course code (e.g., `MA 166: Exam 2`) avoids Google/Microsoft OAuth verification overhead and keeps user calendar data completely private.

---

## Testing & Iteration Findings

During iterative testing across real university course documents (including multi-exam STEM syllabi, HTML course calendars, and schedules with undated milestones), several edge cases shaped the current design:

| Edge Case Encountered | Root Cause | Resolution |
| :--- | :--- | :--- |
| **Missing end times** on exams (`"Wed Feb 9, 6:30pm"`) | Duration rules were written once in a header note (*"each midterm is 1 hour"*) rather than per row | Updated extraction logic to infer end times from document-level duration rules when explicit end times are omitted |
| **Date ranges turned into fake dates** (`"Oct 19-22"` turning into `Oct 19`) | Parser forced every assessment into a single `YYYY-MM-DD` field | Added nullable date handling and preserved raw range text so unconfirmed dates are never silently exported |
| **Cluttered exports** (grade appeal / drop deadlines mixed with exams) | All extracted items were selected by default | Added category filtering with `exam` and `project` selected by default |
| **macOS `.ics` friction** | Double-clicking `.ics` opens Apple Calendar by default even for Google Calendar users | Prefixed event titles with course codes and paired downloads with clear import steps for Google, Apple, and Outlook |

---

## Tech Stack

* **Framework:** Next.js (App Router), React, TypeScript
* **Styling:** Tailwind CSS
* **AI & Validation:** Google GenAI SDK (`gemini-2.5-flash-lite`), Zod
* **PDF Parsing:** Server-side PDF text extraction (`/api/extract-pdf`)
* **Deployment & Observability:** Vercel, Vercel Web Analytics

---

## Known Limitations & Roadmap

* **Scanned / Image-Only PDFs:** Text extraction currently relies on selectable text layers; scanned PDFs without OCR are not yet supported.
* **Recurring Weekly Assignments:** Weekly homework rows with identical cadence are intentionally omitted in favor of major assessments, exams, and project milestones.
* **Upcoming:**
  * [ ] Pre-parsed **Sample Syllabus** mode (0ms load, zero API quota usage for quick demos)
  * [ ] Friendly `429` rate-limit recovery banner for free-tier API spikes
  * [ ] Vitest unit test suite covering `sanitizeSyllabus.ts`, term detection, and `.ics` generation
  * [ ] Accuracy benchmarking across 10+ multi-department syllabi
