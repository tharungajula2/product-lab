// Number formats for the HUD, captions and detail panels.

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const percent = (v: number, dp = 0) => (Number.isFinite(v) ? `${v.toFixed(dp)}%` : '—');

/** Rows, compact in lakh: 84k, 1.24 lakh, 12.4 lakh. */
export function rows(v: number): string {
  if (!Number.isFinite(v)) return '—';
  if (v >= 1_000_000) return `${(v / 100_000).toFixed(1)} lakh`;
  if (v >= 100_000) return `${(v / 100_000).toFixed(2)} lakh`;
  if (v >= 1_000) return `${Math.round(v / 1_000)}k`;
  return `${Math.round(v)}`;
}

/** AUC, Gini and PSI to three places. */
export const score = (v: number) => (Number.isFinite(v) ? v.toFixed(3) : '—');
