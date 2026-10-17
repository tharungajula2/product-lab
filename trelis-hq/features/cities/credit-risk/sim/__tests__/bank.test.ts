import { describe, expect, it } from 'vitest';
import { RULES } from '../rules';
import {
  absorbProbability, calibrate, capitalExposure, capitalPolicy, cet1Ratio, ecl, lgdFor, lifetimePd, riskWeight,
} from '../maths';
import { bandOf, bankKpis, createBank, loanEcl, rateHike, recession, rwaOf, stepBank, type BankState, type Loan } from '../bank';
import { creditRiskSim } from '..';

/** Run until `n` more months have closed. */
function months(s: BankState, n: number): BankState {
  const target = s.month + n;
  let x = s;
  while (x.month < target) x = stepBank(x);
  return x;
}

const loan = (over: Partial<Loan>): Loan => ({
  id: 1, segment: 'retail', grade: 5, originGrade: 5, pd0: 0.025, balance: 10, rate: 0.12, termLeft: 36, k: 0, stage: 1,
  collateral: 0, slot: 0, born: 0, defaultedAt: null, allowance: 0, ...over,
});

describe('living bank: determinism and purity', () => {
  it('the same seed gives the same bank, month after month', () => {
    const a = months(createBank(7), 6);
    const b = months(createBank(7), 6);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(JSON.stringify(months(createBank(8), 6))).not.toBe(JSON.stringify(a));
  });

  it('a step never mutates its input', () => {
    const s = months(createBank(3), 2);
    const before = JSON.stringify(s);
    for (let i = 0, x = s; i < RULES.monthMinutes + 5; i++) x = stepBank(x);
    expect(JSON.stringify(s)).toBe(before);
    expect(JSON.stringify(recession(s))).not.toBe(before);
    expect(JSON.stringify(s)).toBe(before);
  });

  it('runs through the engine interface', () => {
    const s0 = creditRiskSim.init(1);
    const s1 = creditRiskSim.step(s0);
    expect(creditRiskSim.minutes(s1)).toBe(creditRiskSim.minutes(s0) + 1);
    expect(creditRiskSim.init(1)).toEqual(s0);
    expect(creditRiskSim.inspect?.(s0, `loan:${s0.loans[0].id}`)?.rows.length).toBeGreaterThan(5);
    expect(creditRiskSim.inspect?.(s0, 'vault')).toBeNull();
  });
});

describe('living bank: loans are conserved across states', () => {
  it('every loan is booked, repaid, written off or still open — and open loans sit in exactly one stage', () => {
    let s = createBank(11);
    const start = s.loans.length;
    for (let m = 1; m <= 36; m++) {
      if (m === 8) s = recession(s);
      s = months(s, 1);
      const t = s.totals;
      expect(start + t.originated - t.repaid - t.writtenOff, `month ${m}`).toBe(s.loans.length);
      const byStage = [1, 2, 3].map((st) => s.loans.filter((l) => l.stage === st).length);
      expect(byStage[0] + byStage[1] + byStage[2]).toBe(s.loans.length);
      const k = bankKpis(s);
      expect(k.green + k.amber + k.red).toBe(s.loans.length);
      for (const l of s.loans) {
        expect(l.stage === 3, `loan ${l.id}`).toBe(l.k >= 4);
        if (l.stage !== 3 && l.k >= 2) expect(l.stage).toBe(2);
        expect(bandOf(l)).toBe(l.stage === 3 ? 'red' : l.k >= 2 ? 'amber' : 'green');
      }
    }
    expect(s.totals.originated).toBeGreaterThan(50);
    expect(s.totals.writtenOff).toBeGreaterThan(0);
  });
});

describe('living bank: ECL = PD × LGD × EAD by stage (hand-computed)', () => {
  it('LGD: unsecured and secured cases', () => {
    // Unsecured ₹10 crore: recover 10% of 10, minus 5% costs = 0.5 → LGD 95%.
    expect(lgdFor(10, 0)).toBeCloseTo(0.95, 10);
    // ₹8 crore of collateral (after haircut): 8 + 10% × 2 − 0.5 = 7.7 → LGD 23%.
    expect(lgdFor(10, 8)).toBeCloseTo(0.23, 10);
  });
  it('Stage 1 uses 12-month PD', () => {
    expect(ecl(1, 0.02, 0.95, 10, 3)).toBeCloseTo(0.19, 10);
  });
  it('Stage 2 uses lifetime PD over the remaining life', () => {
    // 1 − 0.98³ = 0.058808; × 0.95 × 10 = 0.558676.
    expect(lifetimePd(0.02, 3)).toBeCloseTo(0.058808, 10);
    expect(ecl(2, 0.02, 0.95, 10, 3)).toBeCloseTo(0.558676, 6);
    // Less than a year left still counts a full year.
    expect(ecl(2, 0.02, 0.95, 10, 0.5)).toBeCloseTo(0.19, 10);
  });
  it('Stage 3: default has happened, so ECL = LGD × EAD', () => {
    expect(ecl(3, 0.02, 0.23, 10, 3)).toBeCloseTo(2.3, 10);
  });
  it('a loan in the bank gets the same numbers', () => {
    const calm = { scenario: 'calm' as const, hikeLeft: 0 };
    // Grade G6 (index 5): PD 2.5%; unsecured ₹10 crore → LGD 95%.
    expect(loanEcl(loan({ stage: 1 }), calm)).toBeCloseTo(0.025 * 0.95 * 10, 10);
    expect(loanEcl(loan({ stage: 2, termLeft: 24 }), calm)).toBeCloseTo((1 - 0.975 ** 2) * 0.95 * 10, 10);
    // ₹12 crore collateral → 12 × (1 − 30% haircut) = 8.4 net; 8.4 + 0.16 − 0.5 = 8.06 back → ECL 1.94.
    expect(loanEcl(loan({ stage: 3, k: 4, collateral: 12 }), calm)).toBeCloseTo(1.94, 10);
    // A recession multiplies PD by 1.8 and cuts collateral 15%.
    const rec = { scenario: 'recession' as const, hikeLeft: 0 };
    expect(loanEcl(loan({ stage: 1 }), rec)).toBeCloseTo(0.045 * 0.95 * 10, 10);
  });
  it('roll rates are calibrated to the grade PD', () => {
    for (const pd of [0.005, 0.025, 0.06]) expect(absorbProbability(calibrate(pd))).toBeCloseTo(pd, 4);
  });
});

describe('living bank: capital ratio maths', () => {
  it('RWA = exposure × risk weight, with defaulted loans net of provisions', () => {
    expect(riskWeight('retail', 1, 10, 0)).toBe(0.75);
    expect(riskWeight('corporate', 3, 10, 1)).toBe(1.5); // 10% provided < 20% → 150%
    expect(riskWeight('corporate', 3, 10, 5)).toBe(1); // 50% provided → 100%
    expect(capitalExposure(3, 10, 5)).toBe(5);
    const loans = [loan({ segment: 'retail', balance: 10 }), loan({ id: 2, segment: 'sme', balance: 20 }), loan({ id: 3, segment: 'corporate', stage: 3, k: 4, balance: 10, allowance: 1 })];
    // 10 × 0.75 + 20 × 0.85 + (10 − 1) × 1.5 = 7.5 + 17 + 13.5 = 38.
    expect(rwaOf(loans)).toBeCloseTo(38, 10);
    expect(cet1Ratio(5.7, 38)).toBeCloseTo(0.15, 10);
  });
  it('pays out above the 16% target at year end and recapitalises below the 4.5% minimum', () => {
    expect(capitalPolicy(20, 100, true)).toEqual({ cet1: 16, dividend: 4, recap: 0 });
    expect(capitalPolicy(20, 100, false)).toEqual({ cet1: 20, dividend: 0, recap: 0 });
    expect(capitalPolicy(10, 100, true)).toEqual({ cet1: 10, dividend: 0, recap: 0 });
    const r = capitalPolicy(3, 100, false);
    expect(r.cet1).toBeCloseTo(8, 10);
    expect(r.recap).toBeCloseTo(5, 10);
  });
});

describe('living bank: behaviour', () => {
  it('stays sane for five years: finite KPIs, CET1 never below the minimum, book near its size', () => {
    let s = createBank(2026);
    for (let m = 1; m <= 60; m++) {
      if (m === 20) s = recession(s);
      s = months(s, 1);
      const k = bankKpis(s);
      for (const v of Object.values(k)) expect(Number.isFinite(v)).toBe(true);
      expect(k.cet1, `month ${m}`).toBeGreaterThanOrEqual(RULES.cet1Minimum - 1e-9);
      expect(k.gnpa).toBeLessThan(0.25);
      expect(s.loans.length).toBeGreaterThan(150);
      expect(s.loans.length).toBeLessThan(320);
    }
  });

  it('a recession hurts: more slipping, more ECL, less capital than calm', () => {
    let worse = 0;
    for (const seed of [1, 2, 3, 4, 5]) {
      const base = months(createBank(seed), 4);
      const calm = bankKpis(months(base, 6));
      const storm = bankKpis(months(recession(base), 6));
      if (storm.stage2Share > calm.stage2Share && storm.ecl > calm.ecl && storm.cet1 < calm.cet1) worse++;
    }
    expect(worse).toBeGreaterThanOrEqual(4);
  });

  it('the recession clears by itself after a year', () => {
    let s = recession(months(createBank(4), 1));
    s = months(s, RULES.recession.months - 1);
    expect(s.scenario).toBe('recession');
    s = months(s, 1);
    expect(s.scenario).toBe('calm');
  });

  it('a rate hike squeezes NIM first, then loan rates catch up', () => {
    const base = months(createBank(9), 6);
    const calmNext = months(base, 1).last.nim;
    const hiked = months(rateHike(base), 1);
    expect(hiked.last.nim).toBeLessThan(calmNext);
    const later = months(hiked, RULES.repriceMonths + 1);
    expect(later.repricePending).toBeCloseTo(0, 10);
    expect(later.last.nim).toBeGreaterThan(hiked.last.nim);
  });
});
