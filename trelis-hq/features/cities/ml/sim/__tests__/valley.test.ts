import { describe, expect, it } from 'vitest';
import { RULES } from '../rules';
import { mlSim } from '..';
import { createValley, dataLeak, driftLoss, driftStorm, featuresKept, honestAuc, psiOf, stepValley, valleyKpis, type Valley } from '../valley';

const run = (s: Valley, n: number) => {
  for (let i = 0; i < n; i++) s = stepValley(s);
  return s;
};

describe('toy model maths', () => {
  it('learns from a coin toss towards the project’s 0.692 and never past it', () => {
    expect(honestAuc(0, 10)).toBeCloseTo(0.5, 6);
    expect(honestAuc(1e9, 10)).toBeCloseTo(RULES.aucCap, 6);
    expect(honestAuc(60_000, 5)).toBeCloseTo(0.5 + 0.192 * (1 - Math.exp(-1.5)) * 0.8, 6); // hand-computed: 0.6193
    let last = 0;
    for (const rows of [0, 20_000, 60_000, 120_000, 400_000]) {
      const a = honestAuc(rows, 8);
      expect(a).toBeGreaterThan(last);
      expect(a).toBeLessThanOrEqual(RULES.aucCap);
      last = a;
    }
    expect(honestAuc(100_000, 10)).toBeGreaterThan(honestAuc(100_000, 5));
  });

  it('keeps one more input every few batches, up to ten', () => {
    expect(featuresKept(0)).toBe(RULES.startFeatures);
    expect(featuresKept(RULES.batchesPerFeature)).toBe(RULES.startFeatures + 1);
    expect(featuresKept(1000)).toBe(RULES.featuresCap);
  });

  it('loses AUC only once PSI passes the watch line, and caps the loss', () => {
    expect(driftLoss(0.007)).toBe(0);
    expect(driftLoss(0.1)).toBe(0);
    expect(driftLoss(0.2)).toBeCloseTo(0.025, 6);
    expect(driftLoss(2)).toBe(RULES.driftMaxLoss);
  });
});

describe('the living valley', () => {
  it('is deterministic for a seed and different across seeds', () => {
    const a = run(createValley(7), 500), b = run(createValley(7), 500), c = run(createValley(8), 500);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('does not mutate its input', () => {
    const s = createValley(3);
    const snap = JSON.stringify(s);
    stepValley(s);
    expect(JSON.stringify(s)).toBe(snap);
  });

  it('starts with batches already on the line and finite numbers', () => {
    const s = createValley(5);
    expect(s.trains.length).toBeGreaterThan(0);
    const k = valleyKpis(s);
    for (const [key, v] of Object.entries(k)) expect(Number.isFinite(v), key).toBe(true);
    expect(k.psi).toBeGreaterThanOrEqual(RULES.psiBase);
    expect(k.auc).toBeGreaterThan(0.55);
    expect(k.auc).toBeLessThan(RULES.aucCap);
    expect(k.gini).toBeCloseTo(2 * k.auc - 1, 9);
  });

  it('moves batches only forward, one station at a time, and grows the model as they reach the Arena', () => {
    let s = createValley(11);
    const seen = new Map<number, number>();
    let rows = s.modelRows;
    for (let i = 0; i < 900; i++) {
      s = stepValley(s);
      for (const t of s.trains) {
        const before = seen.get(t.id);
        if (before !== undefined) {
          expect(t.stage, `train ${t.id}`).toBeGreaterThanOrEqual(before);
          expect(t.stage - before).toBeLessThanOrEqual(1);
        }
        seen.set(t.id, t.stage);
        expect(t.stage).toBeLessThan(RULES.stations);
      }
      expect(s.modelRows).toBeGreaterThanOrEqual(rows);
      rows = s.modelRows;
    }
    expect(s.modelRows).toBeGreaterThan(RULES.startRows);
    expect(s.scored).toBeGreaterThan(0);
    expect(s.scored).toBeLessThanOrEqual(s.modelRows - RULES.startRows);
    expect(s.trains.length).toBeLessThanOrEqual(RULES.maxBatches + 1);
  });

  it('keeps the default rate of the rows it learns from close to the project’s 3.44%', () => {
    const s = run(createValley(2), 2500);
    const rate = valleyKpis(s).defaultRate;
    expect(rate).toBeGreaterThan(3.0);
    expect(rate).toBeLessThan(3.9);
  });

  it('lets PSI drift slowly in calm weather', () => {
    const s = run(createValley(4), 1200); // ten bank months
    expect(psiOf(s)).toBeLessThan(RULES.psiWatch);
    expect(psiOf(s)).toBeGreaterThan(RULES.psiBase);
  });
});

describe('events', () => {
  it('a drift storm pushes PSI past the shift line, calls a retrain, and the retrain resets PSI', () => {
    let s = driftStorm(createValley(3));
    expect(valleyKpis(s).stormHours).toBe(RULES.stormMinutes / 60);
    let crossed = false;
    let called = false;
    for (let i = 0; i < 500; i++) {
      s = stepValley(s);
      const k = valleyKpis(s);
      if (k.psi >= RULES.psiShift) crossed = true;
      if (k.retrainNeeded) called = true;
    }
    expect(crossed).toBe(true);
    expect(called).toBe(true);
    expect(s.retrains).toBeGreaterThanOrEqual(1);
    expect(s.version).toBeGreaterThanOrEqual(2);
    expect(s.retraining).toBe(false);
    expect(psiOf(s)).toBeLessThan(RULES.psiWatch);
  });

  it('a data leak makes the model suspiciously perfect, then wears off', () => {
    let s = createValley(6);
    const honest = valleyKpis(s).auc;
    s = dataLeak(s);
    expect(valleyKpis(s).auc).toBe(RULES.leakAuc);
    expect(valleyKpis(s).leakHours).toBeGreaterThan(0);
    s = run(s, RULES.leakMinutes + 1);
    const after = valleyKpis(s);
    expect(after.leakHours).toBe(0);
    expect(after.auc).toBeLessThanOrEqual(RULES.aucCap);
    expect(after.auc).toBeGreaterThanOrEqual(honest - 0.001);
  });

  it('is wired through the engine interface', () => {
    expect(mlSim.events.map((e) => e.id)).toEqual(['drift-storm', 'data-leak']);
    const s = mlSim.init(1);
    expect(mlSim.apply(s, 'unknown')).toBe(s);
    expect(mlSim.kpis(mlSim.apply(s, 'data-leak')).auc).toBe(RULES.leakAuc);
    const train = s.trains[0];
    const inspected = mlSim.inspect?.(s, `train:${train.id}`);
    expect(inspected?.rows.length).toBeGreaterThan(0);
    expect(mlSim.inspect?.(s, 'model')?.title).toMatch(/Model version/);
    expect(mlSim.inspect?.(s, 'nothing')).toBeNull();
    expect(mlSim.periodLabel?.(s)).toMatch(/^Month \d+$/);
  });
});
