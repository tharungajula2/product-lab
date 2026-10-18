// Number formats for the HUD, captions and detail panels.

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const percent = (v: number, dp = 0) => (Number.isFinite(v) ? `${v.toFixed(dp)}%` : '—');

/** Rupees: whole rupees up to a lakh, then ₹ lakh (1 lakh = 1,00,000). */
export function rupees(v: number): string {
  if (!Number.isFinite(v)) return '—';
  if (v >= 100000) return `₹${(v / 100000).toFixed(2)} lakh`;
  return `₹${Math.round(v).toLocaleString('en-IN')}`;
}

/** Tokens, compact: 1.20M, 340k. */
export function tokens(v: number): string {
  if (v >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `${Math.round(v / 1e3)}k`;
  return `${Math.round(v)}`;
}
