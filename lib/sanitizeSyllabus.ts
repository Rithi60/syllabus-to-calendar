export function sanitizeAndFilterSyllabus(rawText: string): string {
  if (!rawText) return "";

  return rawText
    .replace(/\b(?:https?:\/\/|www\.)[^\s<>"']+/gi, "[REDACTED_URL]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED_EMAIL]")
    .replace(
      /(?<!\d)(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)/g,
      "[REDACTED_PHONE]"
    )
    .replace(
      /\b(?:meeting\s*(?:id|passcode|password)|passcode|password)\s*[:#-]?\s*[A-Z0-9-]{4,}/gi,
      "[REDACTED_MEETING_DETAIL]"
    );
}
