import type { CityMeta, DistrictMeta, NoteLink, TourStop } from '../engine/types';
import { districts } from './content/districts';
import type { DistrictId } from './content/types';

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

// Static captions for now; Session 4 adds live numbers from the living bank.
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

const CENTRE = { x: 0, z: 4 };

export const CREDIT_RISK_TOUR: TourStop[] = [
  {
    camera: { x: CENTRE.x, z: CENTRE.z, zoom: 1, el: 0.62 },
    title: 'A city that lends',
    caption: () => 'Eighteen districts, one road. Follow a single loan along the Loan Loop, from the money a bank raises to the reports it files.',
  },
  ...districts.map((d) => ({ districtId: d.id, title: d.name, caption: () => STOP_CAPTIONS[d.id] })),
  {
    camera: { x: CENTRE.x, z: CENTRE.z, zoom: 0.95, az: Math.PI / 2, el: 0.7 },
    title: 'The whole life of a loan',
    caption: () => 'That is the loop: raised, lent, protected, watched, recovered, measured, provided for, capitalised, stressed, transferred and reported. Open any district to read its lesson.',
  },
];

export const CREDIT_RISK_META: CityMeta = {
  id: 'credit-risk',
  name: 'Credit Risk City',
  tagline: 'The whole credit-risk ecosystem as one living city, seen through a business analyst’s eyes.',
  story: 'Follow one loan through its whole life: from the money the bank raises, to the borrower, to monitoring, default, recovery, provisions, capital and reporting. Each district holds one idea, a short lesson and a deeper layer, with links into the full cheatsheet.',
  accent: { css: 'var(--city-credit)', hex: '#C8922E' },
  districts: CREDIT_RISK_DISTRICTS,
  tour: CREDIT_RISK_TOUR,
  kpis: [],
};
