import type { CityMeta, DistrictMeta, Kpis, NoteLink, TourStop } from '../engine/types';
import { districts } from './content/districts';
import type { DistrictId } from './content/types';
import { DISTRICT_POS as DP } from './layout';
import { RULES } from './sim/rules';
import { crore, pct, plural } from './sim/format';

// Credit Risk City as the client sees it: districts, note links, tour. No lesson markdown here
// (the route renders lessons on the server), so this module is safe to import in the browser.

const NOTE = 'credit-risk-cheatsheet';
const link = (headingId: string, label: string): NoteLink => ({ slug: NOTE, headingId, label });

/** Each district's matching sections of the credit-risk cheatsheet (ids checked by a test against the rendered note). */
export const NOTE_LINKS: Record<DistrictId, NoteLink[]> = {
  mint: [link('1--the-one-idea-behind-everything', 'The one idea behind everything'), link('28--treasury-and-ftp', 'Treasury and FTP')],
  market: [link('5--three-kinds-of-borrower', 'Three kinds of borrower'), link('6--retail-lending', 'Retail lending')],
  branch: [link('7--sme-lending-limit-and-drawing-power', 'SME lending: limit and drawing power'), link('8--corporate-lending', 'Corporate lending')],
  registry: [link('9--reducing-the-risk', 'Reducing the risk')],
  watchtower: [link('34--watching-the-portfolio', 'Watching the portfolio'), link('3--what-counts-as-default', 'What counts as default')],
  recovery: [link('3--what-counts-as-default', 'What counts as default'), link('10--the-life-of-a-loan-end-to-end', 'The life of a loan, end to end')],
  observatory: [link('4--the-three-numbers', 'The three numbers: PD, LGD, EAD')],
  modellab: [link('33--proving-a-model-works', 'Proving a model works')],
  trading: [link('21--counterparty-credit-risk-when-the-other-side-fails', 'Counterparty credit risk'), link('24--cva-the-price-tag-on-counterparty-risk', 'CVA: the price tag on counterparty risk')],
  vault: [link('13--ecl-the-three-stages', 'ECL: the three stages'), link('14--ecl-every-way-to-measure-it', 'ECL: every way to measure it')],
  fortress: [link('16--basel-capital-for-unexpected-loss', 'Basel: capital for unexpected loss'), link('17--basel-31-in-six-changes', 'Basel 3.1 in six changes')],
  storm: [link('looking-forward-scenarios', 'Looking forward: scenarios'), link('32--alm-and-the-risk-map', 'ALM and the risk map')],
  port: [link('9--reducing-the-risk', 'Reducing the risk')],
  reporting: [link('36--reports-what-gets-produced', 'Reports: what gets produced')],
  engineroom: [link('35--the-data-machine-and-the-analysts-job', 'The data machine and the analyst’s job')],
  townhall: [link('2--who-sets-the-rules', 'Who sets the rules')],
  embassy: [link('2--who-sets-the-rules', 'Who sets the rules'), link('17--basel-31-in-six-changes', 'Basel 3.1 in six changes')],
  studio: [link('35--the-data-machine-and-the-analysts-job', 'The data machine and the analyst’s job'), link('41--the-whole-thing-on-one-screen', 'The whole thing on one screen')],
};

export const CREDIT_RISK_DISTRICTS: DistrictMeta[] = districts.map(({ id, order, name, landmark, purpose }) => ({
  id,
  order,
  name,
  landmark,
  purpose,
  noteLinks: NOTE_LINKS[id],
}));

export const DISTRICT_COLOUR: Record<string, string> = Object.fromEntries(districts.map((d) => [d.id, d.colour]));

// Each tour stop is the story line plus what the district's instrument shows right now.
const STOP_CAPTIONS: Record<DistrictId, string> = {
  mint: 'Our loan starts as money. The bank raises deposits and borrowings cheaply, lends them on at a higher rate, and lives on the thin gap between the two.',
  market: 'The borrowers live here: salaried people, small businesses and large companies. Each needs a different product, and each puts money at risk in a different shape.',
  branch: 'The loan is born at the Branch. An analyst reads the borrower, sizes the loan and decides: approve, decline, or approve with conditions.',
  registry: 'Before the money leaves, the bank takes protection: collateral, guarantees and the legal paperwork that makes them enforceable.',
  watchtower: 'Now the loan lives in the book. The Watchtower watches every repayment; days past due and early-warning signals say when one starts to slip.',
  recovery: 'Some loans fail. At the Recovery Docks the bank collects, restructures, sells collateral and, at the end, writes off what cannot be recovered.',
  observatory: 'The Observatory measures risk before it happens: the chance of default (PD), the share lost if it does (LGD) and how much is owed then (EAD).',
  modellab: 'Those measures come from models. The Model Lab builds them from data and keeps checking that they still rank and predict well.',
  trading: 'Not all credit risk is a loan. On the Trading Floor the risk is that the other side of a derivative fails while it owes the bank money.',
  vault: 'Expected losses are set aside in advance. The Provision Vault holds them, stage by stage, under IFRS 9 and the local rules.',
  fortress: 'Capital is the wall against losses nobody expected. Basel rules decide how high the Capital Fortress walls must be.',
  storm: 'The Storm Centre asks what a bad year would do: stress tests push the whole portfolio through a recession on paper.',
  port: 'Risk can also be shipped out. At the Port, loans are sold, insured or packaged into securities so others carry part of the risk.',
  reporting: 'Every number has to be reported: to the regulator, in the financial statements and to the bank’s own management.',
  engineroom: 'Under the city runs the Engine Room: the data, systems and controls that every number above depends on.',
  townhall: 'The Town Hall holds the bank to account: boards, committees, policies, conduct and who signs off on what.',
  embassy: 'Rules differ across borders. Embassy Row compares India and the RBI with the UK, the EU and the US.',
  studio: 'And at the centre, the BA Studio: where a business analyst turns all of this into requirements, data and decisions.',
};

/** What each district shows right now, in words, from the living bank's numbers. Empty before the bank has run. */
export function liveLine(id: string, k: Kpis): string {
  if (k.loans === undefined) return '';
  const n = (key: string) => k[key] ?? 0;
  const are = (x: number) => (x === 1 ? 'is' : 'are');
  switch (id as DistrictId) {
    case 'mint':
      return `The bank funds a ${crore(n('book'))} loan book at ${pct(n('funding'), 2)} a year; what it earns above that is a net interest margin (NIM) of ${pct(n('nim'), 2)}.`;
    case 'market':
      return `${plural(n('loans'), 'loan')} on the road right now: home and personal loans, small businesses and companies.`;
    case 'branch':
      return n('newLoans')
        ? `The Branch booked ${plural(n('newLoans'), 'new loan')} last month, each priced as funding + expected loss + a capital charge + costs.`
        : 'No new loans last month: the book is full.';
    case 'registry':
      return `Collateral, after a ${pct(RULES.haircut, 0)} haircut for a forced sale, covers ${pct(n('collateralCover'), 0)} of the book.`;
    case 'watchtower':
      return `${plural(n('amber'), 'loan')} ${are(n('amber'))} 31–90 days past due (SMA-1 and SMA-2), parked by the tower in amber. The beacon turns amber above 3% of loans and red above 8%.`;
    case 'recovery':
      return n('red')
        ? `${plural(n('red'), 'loan')} ${are(n('red'))} non-performing (90+ days past due) and in workout on the docks.${
            n('writtenOff') ? ` Last month ${n('writtenOff')} closed: ${crore(n('recoveries'))} recovered, ${crore(n('writeOffs'))} written off.` : ''
          }`
        : 'No loans in workout: the docks are quiet.';
    case 'observatory':
      return `Average 12-month PD across performing loans: ${pct(n('avgPd'), 2)}${n('recession') ? ', pushed up by the recession' : n('goodYear') ? ', eased by a good year' : ''}.`;
    case 'modellab':
      return `Each loan's missed payments come from roll rates calibrated to its grade's PD: one model running ${plural(n('loans'), 'loan')}.`;
    case 'trading':
      return 'This toy bank has no derivatives desk, so counterparty risk lives only in the lesson.';
    case 'vault':
      return `The Vault holds ${crore(n('ecl'))} of ECL, one gold bar per ₹1 crore. Stage 2 (lifetime ECL) is ${pct(n('stage2Share'), 0)} of the book.`;
    case 'fortress':
      return `CET1 is ${pct(n('cet1'))}: the walls stand that high. The red line is 7% (the 4.5% minimum plus a 2.5% buffer); capital above ${pct(RULES.cet1Target, 0)} is paid out at each year end.`;
    case 'storm':
      return n('recession')
        ? `Recession: PDs ×${RULES.recession.pd}, collateral worth ${pct(1 - RULES.recession.cvi, 0)} less, and a wave of downgrades. It clears in ${plural(n('recession'), 'month')}.`
        : 'Calm skies. Start a recession from the time dock and watch the Vault, the Fortress walls and the Watchtower react.';
    case 'port':
      return 'Nothing is sold or securitised yet: every loan stays on the bank’s own books.';
    case 'reporting':
      return `Gross NPA ${pct(n('gnpa'), 2)} · provision coverage ${pct(n('coverage'), 0)} · cost of risk ${(n('costOfRisk') * 10000).toFixed(0)} bps a year (last month, annualised).`;
    case 'engineroom':
      return `Month ${n('month') + 1}: every number in the city flows from one simulation of ${plural(n('loans'), 'loan')}, closed and reconciled at each month end.`;
    case 'townhall':
      return n('recap')
        ? 'Capital fell below the 4.5% minimum last month: the supervisor forced the bank to raise new capital back to 8%.'
        : n('cet1') < RULES.cet1MinPlusBuffer
          ? 'Capital is inside the buffer: dividends stop and the board escalates.'
          : n('cet1') < RULES.cet1Target
            ? `Below the ${pct(RULES.cet1Target, 0)} target: the board keeps this year’s earnings to rebuild capital.`
            : 'Within risk appetite: capital above target goes out as a dividend at year end.';
    case 'embassy':
      return 'One rulebook here: simplified IFRS 9 staging and Basel standardised risk weights, all thresholds illustrative.';
    case 'studio':
      return `Every number on these buildings is a requirement you could write: what it measures, from which data, with which threshold. Today’s book: ${crore(n('book'))}.`;
  }
  return '';
}

const withLive = (id: DistrictId) => (k: Kpis) => {
  const live = liveLine(id, k);
  return live ? `${STOP_CAPTIONS[id]} Right now: ${live}` : STOP_CAPTIONS[id];
};

const CENTRE = { x: 0, z: 4 };

export const CREDIT_RISK_TOUR: TourStop[] = [
  {
    camera: { x: CENTRE.x, z: CENTRE.z, zoom: 1, el: 0.62 },
    title: 'A city that lends',
    caption: (k) =>
      `Eighteen districts, one road. Follow a single loan along the Loan Loop, from the money a bank raises to the reports it files.${
        k.loans !== undefined ? ` Each car is one of the bank’s ${k.loans} loans: green pays on time, amber is slipping, red has defaulted.` : ''
      }`,
  },
  ...districts.map((d) => ({ districtId: d.id, title: d.name, caption: withLive(d.id) })),
  {
    camera: { x: CENTRE.x, z: CENTRE.z, zoom: 0.95, az: Math.PI / 2, el: 0.7 },
    title: 'The whole life of a loan',
    caption: (k) =>
      `That is the loop: raised, lent, protected, watched, recovered, measured, provided for, capitalised, stressed, transferred and reported.${
        k.loans !== undefined
          ? ` Last month ${plural(k.slipped90 ?? 0, 'loan')} slipped past 90 days; the Vault holds ${crore(k.ecl ?? 0)}; CET1 stands at ${pct(k.cet1 ?? 0)}.`
          : ''
      } Open any district to read its lesson.`,
  },
];

export const CREDIT_RISK_META: CityMeta = {
  id: 'credit-risk',
  name: 'Credit Risk City',
  tagline: 'The whole credit-risk ecosystem as one living city, seen through a business analyst’s eyes.',
  order: 'in the order a loan lives',
  story: 'Follow one loan through its whole life: from the money the bank raises, to the borrower, to monitoring, default, recovery, provisions, capital and reporting. Each district holds one idea, a short lesson and a deeper layer, with links into the full cheatsheet.',
  accent: { css: 'var(--city-credit)', hex: '#C8922E' },
  districts: CREDIT_RISK_DISTRICTS,
  tour: CREDIT_RISK_TOUR,
  kpis: [
    { key: 'book', label: 'Loan book', format: crore, upIsGood: true },
    { key: 'gnpa', label: 'Gross NPA', format: (v) => pct(v, 2), upIsGood: false },
    { key: 'ecl', label: 'ECL held', format: crore, upIsGood: false },
    { key: 'cet1', label: 'CET1 ratio', format: (v) => pct(v), upIsGood: true },
    { key: 'nim', label: 'NIM', format: (v) => pct(v, 2), upIsGood: true },
  ],
  live: liveLine,
  cinema: [
    { x: DP.vault.x, z: DP.vault.z, zoom: 2.4, az: -0.5, el: 0.45 },
    { x: DP.watchtower.x + 8, z: DP.watchtower.z, zoom: 1.9, az: 0.6, el: 0.5 },
    { x: DP.fortress.x, z: DP.fortress.z, zoom: 2.3, az: 1.1, el: 0.42 },
    { x: DP.branch.x, z: DP.branch.z + 6, zoom: 2, az: -1.2, el: 0.5 },
    { x: CENTRE.x, z: CENTRE.z, zoom: 1.05, az: 0.3, el: 0.55 },
  ],
};
