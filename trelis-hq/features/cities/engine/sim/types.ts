// The sim interface every city implements. Pure TypeScript: no React, no clock reads, no unseeded randomness.
// State is plain data; the RNG state lives inside it (see rng.ts).
import type { Kpis } from '../types';

export interface SimEventDef {
  id: string;
  label: string;
  description: string;
  /** Optional KPI key holding the months this event has left (shown on its button while active). */
  activeKey?: string;
  /** Unit shown beside that number on the button (default "mo"). */
  unit?: string;
}

/** What the detail panel shows for a selected thing that is not a district (a vehicle, a person, a model…). */
export interface Inspection {
  kicker: string;
  title: string;
  /** Optional status tone for the kicker. */
  tone?: 'green' | 'amber' | 'red';
  rows: [string, string][];
  note?: string;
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
  /** Optional reporting period (e.g. the bank's month). When given, KPI history keeps one point per period. */
  period?(state: S): number;
  /** Optional label for the time dock, e.g. "Year 2 · Month 3". */
  periodLabel?(state: S): string;
  /** Optional steps the page runs before the first frame, so the city opens mid-story with live numbers. */
  warmup?: number;
  /** Optional details for a selected id the city owns (anything that is not a district). */
  inspect?(state: S, id: string): Inspection | null;
}
