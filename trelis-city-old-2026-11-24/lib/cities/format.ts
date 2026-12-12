/** First letter upper-case: "floor" → "Floor". */
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Deep link of a city, district or building. */
export function cityHref(cityId: string, key?: string | null): string {
  return key ? `/builds/${cityId}/${key}` : `/builds/${cityId}`;
}

/** "about 50 min" / "about 1.5 h" of reading, from a word count. */
export function readingTime(words: number): string {
  const m = Math.max(1, Math.round(words / 225));
  if (m < 60) return `${m} min`;
  return `${Math.round((m / 60) * 2) / 2} h`;
}

/** Sentences that talk about the note rather than its subject: counts, sources, dates, "this section". */
const META = [
  /\b(this|the) (section|note|part|chapter|page|floor)\b/i,
  /\ball (counts|numbers|figures|data)\b/i,
  /\bcounted from\b/i,
  /\b(are|is) (real|illustrative)\b/i,
  /\bsources?\b/i,
  /\b(updated|last checked|as of)\b/i,
  /·.*\b(19|20)\d{2}\b/,
  /^(about|note|disclaimer)\b/i,
];

/** A floor's preview: its first real content sentence, skipping meta and disclaimer lines and fragments. */
export function previewLine(text: string): string {
  const sentences = text
    .split(/\n+|(?<=[.!?])\s+(?=["“(]?[A-Z0-9₹])/)
    .map((s) => s.trim())
    .filter(Boolean);
  const real = sentences.find((s) => s.split(/\s+/).length >= 4 && !META.some((re) => re.test(s)));
  const line = real ?? sentences[0] ?? text;
  return line.charAt(0).toUpperCase() + line.slice(1);
}
