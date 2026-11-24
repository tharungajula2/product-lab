// Per-visitor city progress in localStorage (key tg-city:<id>): the Grand Tour stop to resume at
// and the buildings already opened. Every access is wrapped: private mode or blocked storage
// just means the city does not remember.

export interface CityProgress {
  /** Tour stop to resume at (0 = the welcome, n = building n). */
  tour: number;
  /** Building keys opened at least once. */
  read: string[];
}

export const EMPTY_PROGRESS: CityProgress = { tour: 0, read: [] };

const key = (id: string) => `tg-city:${id}`;

export function loadProgress(cityId: string, keys: string[], stops: number): CityProgress {
  try {
    const raw = window.localStorage.getItem(key(cityId));
    if (!raw) return EMPTY_PROGRESS;
    const v = JSON.parse(raw) as Partial<CityProgress>;
    const known = new Set(keys);
    const tour = typeof v.tour === 'number' && Number.isFinite(v.tour) ? Math.max(0, Math.min(stops - 1, Math.floor(v.tour))) : 0;
    const read = Array.isArray(v.read) ? v.read.filter((k): k is string => typeof k === 'string' && known.has(k)) : [];
    return { tour, read };
  } catch {
    return EMPTY_PROGRESS;
  }
}

export function saveProgress(cityId: string, p: CityProgress) {
  try {
    window.localStorage.setItem(key(cityId), JSON.stringify(p));
  } catch {
    /* storage blocked: the city still works, it just won't remember */
  }
}
