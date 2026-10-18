import type { CitySim, Inspection } from '../../engine/sim/types';
import { RULES } from './rules';
import { contextOverflow, createFoundry, flakyTest, foundryKpis, passChance, stepFoundry, vagueSpec, type Foundry, type Stage } from './foundry';
import { percent, plural, rupees, tokens } from './format';

// AI City's sim as the shared engine sees it.

const STAGE_LABEL: Record<Stage, string> = {
  draft: 'In the Drafting Room: being specified',
  ready: 'Waiting for a free agent',
  work: 'In the Workshop: being built',
  review: 'Built, waiting for the QC Lab',
  qc: 'In the QC Lab: being checked',
};

function inspect(s: Foundry, id: string): Inspection | null {
  const t = /^task:(\d+)$/.exec(id);
  if (t) {
    const task = s.tasks.find((x) => x.id === Number(t[1]));
    if (!task) return { kicker: 'Task', title: `Task #${t[1]}`, rows: [], note: 'This task has shipped: it left the Dock by boat.' };
    const clear = task.spec >= 0.75 ? 'Clear' : task.spec >= 0.6 ? 'Fair' : 'Vague';
    return {
      kicker: STAGE_LABEL[task.stage],
      title: `Task #${task.id}`,
      tone: task.tries > 1 ? 'red' : task.tries === 1 ? 'amber' : 'green',
      rows: [
        ['Spec', `${clear} (${percent(task.spec * 100)})`],
        ['Attempts', task.tries === 0 ? 'First pass' : `${task.tries} rejected`],
        ['Tokens so far', tokens(task.tokens)],
        ['Work quality', task.stage === 'draft' || task.stage === 'ready' || task.stage === 'work' ? 'Not built yet' : percent(task.quality * 100)],
        ['Chance to pass QC', task.stage === 'draft' ? '—' : percent(passChance(task, s.minutes < s.flakyUntil) * 100)],
      ],
      note:
        task.spec < 0.6
          ? 'A vague spec lowers the chance of passing: expect rework.'
          : task.tries > 0
            ? 'Rejected once, sent back. Rework is quicker, and each attempt learns from the last.'
            : 'A clear spec: the best predictor of passing first time.',
    };
  }
  const a = /^agent:(\d+)$/.exec(id);
  if (a) {
    const n = Number(a[1]);
    const agent = s.agents[n];
    if (!agent) return null;
    const share = agent.ctx / RULES.window;
    return {
      kicker: agent.pause > 0 ? 'Writing handoff notes' : agent.task >= 0 ? 'Working' : 'Idle',
      title: `Agent ${n + 1}`,
      tone: share > 1 ? 'red' : share > RULES.ctxWarn ? 'amber' : 'green',
      rows: [
        ['Context window', `${percent(share * 100)} full`],
        ['Tokens in context', tokens(agent.ctx)],
        ['Task', agent.task >= 0 ? `#${agent.task}` : 'None'],
        ['Handoffs so far', String(agent.handoffs)],
      ],
      note:
        share > 1
          ? 'Past full: work quality is down to 70% until this agent finishes and hands off.'
          : share > RULES.ctxWarn
            ? 'Filling up: quality dips a little. A handoff to memory is due at the end of this task.'
            : 'Plenty of room. A handoff writes notes to memory and restarts clean.',
    };
  }
  return null;
}

export const aiSim: CitySim<Foundry> = {
  init: createFoundry,
  step: stepFoundry,
  minutes: (s) => s.minutes,
  kpis: foundryKpis,
  period: (s) => Math.floor(s.minutes / 60),
  periodLabel: (s) => `Shift ${Math.floor(s.minutes / 1440) + 1} · Hour ${Math.floor((s.minutes % 1440) / 60) + 1}`,
  events: [
    { id: 'vague-spec', label: 'Vague spec', activeKey: 'vagueHours', unit: 'h', description: 'New tasks arrive with a muddy brief for six hours: rework jumps and the pass rate falls.' },
    { id: 'context-overflow', label: 'Context overflow', activeKey: 'overflow', unit: 'bots', description: 'Every agent’s context window is past full. Quality drops until each agent finishes its task and hands off to memory.' },
    { id: 'flaky-test', label: 'Flaky test', activeKey: 'flakyHours', unit: 'h', description: 'For three hours the QC Lab rejects good work at random. Reworks pile up for no real reason.' },
  ],
  apply: (s, id) => (id === 'vague-spec' ? vagueSpec(s) : id === 'context-overflow' ? contextOverflow(s) : id === 'flaky-test' ? flakyTest(s) : s),
  inspect,
};

export { plural, rupees };
