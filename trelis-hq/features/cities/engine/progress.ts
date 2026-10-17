// Per-city progress in localStorage: districts read, last tour stop, visit streak.
// Every read and write is wrapped in try/catch and the city works with storage empty or blocked.
// No React and no three.js here, so the Lab page can show progress without loading a city.

export interface CityProgress {
  read: string[];
  lastStop: number;
  streak: { last: string; days: number };
}

export const EMPTY_PROGRESS: CityProgress = { read: [], lastStop: -1, streak: { last: '', days: 0 } };

export const progressKey = (cityId: string) => `tg-city:${cityId}`;

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Whole days from one YYYY-MM-DD to another (calendar days, safe across DST). */
export function daysBetween(from: string, to: string): number {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
  return Math.round((b - a) / 86400000);
}

/** A visit today: same day keeps the streak, the next day extends it, a gap restarts it at 1. */
export function visit(streak: CityProgress['streak'], today: string): CityProgress['streak'] {
  if (!streak.last) return { last: today, days: 1 };
  const gap = daysBetween(streak.last, today);
  if (gap <= 0) return streak;
  if (gap === 1) return { last: today, days: streak.days + 1 };
  return { last: today, days: 1 };
}

/** Accepts anything from storage and returns a valid progress object. */
export function parseProgress(raw: string | null, validIds?: readonly string[]): CityProgress {
  if (!raw) return EMPTY_PROGRESS;
  try {
    const v = JSON.parse(raw) as Partial<CityProgress>;
    const read = Array.isArray(v.read) ? v.read.filter((x): x is string => typeof x === 'string') : [];
    const lastStop = typeof v.lastStop === 'number' && Number.isFinite(v.lastStop) ? v.lastStop : -1;
    const s = v.streak;
    const streak =
      s && typeof s.last === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.last) && typeof s.days === 'number' && s.days >= 0
        ? { last: s.last, days: Math.floor(s.days) }
        : EMPTY_PROGRESS.streak;
    return {
      read: [...new Set(validIds ? read.filter((x) => validIds.includes(x)) : read)],
      lastStop,
      streak,
    };
  } catch {
    return EMPTY_PROGRESS;
  }
}

export function loadProgress(cityId: string, validIds?: readonly string[]): CityProgress {
  try {
    return parseProgress(window.localStorage.getItem(progressKey(cityId)), validIds);
  } catch {
    return EMPTY_PROGRESS;
  }
}

export function saveProgress(cityId: string, p: CityProgress): void {
  try {
    window.localStorage.setItem(progressKey(cityId), JSON.stringify(p));
  } catch {
    // Storage full or blocked: progress simply isn't kept.
  }
}
