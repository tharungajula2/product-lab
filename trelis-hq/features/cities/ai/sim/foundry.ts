import { nextRandom, seedState } from '../../engine/sim/rng';
import type { Kpis } from '../../engine/types';
import { RULES } from './rules';

// The living foundry: task crates leave the Drafting Room, robots (agents) build them in the
// Workshop, the QC Lab passes or rejects them (rejects loop back) and passed work ships from the Dock.
// Pure TypeScript: no React, no clock reads, no Math.random. The RNG state lives in the state.
// One sim minute per step. Never mutates its input.

export type Stage = 'draft' | 'ready' | 'work' | 'review' | 'qc';

export interface Task {
  id: number;
  stage: Stage;
  /** Minutes left in the current stage (drafting, working, checking). */
  left: number;
  /** How clear the spec was, 0 to 1. */
  spec: number;
  /** Quality of the work as built, 0 to 1 (falls as the agent's context fills). */
  quality: number;
  /** Times this task has been rejected. */
  tries: number;
  tokens: number;
  /** Index of the agent working on it, or -1. */
  agent: number;
  born: number;
}

export interface Agent {
  /** Tokens in this agent's context. */
  ctx: number;
  /** Task id, or -1 when idle. */
  task: number;
  /** Minutes left in a handoff (the agent is writing its notes and restarting). */
  pause: number;
  handoffs: number;
}

export interface Foundry {
  minutes: number;
  rng: number;
  nextId: number;
  tasks: Task[];
  agents: Agent[];
  shipped: number;
  passes: number;
  rejects: number;
  /** Most recent QC outcomes, 1 = pass, 0 = reject. */
  recent: number[];
  tokens: number;
  vagueUntil: number;
  flakyUntil: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function createFoundry(seed: number): Foundry {
  let s: Foundry = {
    minutes: 0,
    rng: seedState(seed),
    nextId: 1,
    tasks: [],
    agents: Array.from({ length: RULES.agents }, (_, i) => ({ ctx: RULES.window * (0.1 + i * 0.12), task: -1, pause: 0, handoffs: 0 })),
    shipped: 0,
    passes: 0,
    rejects: 0,
    recent: [],
    tokens: 0,
    vagueUntil: 0,
    flakyUntil: 0,
  };
  // Warm up three hours so the first frame already has crates in every stage and numbers to show.
  for (let i = 0; i < 180; i++) s = stepFoundry(s);
  return s;
}

/** The share of work quality an agent's context leaves: fresh 1, filling 0.92, overflowing 0.7. */
export function contextQuality(ctx: number): number {
  const share = ctx / RULES.window;
  return share > 1 ? RULES.ctxOverQuality : share > RULES.ctxWarn ? RULES.ctxWarnQuality : 1;
}

/** Chance that a piece of work passes QC right now. */
export function passChance(t: Pick<Task, 'spec' | 'quality' | 'tries'>, flaky: boolean): number {
  const p = RULES.baseQuality * t.spec * t.quality + RULES.retryBoost * t.tries;
  return clamp(flaky ? p * RULES.flakyFactor : p, 0.04, 0.99);
}

export function stepFoundry(prev: Foundry): Foundry {
  const minutes = prev.minutes + 1;
  let rng = prev.rng;
  const draw = () => {
    const [v, n] = nextRandom(rng);
    rng = n;
    return v;
  };
  const range = (lo: number, hi: number) => lo + draw() * (hi - lo);

  const agents = prev.agents.map((a) => ({ ...a }));
  const tasks = prev.tasks.map((t) => ({ ...t }));
  let nextId = prev.nextId;
  let { shipped, passes, rejects, tokens: tokenTotal } = prev;
  let recent = prev.recent;
  const vague = minutes < prev.vagueUntil;
  const flaky = minutes < prev.flakyUntil;

  // A handoff ticks down; an agent with a pause is not free.
  for (const a of agents) if (a.pause > 0) a.pause -= 1;

  // Intake: a new task arrives at the Drafting Room.
  if (tasks.length < RULES.maxOpen && draw() < RULES.intakeChance) {
    const spec = vague ? range(RULES.specVague[0], RULES.specVague[1]) : range(RULES.specClear[0], RULES.specClear[1]);
    tasks.push({ id: nextId++, stage: 'draft', left: RULES.draftMin, spec, quality: 1, tries: 0, tokens: 0, agent: -1, born: minutes });
  }

  const survivors: Task[] = [];
  for (const t of tasks) {
    if (t.stage === 'draft') {
      t.left -= 1;
      t.tokens += RULES.tokensPerDraftMin;
      tokenTotal += RULES.tokensPerDraftMin;
      if (t.left <= 0) t.stage = 'ready';
    } else if (t.stage === 'work') {
      const a = agents[t.agent];
      t.left -= 1;
      t.tokens += RULES.tokensPerWorkMin;
      tokenTotal += RULES.tokensPerWorkMin;
      a.ctx += RULES.tokensPerWorkMin;
      if (t.left <= 0) {
        t.quality = contextQuality(a.ctx);
        t.stage = 'review';
        a.task = -1;
        t.agent = -1;
        if (a.ctx >= RULES.window * RULES.handoffAt) {
          a.ctx = RULES.window * RULES.handoffCtx;
          a.pause = RULES.handoffMin;
          a.handoffs += 1;
        }
      }
    } else if (t.stage === 'qc') {
      t.left -= 1;
      t.tokens += RULES.tokensPerQcMin;
      tokenTotal += RULES.tokensPerQcMin;
      if (t.left <= 0) {
        if (draw() < passChance(t, flaky)) {
          shipped += 1;
          passes += 1;
          recent = [...recent, 1].slice(-RULES.recent);
          continue; // shipped: leaves the foundry by boat
        }
        rejects += 1;
        recent = [...recent, 0].slice(-RULES.recent);
        t.tries += 1;
        t.stage = 'ready';
      }
    }
    survivors.push(t);
  }

  // Free agents take the oldest ready tasks.
  for (let i = 0; i < agents.length; i++) {
    const a = agents[i];
    if (a.task !== -1 || a.pause > 0) continue;
    const t = survivors.find((x) => x.stage === 'ready');
    if (!t) break;
    t.stage = 'work';
    t.agent = i;
    a.task = t.id;
    const base = range(RULES.workMin[0], RULES.workMin[1]);
    t.left = Math.max(6, Math.round(t.tries > 0 ? base * RULES.reworkShare : base));
  }

  // The QC Lab takes the oldest finished work, up to its lanes.
  let busy = survivors.filter((x) => x.stage === 'qc').length;
  for (const t of survivors) {
    if (busy >= RULES.qcLanes) break;
    if (t.stage === 'review') {
      t.stage = 'qc';
      t.left = RULES.qcMin;
      busy += 1;
    }
  }

  return { ...prev, minutes, rng, nextId, tasks: survivors, agents, shipped, passes, rejects, recent, tokens: tokenTotal };
}

// ── Events ─────────────────────────────────────────────────────────────────────────────────

/** A vague spec: new tasks arrive with a muddy brief, and the ones still being drafted lose clarity. */
export function vagueSpec(s: Foundry): Foundry {
  const tasks = s.tasks.map((t) => (t.stage === 'draft' ? { ...t, spec: Math.min(t.spec, 0.5) } : t));
  return { ...s, tasks, vagueUntil: s.minutes + RULES.vagueMinutes };
}

/** Context overflow: every agent's window is past full. Quality drops until each one finishes its task and hands off. */
export function contextOverflow(s: Foundry): Foundry {
  return { ...s, agents: s.agents.map((a) => ({ ...a, ctx: RULES.window * RULES.overflowCtx })) };
}

/** A flaky test: for a while QC rejects good work at random. */
export function flakyTest(s: Foundry): Foundry {
  return { ...s, flakyUntil: s.minutes + RULES.flakyMinutes };
}

// ── Numbers ────────────────────────────────────────────────────────────────────────────────

export function foundryKpis(s: Foundry): Kpis {
  const count = (stage: Stage) => s.tasks.filter((t) => t.stage === stage).length;
  const ctxMax = Math.max(...s.agents.map((a) => a.ctx)) / RULES.window;
  const ctxMean = s.agents.reduce((n, a) => n + a.ctx, 0) / s.agents.length / RULES.window;
  const passRate = s.recent.length ? (s.recent.reduce((n, v) => n + v, 0) / s.recent.length) * 100 : 100;
  const hoursLeft = (until: number) => (until > s.minutes ? Math.ceil((until - s.minutes) / 60) : 0);
  return {
    shipped: s.shipped,
    passRate,
    tokens: s.tokens,
    cost: (s.tokens / 1e6) * RULES.rupeesPerMillionTokens,
    context: ctxMax * 100,
    contextMean: ctxMean * 100,
    open: s.tasks.length,
    drafting: count('draft'),
    ready: count('ready'),
    working: count('work'),
    review: count('review'),
    checking: count('qc'),
    rework: s.tasks.filter((t) => t.tries > 0).length,
    rejects: s.rejects,
    handoffs: s.agents.reduce((n, a) => n + a.handoffs, 0),
    paused: s.agents.filter((a) => a.pause > 0).length,
    vagueHours: hoursLeft(s.vagueUntil),
    flakyHours: hoursLeft(s.flakyUntil),
    overflow: s.agents.filter((a) => a.ctx > RULES.window).length,
    hour: Math.floor(s.minutes / 60),
    agents: s.agents.length,
  };
}
