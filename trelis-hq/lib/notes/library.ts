import type { DocumentMeta } from './markdown';
import { TOPIC_ORDER, type SubjectId } from './subjects';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-09-30" → "30 Sep 2026". Unknown shapes pass through unchanged. */
export function formatDate(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso;
  const month = MONTHS[parseInt(m[2], 10) - 1];
  return month ? `${parseInt(m[3], 10)} ${month} ${m[1]}` : iso;
}

/** "12 min read" → "12 min". */
export function minutesLabel(readTime: string): string {
  return readTime.replace(/\s*read$/, '');
}

export function groupBySubject(docs: DocumentMeta[]): Record<SubjectId, DocumentMeta[]> {
  const groups = Object.fromEntries(TOPIC_ORDER.map((id) => [id, [] as DocumentMeta[]])) as Record<SubjectId, DocumentMeta[]>;
  for (const doc of docs) groups[doc.subject].push(doc);
  return groups;
}

/** Previous and next note inside the same subject, in library order. */
export function subjectNeighbours(docs: DocumentMeta[], slug: string) {
  const current = docs.find((d) => d.slug === slug);
  if (!current) return { prev: null, next: null };
  const same = docs.filter((d) => d.subject === current.subject);
  const i = same.findIndex((d) => d.slug === slug);
  return { prev: same[i - 1] ?? null, next: same[i + 1] ?? null };
}
