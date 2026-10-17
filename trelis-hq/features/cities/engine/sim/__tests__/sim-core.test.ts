import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { nextInt, nextRandom, nextRange, seedState } from '../rng';
import { MAX_FRAME_MS, MAX_STEPS_PER_FRAME, STEP_MS, clockFromMinutes, daylight, shouldPublish, stepsForFrame } from '../loop';
import { daysBetween, parseProgress, visit } from '../../progress';

const draw = (seed: number, n: number) => {
  let s = seedState(seed);
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const [v, next] = nextRandom(s);
    out.push(v);
    s = next;
  }
  return out;
};

describe('seeded RNG (mulberry32)', () => {
  it('is deterministic for a seed and differs across seeds', () => {
    expect(draw(42, 50)).toEqual(draw(42, 50));
    expect(draw(42, 50)).not.toEqual(draw(43, 50));
  });

  it('stays in [0, 1) with a roughly uniform mean', () => {
    const xs = draw(7, 20000);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(1);
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mean).toBeGreaterThan(0.49);
    expect(mean).toBeLessThan(0.51);
  });

  it('never yields a zero state, even for seed 0', () => {
    expect(seedState(0)).not.toBe(0);
    expect(Number.isInteger(seedState(-5))).toBe(true);
  });

  it('range and int helpers respect their bounds', () => {
    let s = seedState(1);
    for (let i = 0; i < 2000; i++) {
      const [r, s1] = nextRange(s, 3, 5);
      const [k, s2] = nextInt(s1, 6);
      expect(r).toBeGreaterThanOrEqual(3);
      expect(r).toBeLessThan(5);
      expect(k).toBeGreaterThanOrEqual(0);
      expect(k).toBeLessThan(6);
      expect(Number.isInteger(k)).toBe(true);
      s = s2;
    }
  });
});

describe('loop timing maths', () => {
  it('runs no steps when paused and keeps the carry', () => {
    expect(stepsForFrame(300, 16, 0)).toEqual({ steps: 0, carry: 300 });
  });

  it('accumulates frames into whole steps at 1×', () => {
    let carry = 0;
    let steps = 0;
    for (let i = 0; i < 60; i++) {
      const a = stepsForFrame(carry, 1000 / 60, 1);
      carry = a.carry;
      steps += a.steps;
    }
    // One real second at 1× is one step (one sim minute).
    expect(steps + carry / STEP_MS).toBeCloseTo(1, 6);
  });

  it('scales with speed', () => {
    expect(stepsForFrame(0, 100, 60).steps).toBe(6);
    expect(stepsForFrame(0, 100, 10).steps).toBe(1);
  });

  it('clamps long frames and caps steps per frame', () => {
    expect(stepsForFrame(0, 10_000, 1).steps).toBe(Math.floor(MAX_FRAME_MS / STEP_MS));
    const fast = stepsForFrame(0, 200, 60, 1);
    expect(fast.steps).toBe(MAX_STEPS_PER_FRAME);
    expect(fast.carry).toBe(0);
  });

  it('publishes to the UI at about 10 Hz', () => {
    expect(shouldPublish(1099, 1000)).toBe(false);
    expect(shouldPublish(1100, 1000)).toBe(true);
  });

  it('turns minutes into a clock and daylight', () => {
    expect(clockFromMinutes(0)).toEqual({ day: 1, hour: 0 });
    expect(clockFromMinutes(1440 + 630)).toEqual({ day: 2, hour: 10.5 });
    expect(daylight(3)).toBe(0);
    expect(daylight(12.5)).toBe(1);
    expect(daylight(6.3)).toBeGreaterThan(0);
    expect(daylight(6.3)).toBeLessThan(1);
  });
});

describe('progress helpers', () => {
  it('counts calendar days', () => {
    expect(daysBetween('2026-10-31', '2026-11-01')).toBe(1);
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
  });

  it('extends, keeps or restarts the visit streak', () => {
    const s0 = visit({ last: '', days: 0 }, '2026-10-17');
    expect(s0).toEqual({ last: '2026-10-17', days: 1 });
    expect(visit(s0, '2026-10-17')).toEqual(s0);
    expect(visit(s0, '2026-10-18')).toEqual({ last: '2026-10-18', days: 2 });
    expect(visit({ last: '2026-10-18', days: 2 }, '2026-10-21')).toEqual({ last: '2026-10-21', days: 1 });
  });

  it('survives junk in storage', () => {
    expect(parseProgress('{oops').read).toEqual([]);
    expect(parseProgress(JSON.stringify({ read: ['mint', 3, 'mint', 'gone'], lastStop: 'x' }), ['mint']).read).toEqual(['mint']);
    expect(parseProgress(JSON.stringify({ read: [], lastStop: 4 })).lastStop).toBe(4);
  });
});

describe('sim core purity', () => {
  const dir = join(__dirname, '..');
  const files = readdirSync(dir).filter((f) => f.endsWith('.ts'));
  it('imports no React, three, Next or zustand and never reads the clock or Math.random', () => {
    for (const f of files) {
      const code = readFileSync(join(dir, f), 'utf8');
      expect(code, f).not.toMatch(/from ['"](react|react-dom|three|next|zustand|@react-three)[/'"]/);
      expect(code, f).not.toMatch(/Math\.random|Date\.now|new Date\(/);
    }
  });
});
