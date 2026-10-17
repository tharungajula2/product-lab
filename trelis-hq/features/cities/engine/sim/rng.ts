// Seeded mulberry32. The RNG state is a plain 32-bit number kept inside the sim state,
// so a run is fully reproducible from its seed and a saved state resumes exactly.

/** Turns any integer seed into a non-zero 32-bit state. */
export function seedState(seed: number): number {
  let h = (Math.trunc(seed) ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h === 0 ? 0x6d2b79f5 : h;
}

/** One draw: a float in [0, 1) and the next state. Pure. */
export function nextRandom(state: number): [number, number] {
  const s = (state + 0x6d2b79f5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, s];
}

/** A float in [min, max) and the next state. */
export function nextRange(state: number, min: number, max: number): [number, number] {
  const [v, s] = nextRandom(state);
  return [min + v * (max - min), s];
}

/** An integer in [0, n) and the next state. */
export function nextInt(state: number, n: number): [number, number] {
  const [v, s] = nextRandom(state);
  return [Math.min(n - 1, Math.floor(v * n)), s];
}
