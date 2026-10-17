import type { LessonContent } from '../engine/lessons';
import { renderLesson } from '@/lib/notes/lesson';
import { lessons } from './content/lessons';
import { CREDIT_RISK_DISTRICTS } from './meta';
import type { DistrictId } from './content/types';

/** Renders all 18 lessons on the server, so only finished markup (no markdown, no parser) reaches the browser. */
export async function renderCreditRiskLessons(): Promise<Record<string, LessonContent>> {
  const entries = await Promise.all(
    CREDIT_RISK_DISTRICTS.map(async (d) => {
      const l = lessons[d.id as DistrictId];
      if (!l) return null;
      const [surface, deeper] = await Promise.all([renderLesson(l.surface), renderLesson(l.deeper)]);
      return [d.id, { summary: { idea: l.idea, minutes: l.minutes, verified: l.verified }, surface, deeper }] as const;
    }),
  );
  return Object.fromEntries(entries.filter((e) => e !== null));
}
