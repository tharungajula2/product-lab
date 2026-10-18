import type { LessonContent } from '../engine/lessons';
import { renderLesson } from '@/lib/notes/lesson';
import { lessons } from './content/lessons';
import { ML_DISTRICTS } from './meta';
import type { DistrictId } from './content/types';

/** Renders all 12 lessons on the server, so only finished markup (no markdown, no parser) reaches the browser. */
export async function renderMlLessons(): Promise<Record<string, LessonContent>> {
  const entries = await Promise.all(
    ML_DISTRICTS.map(async (d) => {
      const l = lessons[d.id as DistrictId];
      const [surface, deeper] = await Promise.all([renderLesson(l.surface), renderLesson(l.deeper)]);
      return [d.id, { summary: { idea: l.idea, minutes: l.minutes, verified: l.verified }, surface, deeper }] as const;
    }),
  );
  return Object.fromEntries(entries);
}
