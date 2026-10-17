// Loop timing maths for the fixed-step sim, kept pure so it can be tested.
// The rAF loop in `store.ts` feeds real frame times in; this decides how many sim steps to run.

export const SPEEDS = [0, 1, 10, 60] as const;
export type Speed = (typeof SPEEDS)[number];

/** Real milliseconds per sim step at 1×. One step is one sim minute, so a sim day lasts 24 real minutes at 1×. */
export const STEP_MS = 1000;
/** Longest real frame we account for: a tab waking from sleep must not run hours of sim in one go. */
export const MAX_FRAME_MS = 250;
/** Cap on steps per frame so a slow device never spirals. */
export const MAX_STEPS_PER_FRAME = 240;

export interface Advance {
  steps: number;
  /** Leftover sim time (ms) carried to the next frame. */
  carry: number;
}

/** How many fixed steps to run for one real frame of `frameMs` at `speed`, given the carried remainder. */
export function stepsForFrame(carry: number, frameMs: number, speed: number, stepMs = STEP_MS): Advance {
  if (speed <= 0 || !Number.isFinite(frameMs) || frameMs <= 0) return { steps: 0, carry };
  const budget = carry + Math.min(frameMs, MAX_FRAME_MS) * speed;
  const whole = Math.floor(budget / stepMs);
  if (whole > MAX_STEPS_PER_FRAME) return { steps: MAX_STEPS_PER_FRAME, carry: 0 };
  return { steps: whole, carry: budget - whole * stepMs };
}

/** True when enough real time has passed since the last UI publish (~10 Hz by default). */
export function shouldPublish(nowMs: number, lastMs: number, hz = 10): boolean {
  return nowMs - lastMs >= 1000 / hz;
}

/** Sim clock from a step count: day number (from 1) and hour of day as a float. */
export function clockFromMinutes(minutes: number): { day: number; hour: number } {
  const m = Math.max(0, minutes);
  return { day: Math.floor(m / 1440) + 1, hour: (m % 1440) / 60 };
}

/** Daylight from 0 (night) to 1 (full day) for an hour of day, with soft dawn and dusk. Sunrise 6, sunset 19. */
export function daylight(hour: number, sunrise = 6, sunset = 19): number {
  const d = (hour - sunrise) / (sunset - sunrise);
  if (d <= 0 || d >= 1) return 0;
  const el = Math.sin(Math.PI * d);
  const x = Math.min(1, el / 0.3);
  return x * x * (3 - 2 * x);
}
