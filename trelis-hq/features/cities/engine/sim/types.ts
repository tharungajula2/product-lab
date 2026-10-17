// The sim interface every city implements. Pure TypeScript: no React, no clock reads, no unseeded randomness.
// State is plain data; the RNG state lives inside it (see rng.ts).
import type { Kpis } from '../types';

export interface SimEventDef {
  id: string;
  label: string;
  description: string;
}

export interface CitySim<S> {
  /** A fresh state from a seed. Same seed, same run. */
  init(seed: number): S;
  /** One fixed step (one sim minute). Must not mutate its input. */
  step(state: S): S;
  /** Sim minutes since the start, for the clock and day/night. */
  minutes(state: S): number;
  /** Headline numbers for the HUD and tour captions. Computed, never typed. */
  kpis(state: S): Kpis;
  /** Events a visitor can trigger. */
  events: SimEventDef[];
  apply(state: S, eventId: string): S;
}
