const DATE_PATTERN =
  /\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\b|\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b|\b\d{4}-\d{2}-\d{2}\b|\b(?:Week|Wk)\s*\d{1,2}\b|\b(?:Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?)\b|\b(?:every|each)\s+(?:Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?)\b/i;

export function sanitizeAndFilterSyllabus(rawText: string): string {
  if (!rawText) return "";

  const cleaned = rawText
    .replace(/\b(?:https?:\/\/|www\.)[^\s<>"']+/gi, "[REDACTED_URL]")
    .replace(
      /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
      "[REDACTED_EMAIL]"
    )
    .replace(
      /(?<!\d)(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)/g,
      "[REDACTED_PHONE]"
    )
    .replace(
      /\b(?:meeting\s*(?:id|passcode|password)|passcode|password)\s*[:#-]?\s*[A-Z0-9-]{4,}/gi,
      "[REDACTED_MEETING_DETAIL]"
    );

  const lines = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const matchingIndices = new Set<number>();

  lines.forEach((line, index) => {
    if (DATE_PATTERN.test(line)) {
      matchingIndices.add(index);
      if (index > 0) matchingIndices.add(index - 1);
      if (index < lines.length - 1) matchingIndices.add(index + 1);
    }
  });

  if (matchingIndices.size === 0) return "";

  // Retain opening course and semester context.
  for (let index = 0; index < Math.min(8, lines.length); index++) {
    matchingIndices.add(index);
  }

  return [...matchingIndices]
    .sort((a, b) => a - b)
    .map((index) => lines[index])
    .join("\n");
}
