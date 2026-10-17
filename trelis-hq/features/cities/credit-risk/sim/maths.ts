import { RULES, type Segment } from './rules';

// The bank's formulas as small pure functions, each one testable by hand.
// Roll rates and recoveries are ported from the first city's engine (formerly engine/sim/rollrates.ts and ecl.ts).

export type Stage = 1 | 2 | 3;

export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

// ── Roll rates: how a 12-month PD becomes month-by-month missed payments ──────────────────────

export interface Row {
  miss: number;
  cure: number;
  stay: number;
}

/** Monthly transition out of bucket b (0 = current, 1 = 1–30, 2 = 31–60, 3 = 61–90 days past due) for propensity s. */
export function transitionRow(b: number, s: number): Row {
  const miss = Math.min(RULES.rollMissCap, s * RULES.rollMissWeights[b]);
  const rest = 1 - miss;
  if (b === 0) return { miss, cure: 0, stay: rest };
  const alpha = RULES.rollCureShares[b];
  return { miss, cure: alpha * rest, stay: (1 - alpha) * rest };
}

/** Chance of rolling from current all the way to 90+ days past due within `months`. */
export function absorbProbability(s: number, months = 12): number {
  let v = [1, 0, 0, 0, 0];
  for (let m = 0; m < months; m++) {
    const n = [0, 0, 0, 0, v[4]];
    for (let b = 0; b < 4; b++) {
      if (v[b] === 0) continue;
      const r = transitionRow(b, s);
      n[b + 1] += v[b] * r.miss;
      n[0] += v[b] * r.cure;
      n[b] += v[b] * r.stay;
    }
    v = n;
  }
  return v[4];
}

const calibrated = new Map<string, number>();

/** The propensity s whose 12-month default rate equals `pd` (bisection; memoised, so still pure). */
export function calibrate(pd: number): number {
  const key = pd.toPrecision(4);
  const hit = calibrated.get(key);
  if (hit !== undefined) return hit;
  const sMax = RULES.rollMissCap / Math.min(...RULES.rollMissWeights);
  let s = sMax;
  if (absorbProbability(sMax) >= pd) {
    let lo = 0, hi = sMax;
    for (let i = 0; i < 50; i++) {
      const mid = (lo + hi) / 2;
      if (absorbProbability(mid) < pd) lo = mid;
      else hi = mid;
    }
    s = (lo + hi) / 2;
  }
  calibrated.set(key, s);
  return s;
}

// ── PD, LGD, EAD and ECL ─────────────────────────────────────────────────────────────────────

/** 12-month PD for a grade under a scenario multiplier, floored and capped. */
export function pdFor(grade: number, macro: number): number {
  return clamp(RULES.gradePd[grade] * macro, RULES.pdFloor, RULES.pdCap);
}

/** Chance of defaulting at some point over `years` with a constant annual PD. */
export function lifetimePd(pd12: number, years: number): number {
  return 1 - Math.pow(1 - pd12, Math.max(1, years));
}

/** Net cash the bank expects back from a defaulted exposure: collateral first, a little of the rest, minus costs. */
export function netRecovery(ead: number, collateral: number): number {
  const secured = Math.min(ead, collateral);
  const unsecured = RULES.unsecuredRecoveryRate * Math.max(0, ead - collateral);
  return Math.max(0, secured + unsecured - RULES.recoveryCostRate * ead);
}

/** Loss given default: the share of EAD not recovered. `collateral` is already after haircut and value index. */
export function lgdFor(ead: number, collateral: number): number {
  if (ead <= 0) return 0;
  return clamp(1 - netRecovery(ead, collateral) / ead, 0, 1);
}

/**
 * Expected credit loss by stage (IFRS 9 / RBI ECL, simplified and undiscounted):
 * Stage 1 = 12-month PD × LGD × EAD; Stage 2 = lifetime PD × LGD × EAD; Stage 3 = LGD × EAD (default has happened).
 */
export function ecl(stage: Stage, pd12: number, lgd: number, ead: number, yearsLeft: number): number {
  if (stage === 3) return lgd * ead;
  const pd = stage === 1 ? pd12 : lifetimePd(pd12, yearsLeft);
  return pd * lgd * ead;
}

// ── Capital ──────────────────────────────────────────────────────────────────────────────────

/** Risk weight of one loan under the standardised approach. */
export function riskWeight(segment: Segment, stage: Stage, balance: number, allowance: number): number {
  if (stage !== 3) return RULES.riskWeights[segment];
  const covered = balance > 0 ? allowance / balance : 1;
  return covered < RULES.defaultedProvisionThreshold ? RULES.defaultedRwLow : RULES.defaultedRwHigh;
}

/** Exposure counted for capital: defaulted loans net of their specific provision. */
export function capitalExposure(stage: Stage, balance: number, allowance: number): number {
  return stage === 3 ? Math.max(0, balance - allowance) : balance;
}

/** CET1 ratio: core equity capital ÷ risk-weighted assets. */
export function cet1Ratio(cet1: number, rwa: number): number {
  return rwa > 0 ? cet1 / rwa : 0;
}

/** Capital policy after a month's profit: at year end pay out above target; any month, recapitalise below the minimum. */
export function capitalPolicy(cet1: number, rwa: number, yearEnd: boolean): { cet1: number; dividend: number; recap: number } {
  const target = RULES.cet1Target * rwa;
  if (yearEnd && cet1 > target) return { cet1: target, dividend: cet1 - target, recap: 0 };
  if (cet1 < RULES.cet1Minimum * rwa) {
    const to = RULES.recapTo * rwa;
    return { cet1: to, dividend: 0, recap: to - cet1 };
  }
  return { cet1, dividend: 0, recap: 0 };
}

/** Risk-based price: funding + PD × LGD + capital charge + opex + margin. */
export function priceLoan(funding: number, pd12: number, lgd: number, segment: Segment): number {
  return funding + pd12 * lgd + RULES.riskWeights[segment] * RULES.pricingCet1 * RULES.hurdleRate + RULES.opexRate + RULES.margin;
}
