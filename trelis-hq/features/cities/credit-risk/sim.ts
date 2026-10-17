import type { CitySim } from '../engine/sim/types';
import { nextRandom, seedState } from '../engine/sim/rng';

// Session 3: an ambient clock only (day and night, people and traffic). Session 4 replaces this
// with the living bank ported from features/credit-risk-city/engine/sim and living/bank.ts.

export interface AmbientState {
  minutes: number;
  rng: number;
}

export const creditRiskSim: CitySim<AmbientState> = {
  init: (seed) => {
    const [, rng] = nextRandom(seedState(seed));
    // Day 1, 9:30 in the morning: warm daylight on arrival.
    return { minutes: 9 * 60 + 30, rng };
  },
  step: (s) => ({ ...s, minutes: s.minutes + 1 }),
  minutes: (s) => s.minutes,
  kpis: () => ({}),
  events: [],
  apply: (s) => s,
};
