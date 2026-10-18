import { describe, expect, it } from 'vitest';
import { RULES } from '../rules';
import { contextOverflow, contextQuality, createFoundry, flakyTest, foundryKpis, passChance, stepFoundry, vagueSpec, type Foundry } from '../foundry';
import { aiSim } from '..';

const run = (s: Foundry, minutes: number) => {
  let st = s;
  for (let i = 0; i < minutes; i++) st = stepFoundry(st);
  return st;
};

/** Pass rate over many QC checks from a fresh run with an optional event applied at the start. */
function passRateAfter(seed: number, event?: (s: Foundry) => Foundry, minutes = 1800): { pass: number; checks: number; shipped: number } {
  let s = createFoundry(seed);
  const before = { passes: s.passes, rejects: s.rejects };
  if (event) s = event(s);
  s = run(s, minutes);
  const passes = s.passes - before.passes, rejects = s.rejects - before.rejects;
  return { pass: passes / Math.max(1, passes + rejects), checks: passes + rejects, shipped: s.shipped };
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe('Foundry sim: core', () => {
  it('is deterministic: same seed, same run', () => {
    const a = run(createFoundry(5), 600);
    const b = run(createFoundry(5), 600);
    expect(a).toEqual(b);
    expect(run(createFoundry(6), 600)).not.toEqual(a);
  });

  it('never mutates its input', () => {
    const s = createFoundry(3);
    const frozen = JSON.stringify(s);
    stepFoundry(s);
    vagueSpec(s);
    contextOverflow(s);
    flakyTest(s);
    expect(JSON.stringify(s)).toBe(frozen);
  });

  it('conserves tasks: every task ever created is open or shipped', () => {
    let s = createFoundry(11);
    for (let i = 0; i < 2000; i++) {
      s = stepFoundry(s);
      expect(s.nextId - 1, `minute ${s.minutes}`).toBe(s.tasks.length + s.shipped);
    }
    expect(s.shipped).toBeGreaterThan(10);
  });

  it('never runs more agents or checks than it has', () => {
    let s = createFoundry(2);
    for (let i = 0; i < 1500; i++) {
      s = stepFoundry(s);
      expect(s.tasks.filter((t) => t.stage === 'work').length).toBeLessThanOrEqual(RULES.agents);
      expect(s.tasks.filter((t) => t.stage === 'qc').length).toBeLessThanOrEqual(RULES.qcLanes);
      expect(s.tasks.length).toBeLessThanOrEqual(RULES.maxOpen);
      for (const t of s.tasks) if (t.stage === 'work') expect(s.agents[t.agent].task).toBe(t.id);
    }
  });

  it('counts tokens and turns them into rupees', () => {
    const s = run(createFoundry(4), 300);
    const sumTasks = s.tasks.reduce((n, t) => n + t.tokens, 0);
    expect(s.tokens).toBeGreaterThanOrEqual(sumTasks);
    const k = foundryKpis(s);
    expect(k.cost).toBeCloseTo((s.tokens / 1e6) * RULES.rupeesPerMillionTokens, 6);
    for (const key of ['shipped', 'passRate', 'tokens', 'cost', 'context']) expect(Number.isFinite(k[key]), key).toBe(true);
  });
});

describe('Foundry sim: the ideas', () => {
  it('passChance is hand-computable', () => {
    // 0.97 × 0.9 spec × 1 quality = 0.873; each earlier attempt adds 0.1; a flaky test scales by 0.6.
    expect(passChance({ spec: 0.9, quality: 1, tries: 0 }, false)).toBeCloseTo(0.873, 6);
    expect(passChance({ spec: 0.9, quality: 1, tries: 1 }, false)).toBeCloseTo(0.973, 6);
    expect(passChance({ spec: 0.9, quality: 1, tries: 0 }, true)).toBeCloseTo(0.5238, 6);
    expect(passChance({ spec: 0.5, quality: 0.7, tries: 0 }, false)).toBeCloseTo(0.3395, 6);
    expect(passChance({ spec: 0.01, quality: 0.1, tries: 0 }, false)).toBe(0.04);
    expect(passChance({ spec: 1, quality: 1, tries: 5 }, false)).toBe(0.99);
  });

  it('quality follows the context window: fresh, filling, overflowing', () => {
    expect(contextQuality(0.5 * RULES.window)).toBe(1);
    expect(contextQuality(0.9 * RULES.window)).toBe(RULES.ctxWarnQuality);
    expect(contextQuality(1.05 * RULES.window)).toBe(RULES.ctxOverQuality);
  });

  it('an agent near a full window writes notes and restarts clean', () => {
    let s = createFoundry(8);
    const before = foundryKpis(s).handoffs;
    s = run(s, 3000);
    const k = foundryKpis(s);
    expect(k.handoffs).toBeGreaterThan(before);
    for (const a of s.agents) expect(a.ctx).toBeLessThan(RULES.window * 1.0);
  });

  it('a vague spec lowers the pass rate and raises rework', () => {
    const seeds = [1, 2, 3, 4, 5, 6];
    const calm = seeds.map((x) => passRateAfter(x));
    const vague = seeds.map((x) => passRateAfter(x, vagueSpec, RULES.vagueMinutes + 600));
    expect(mean(vague.map((v) => v.pass))).toBeLessThan(mean(calm.map((v) => v.pass)) - 0.05);
  });

  it('a flaky test makes QC reject more good work', () => {
    const seeds = [1, 2, 3, 4, 5, 6];
    const calm = seeds.map((x) => passRateAfter(x, undefined, RULES.flakyMinutes));
    const flaky = seeds.map((x) => passRateAfter(x, flakyTest, RULES.flakyMinutes));
    expect(mean(flaky.map((v) => v.pass))).toBeLessThan(mean(calm.map((v) => v.pass)));
  });

  it('context overflow fills every window, then clears as agents hand off', () => {
    let s = contextOverflow(createFoundry(9));
    expect(foundryKpis(s).overflow).toBe(RULES.agents);
    expect(foundryKpis(s).context).toBeCloseTo(105, 6);
    s = run(s, 600);
    expect(foundryKpis(s).overflow).toBe(0);
  });

  it('events report how long they have left', () => {
    const s = createFoundry(1);
    expect(foundryKpis(s).vagueHours).toBe(0);
    expect(foundryKpis(vagueSpec(s)).vagueHours).toBe(RULES.vagueMinutes / 60);
    expect(foundryKpis(flakyTest(s)).flakyHours).toBe(RULES.flakyMinutes / 60);
    expect(foundryKpis(run(vagueSpec(s), RULES.vagueMinutes)).vagueHours).toBe(0);
  });
});

describe('Foundry sim: engine interface', () => {
  it('exposes the sim contract', () => {
    const s = aiSim.init(2026);
    expect(aiSim.minutes(s)).toBe(180);
    expect(aiSim.events.map((e) => e.id)).toEqual(['vague-spec', 'context-overflow', 'flaky-test']);
    for (const e of aiSim.events) expect(aiSim.apply(s, e.id)).not.toBe(s);
    expect(aiSim.apply(s, 'nope')).toBe(s);
    expect(aiSim.periodLabel!(s)).toBe('Shift 1 · Hour 4');
  });

  it('describes a task and an agent, and says when a task has shipped', () => {
    const s = run(aiSim.init(7), 120);
    const task = s.tasks[0];
    const t = aiSim.inspect!(s, `task:${task.id}`);
    expect(t?.rows.length).toBeGreaterThan(3);
    expect(aiSim.inspect!(s, 'agent:0')?.title).toBe('Agent 1');
    expect(aiSim.inspect!(s, 'task:99999')?.note).toMatch(/shipped/);
    expect(aiSim.inspect!(s, 'something-else')).toBeNull();
  });
});
