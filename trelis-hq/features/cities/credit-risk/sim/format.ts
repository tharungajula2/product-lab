// Indian money and percentage formats for the HUD, captions and detail panels.

/** ₹ crore with one decimal (₹ lakh below one crore; 1 crore = 100 lakh). */
export function crore(x: number): string {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1) return `₹${Math.round(x * 100)} lakh`;
  return `₹${x.toLocaleString('en-IN', { maximumFractionDigits: Math.abs(x) >= 100 ? 0 : 1 })} crore`;
}

export const pct = (x: number, dp = 1) => (Number.isFinite(x) ? `${(x * 100).toFixed(dp)}%` : '—');

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
