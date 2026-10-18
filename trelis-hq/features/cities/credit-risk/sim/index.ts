import type { CitySim, Inspection } from '../../engine/sim/types';
import { RULES } from './rules';
import { bandOf, bankKpis, createBank, goodYear, macro, rateHike, recession, stepBank, collateralNet, pdOf, type BankState } from './bank';
import { lgdFor } from './maths';
import { crore, pct } from './format';

// Credit Risk City's sim as the shared engine sees it.

const SEGMENT_LABEL = { retail: 'Home or personal loan', sme: 'Small-business loan', corporate: 'Corporate term loan' } as const;
const BAND_LABEL = { green: 'Performing', amber: 'Slipping (SMA)', red: 'Non-performing (NPA)' } as const;
const DPD = ['Current', '1–30 days past due', '31–60 days past due (SMA-1)', '61–90 days past due (SMA-2)', '90+ days past due'];

function inspect(s: BankState, id: string): Inspection | null {
  const m = /^loan:(\d+)$/.exec(id);
  if (!m) return null;
  const l = s.loans.find((x) => x.id === Number(m[1]));
  if (!l) return { kicker: 'Loan', title: `Loan #${m[1]}`, rows: [], note: 'This loan has left the book: repaid, or recovered and written off.' };
  const band = bandOf(l);
  const pd = pdOf(l, s);
  const lgd = lgdFor(l.balance, collateralNet(l, macro(s).cvi));
  const age = s.month - l.born;
  return {
    kicker: BAND_LABEL[band],
    title: `${SEGMENT_LABEL[l.segment]} #${l.id}`,
    tone: band,
    rows: [
      ['Balance', crore(l.balance)],
      ['Rate', pct(l.rate, 2)],
      ['Grade', `G${l.grade + 1}${l.grade !== l.originGrade ? ` (was G${l.originGrade + 1})` : ''}`],
      ['Repayment', DPD[l.k]],
      ['IFRS 9 stage', `Stage ${l.stage}`],
      ['PD · LGD', `${pct(l.stage === 3 ? 1 : pd, 2)} · ${pct(lgd, 0)}`],
      ['ECL held', crore(l.allowance)],
      ['Collateral', l.collateral ? crore(l.collateral) : 'Unsecured'],
      [age > 0 ? 'Age' : 'Booked', age > 0 ? `${age} month${age === 1 ? '' : 's'}` : 'This month'],
    ],
    note:
      band === 'red'
        ? `In workout at the Recovery Docks: recovery in about ${Math.max(0, RULES.workoutMonths - (s.month - (l.defaultedAt ?? s.month)))} months.`
        : band === 'amber'
          ? 'Watched from the Watchtower: two or more instalments unpaid, so it sits in Stage 2 with lifetime ECL.'
          : 'Paying on time. Stage 1 holds only 12 months of expected loss.',
  };
}

export const creditRiskSim: CitySim<BankState> = {
  init: createBank,
  // Thirteen bank months: the first defaults have landed, so the city never opens at Gross NPA 0.00%.
  warmup: 13 * 120,
  step: stepBank,
  minutes: (s) => s.minutes,
  kpis: bankKpis,
  period: (s) => s.month,
  periodLabel: (s) => `Year ${Math.floor(s.month / 12) + 1} · Month ${(s.month % 12) + 1}`,
  events: [
    { id: 'rate-hike', label: 'Rate hike', activeKey: 'hike', description: 'The policy rate rises 50 bps: funding costs jump now, loan rates follow over three months.' },
    { id: 'recession', label: 'Recession', activeKey: 'recession', description: 'A year of recession: PDs ×1.8, collateral worth 15% less, a wave of downgrades. Storm clouds roll in.' },
    { id: 'good-year', label: 'Good year', activeKey: 'goodYear', description: 'A year of growth: PDs ×0.7, collateral up 5%, the Branch lends more.' },
  ],
  apply: (s, id) => (id === 'rate-hike' ? rateHike(s) : id === 'recession' ? recession(s) : id === 'good-year' ? goodYear(s) : s),
  inspect,
};
