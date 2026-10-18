import type { CitySim, Inspection } from '../../engine/sim/types';
import { RULES } from './rules';
import { createValley, dataLeak, driftStorm, featuresKept, honestAuc, leaking, liveAuc, psiOf, stepValley, valleyKpis, type Train, type Valley } from './valley';
import { percent, rows, score } from './format';

// ML City's sim as the shared engine sees it.

const STATION_NAME = [
  'The Source', 'the Sorting Yard', 'The Lookout', 'The Forge', 'The Dam', 'the Training Grounds',
  'The Arena', 'the Balance Scales', 'the Test Track', 'The Lighthouse', 'The Harbour', 'the Weather Station',
];

function where(t: Train): string {
  if (t.stage >= RULES.stations - 1) return 'Being scored at the Weather Station';
  return `On the rail from ${STATION_NAME[t.stage]} to ${STATION_NAME[t.stage + 1]}`;
}

function inspect(s: Valley, id: string): Inspection | null {
  const t = /^train:(\d+)$/.exec(id);
  if (t) {
    const train = s.trains.find((x) => x.id === Number(t[1]));
    if (!train) return { kicker: 'Batch', title: `Batch #${t[1]}`, rows: [], note: 'This batch has been scored at the Weather Station and has left the valley.' };
    const retrain = train.kind === 'retrain';
    return {
      kicker: where(train),
      title: retrain ? `Retraining run #${train.id}` : `Batch #${train.id}`,
      tone: retrain ? 'amber' : 'green',
      rows: retrain
        ? [
            ['Rows', rows(train.rows)],
            ['Why it exists', 'PSI crossed the shift line'],
            ['On arrival at the Harbour', 'Drift resets, model version + 1'],
          ]
        : [
            ['Loans in the batch', rows(train.rows)],
            ['Defaults among them', `${train.defaults} (${percent((train.defaults / Math.max(1, train.rows)) * 100, 1)})`],
            ['Joins the model at', 'The Arena'],
          ],
      note: retrain
        ? 'A retrain is the Weather Station’s answer to drift: rebuild on fresh data, check it, redeploy.'
        : 'About 3 in 100 loans in each batch default: the real 12-month rate of the project’s data is 3.44%.',
    };
  }
  if (id === 'model') {
    const features = featuresKept(s.forged);
    const psi = psiOf(s);
    const leak = leaking(s);
    return {
      kicker: leak ? 'Suspiciously perfect' : psi >= RULES.psiShift ? 'Drifted: retrain needed' : psi >= RULES.psiWatch ? 'Watch it' : 'Stable',
      title: `Model version ${s.version}`,
      tone: leak || psi >= RULES.psiShift ? 'red' : psi >= RULES.psiWatch ? 'amber' : 'green',
      rows: [
        ['Learned from', `${rows(s.modelRows)} loans`],
        ['Inputs kept', `${features} of ${RULES.featuresCap}`],
        ['AUC now', score(liveAuc(s))],
        ['AUC it would honestly have', score(honestAuc(s.modelRows, features))],
        ['PSI', score(psi)],
      ],
      note: leak
        ? 'An AUC this close to 1 on a hard problem is a warning, not a win: look for an input from the future.'
        : 'The toy model’s AUC climbs towards 0.692, the out-of-time AUC of the project’s Model B.',
    };
  }
  return null;
}

export const mlSim: CitySim<Valley> = {
  init: createValley,
  step: stepValley,
  minutes: (s) => s.minutes,
  kpis: valleyKpis,
  period: (s) => Math.floor(s.minutes / RULES.monthMinutes),
  periodLabel: (s) => `Month ${Math.floor(s.minutes / RULES.monthMinutes) + 1}`,
  events: [
    { id: 'drift-storm', label: 'Drift storm', activeKey: 'stormHours', unit: 'h', description: 'The population shifts fast for three hours. PSI climbs past the shift line and the Weather Station calls for a retrain.' },
    { id: 'data-leak', label: 'Data leak', activeKey: 'leakHours', unit: 'h', description: 'An input from the future slips in. For a while the model scores suspiciously near perfectly: flagged red, and not to be believed.' },
  ],
  apply: (s, id) => (id === 'drift-storm' ? driftStorm(s) : id === 'data-leak' ? dataLeak(s) : s),
  inspect,
};
