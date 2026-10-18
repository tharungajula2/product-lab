import { nextRandom, seedState } from '../../engine/sim/rng';
import type { Kpis } from '../../engine/types';
import { RULES } from './rules';

// The living valley: batches of loans ("trains") leave The Source, travel the rail line station by
// station, and the model grows as they reach the Arena. The Weather Station watches drift build.
// Pure TypeScript: no React, no clock reads, no Math.random. The RNG state lives in the state.
// One sim minute per step. Never mutates its input.
//
// A train in `stage` k (0..10) is travelling the leg from station k to k+1; stage 11 is the short
// dwell at the Weather Station, where the batch is scored and leaves the valley.

export const LAST_STAGE = RULES.stations - 1;
/** Station indexes that matter to the sim (docs/CITIES.md §6). */
export const STATION = { source: 0, sorting: 1, lookout: 2, forge: 3, dam: 4, training: 5, arena: 6, balance: 7, test: 8, lighthouse: 9, harbour: 10, weather: 11 } as const;

export type TrainKind = 'data' | 'retrain';

export interface Train {
  id: number;
  kind: TrainKind;
  stage: number;
  /** Minutes left on this leg, and the length of the leg. */
  left: number;
  dur: number;
  rows: number;
  defaults: number;
  born: number;
}

export interface Valley {
  minutes: number;
  rng: number;
  nextId: number;
  trains: Train[];
  /** Rows the model has learned from, and batches that have reached each station. */
  modelRows: number;
  defaultsSeen: number;
  arrivals: number[];
  rowsAt: number[];
  forged: number;
  scored: number;
  /** PSI added by drift since the model was last deployed. */
  driftAcc: number;
  version: number;
  retrains: number;
  retraining: boolean;
  stormUntil: number;
  leakUntil: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function createValley(seed: number): Valley {
  let s: Valley = {
    minutes: 0,
    rng: seedState(seed),
    nextId: 1,
    trains: [],
    modelRows: RULES.startRows,
    defaultsSeen: Math.round(RULES.startRows * RULES.defaultRate),
    arrivals: Array.from({ length: RULES.stations }, () => 0),
    rowsAt: Array.from({ length: RULES.stations }, () => 0),
    forged: 0,
    scored: 0,
    driftAcc: 0,
    version: 1,
    retrains: 0,
    retraining: false,
    stormUntil: 0,
    leakUntil: 0,
  };
  // Warm up four hours so the first frame already has trains along the line and numbers to show.
  for (let i = 0; i < 240; i++) s = stepValley(s);
  return s;
}

/** Features kept so far: the Forge keeps one more input every few batches, up to the project's ten. */
export function featuresKept(forged: number): number {
  return Math.min(RULES.featuresCap, RULES.startFeatures + Math.floor(forged / RULES.batchesPerFeature));
}

/** The toy learning curve: AUC climbs from a coin toss towards the project's 0.692 as rows and inputs grow. */
export function honestAuc(modelRows: number, features: number): number {
  const learn = 1 - Math.exp(-modelRows / RULES.learnRows);
  const inputs = RULES.featureFloor + (1 - RULES.featureFloor) * (features / RULES.featuresCap);
  return 0.5 + (RULES.aucCap - 0.5) * learn * inputs;
}

/** AUC lost because the population has drifted. */
export function driftLoss(psi: number): number {
  return clamp((psi - RULES.psiWatch) * RULES.driftLossSlope, 0, RULES.driftMaxLoss);
}

export const psiOf = (s: Valley) => RULES.psiBase + s.driftAcc;
export const leaking = (s: Valley) => s.minutes < s.leakUntil;

/** The AUC the world sees right now: honest, minus drift, or suspiciously perfect during a leak. */
export function liveAuc(s: Valley): number {
  if (leaking(s)) return RULES.leakAuc;
  return honestAuc(s.modelRows, featuresKept(s.forged)) - driftLoss(psiOf(s));
}

export function stepValley(prev: Valley): Valley {
  const minutes = prev.minutes + 1;
  let rng = prev.rng;
  const draw = () => {
    const [v, n] = nextRandom(rng);
    rng = n;
    return v;
  };
  const range = (lo: number, hi: number) => lo + draw() * (hi - lo);

  const arrivals = prev.arrivals.slice();
  const rowsAt = prev.rowsAt.slice();
  let { modelRows, defaultsSeen, forged, scored, driftAcc, version, retrains, retraining, nextId } = prev;
  const trains = prev.trains.map((t) => ({ ...t }));

  // Intake: a new batch leaves The Source.
  const dataTrains = trains.filter((t) => t.kind === 'data').length;
  if (dataTrains < RULES.maxBatches && draw() < RULES.intakeChance) {
    const rowsInBatch = Math.round(range(RULES.batchRows[0], RULES.batchRows[1]));
    const mean = rowsInBatch * RULES.defaultRate;
    const spread = Math.sqrt(rowsInBatch * RULES.defaultRate * (1 - RULES.defaultRate));
    const defaults = Math.max(0, Math.round(mean + (draw() + draw() + draw() - 1.5) * 2 * spread));
    const dur = Math.round(range(RULES.legMin[0], RULES.legMin[1]));
    trains.push({ id: nextId++, kind: 'data', stage: 0, left: dur, dur, rows: rowsInBatch, defaults, born: minutes });
    arrivals[STATION.source] += 1;
    rowsAt[STATION.source] += rowsInBatch;
  }

  // Drift builds all the time, and fast in a storm.
  const storm = minutes < prev.stormUntil;
  driftAcc += (storm ? RULES.stormRate : RULES.driftRate) * (0.6 + 0.8 * draw());

  // Trains move on.
  const next: Train[] = [];
  for (const t of trains) {
    t.left -= 1;
    if (t.left > 0) {
      next.push(t);
      continue;
    }
    if (t.stage >= LAST_STAGE) {
      // Scored at the Weather Station: leaves the valley.
      if (t.kind === 'data') scored += t.rows;
      continue;
    }
    // Arrives at the next station.
    t.stage += 1;
    const at = t.stage;
    arrivals[at] += 1;
    rowsAt[at] += t.rows;
    if (t.kind === 'data') {
      if (at === STATION.forge) forged += 1;
      if (at === STATION.arena) {
        modelRows += t.rows;
        defaultsSeen += t.defaults;
      }
    } else if (at === STATION.harbour) {
      // The retrained model is deployed: drift resets.
      driftAcc = 0;
      version += 1;
      retraining = false;
      continue;
    }
    t.dur = at === LAST_STAGE ? RULES.dwellMin : Math.round(range(RULES.legMin[0], RULES.legMin[1]));
    t.left = t.dur;
    next.push(t);
  }

  // The Weather Station calls for a retrain once PSI crosses the shift line.
  if (!retraining && RULES.psiBase + driftAcc >= RULES.psiShift) {
    const dur = Math.round(range(RULES.legMin[0], RULES.legMin[1]));
    next.push({ id: nextId++, kind: 'retrain', stage: STATION.training, left: dur, dur, rows: Math.round(modelRows * 0.25), defaults: 0, born: minutes });
    retraining = true;
    retrains += 1;
  }

  return {
    ...prev,
    minutes,
    rng,
    nextId,
    trains: next,
    modelRows,
    defaultsSeen,
    arrivals,
    rowsAt,
    forged,
    scored,
    driftAcc,
    version,
    retrains,
    retraining,
  };
}

// ── Events ─────────────────────────────────────────────────────────────────────────────────

/** A drift storm: the population shifts fast for a while, PSI climbs and a retrain becomes necessary. */
export function driftStorm(s: Valley): Valley {
  return { ...s, stormUntil: s.minutes + RULES.stormMinutes };
}

/** A data leak: an input from the future slips in, and the toy model scores suspiciously near perfectly. */
export function dataLeak(s: Valley): Valley {
  return { ...s, leakUntil: s.minutes + RULES.leakMinutes };
}

// ── Numbers ────────────────────────────────────────────────────────────────────────────────

export function valleyKpis(s: Valley): Kpis {
  const psi = psiOf(s);
  const auc = liveAuc(s);
  const hoursLeft = (until: number) => (until > s.minutes ? Math.ceil((until - s.minutes) / 60) : 0);
  const features = featuresKept(s.forged);
  return {
    rows: s.modelRows,
    features,
    auc,
    gini: 2 * auc - 1,
    psi,
    honestAuc: honestAuc(s.modelRows, features),
    open: s.trains.length,
    retrainNeeded: s.retraining ? 1 : 0,
    retrains: s.retrains,
    version: s.version,
    scored: s.scored,
    forged: s.forged,
    defaultRate: s.modelRows ? (s.defaultsSeen / s.modelRows) * 100 : 0,
    stormHours: hoursLeft(s.stormUntil),
    leakHours: hoursLeft(s.leakUntil),
    psiLevel: psi >= RULES.psiShift ? 2 : psi >= RULES.psiWatch ? 1 : 0,
    month: Math.floor(s.minutes / RULES.monthMinutes),
    arrivedSource: s.arrivals[STATION.source],
    arrivedSorting: s.arrivals[STATION.sorting],
    rowsSorting: s.rowsAt[STATION.sorting],
    arrivedArena: s.arrivals[STATION.arena],
    arrivedTest: s.arrivals[STATION.test],
    arrivedHarbour: s.arrivals[STATION.harbour],
  };
}
