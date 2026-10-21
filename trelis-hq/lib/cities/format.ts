/** First letter upper-case: "floor" → "Floor". */
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Heading id of a building in Reading mode: `<district>--<building>`. */
export function buildingAnchor(key: string): string {
  return key.replace('/', '--');
}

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
