import { nextRandom, seedState } from '../../engine/sim/rng';
import { RULES, type Segment } from './rules';
import {
  calibrate, capitalExposure, capitalPolicy, cet1Ratio, ecl, lgdFor, pdFor, priceLoan, riskWeight, transitionRow, type Stage,
} from './maths';

// The living bank: a toy lender with a few hundred loans, run minute by minute.
// Pure TypeScript: no React, no clock reads, no Math.random. The RNG state lives in the bank state.
// Each loan pays on its own minute of the month, so the city changes a little all the time; the month
// closes every RULES.monthMinutes sim minutes with ECL, profit, capital and new lending.
// Ported from the first city's living bank (features/credit-risk-city/living/bank.ts) and its engine.

export interface Loan {
  id: number;
  segment: Segment;
  /** Internal grade index, 0 = G1 (best) … 7 = G8. */
  grade: number;
  originGrade: number;
  /** 12-month PD when the loan was made (for SICR). */
  pd0: number;
  /** Outstanding balance, ₹ crore. */
  balance: number;
  /** Annual interest rate. */
  rate: number;
  termLeft: number;
  /** Unpaid instalments: 0 current, 1 = 1–30, 2 = 31–60, 3 = 61–90, 4 = 90+ days past due. */
  k: number;
  stage: Stage;
  /** Market value of collateral, ₹ crore (0 = unsecured). */
  collateral: number;
  /** Minute of the month on which this loan's instalment falls due. */
  slot: number;
  born: number;
  defaultedAt: number | null;
  /** ECL held against this loan, ₹ crore. */
  allowance: number;
}

export type Scenario = 'calm' | 'recession' | 'goodYear';

/** Running totals for the month in progress. */
export interface MonthAcc {
  interest: number;
  funding: number;
  opex: number;
  writeOffs: number;
  recoveries: number;
  slipped30: number;
  slipped90: number;
  cured: number;
  repaid: number;
  writtenOff: number;
}

/** A closed month: what the HUD trends and the tour captions quote. */
export interface MonthReport extends MonthAcc {
  month: number;
  book: number;
  ecl: number;
  charge: number;
  profit: number;
  dividend: number;
  recap: number;
  newLoans: number;
  nim: number;
}

export interface BankState {
  minutes: number;
  rng: number;
  /** Months closed so far. */
  month: number;
  nextId: number;
  loans: Loan[];
  /** Core equity tier 1 capital, ₹ crore. */
  cet1: number;
  /** Annual cost of funds. */
  funding: number;
  /** Rate rise not yet passed on to borrowers, and the months left to pass it on. */
  repricePending: number;
  repriceLeft: number;
  /** Months of payment strain left after a rate hike (EMIs went up). */
  hikeLeft: number;
  scenario: Scenario;
  scenarioLeft: number;
  acc: MonthAcc;
  last: MonthReport;
  totals: { originated: number; repaid: number; writtenOff: number; defaulted: number; recaps: number };
}

const EMPTY_ACC: MonthAcc = { interest: 0, funding: 0, opex: 0, writeOffs: 0, recoveries: 0, slipped30: 0, slipped90: 0, cured: 0, repaid: 0, writtenOff: 0 };

const M = RULES.monthMinutes;

/** PD multiplier and collateral value index for the bank's weather. */
export function macro(s: Pick<BankState, 'scenario' | 'hikeLeft'>): { pd: number; cvi: number } {
  const base = s.scenario === 'recession' ? RULES.recession : s.scenario === 'goodYear' ? RULES.goodYear : { pd: 1, cvi: 1 };
  return { pd: base.pd * (s.hikeLeft > 0 ? 1.15 : 1), cvi: base.cvi };
}

export const collateralNet = (l: Loan, cvi: number) => l.collateral * cvi * (1 - RULES.haircut);
export const pdOf = (l: Loan, s: Pick<BankState, 'scenario' | 'hikeLeft'>) => pdFor(l.grade, macro(s).pd);

/** A small stream of draws from a carried RNG state. */
function drawer(state: number) {
  let r = state;
  return {
    u: () => {
      const [v, n] = nextRandom(r);
      r = n;
      return v;
    },
    get state() {
      return r;
    },
  };
}

/** Grades the Branch will lend to: tighter in a recession, looser in a good year. */
const LENDING_GRADES: Record<Scenario, number[]> = {
  calm: [2, 3, 4, 4, 5, 5, 6],
  recession: [2, 3, 3, 4, 4, 5],
  goodYear: [2, 3, 4, 5, 5, 6, 6],
};

const BOOK_TARGET: Record<Scenario, number> = { calm: RULES.bookSize, recession: RULES.bookSize, goodYear: RULES.bookSize + 20 };

function newLoan(id: number, month: number, s: Pick<BankState, 'scenario' | 'hikeLeft' | 'funding'>, u: () => number): Loan {
  const r = u();
  const segment: Segment = r < 0.55 ? 'retail' : r < 0.85 ? 'sme' : 'corporate';
  const grades = LENDING_GRADES[s.scenario];
  const grade = grades[Math.floor(u() * grades.length)];
  const size = segment === 'retail' ? 0.3 + u() * 0.9 : segment === 'sme' ? 1.5 + u() * 4.5 : 6 + u() * 12;
  const secured = u() < (segment === 'retail' ? 0.6 : segment === 'sme' ? 0.6 : 0.5);
  const cover = segment === 'retail' ? 1.2 + u() * 0.4 : segment === 'sme' ? 0.6 + u() * 0.5 : 0.5 + u() * 0.5;
  const collateral = secured ? round2(size * cover) : 0;
  const balance = round2(size);
  const pd0 = pdFor(grade, macro(s).pd);
  const lgd = lgdFor(balance, collateral * (1 - RULES.haircut));
  return {
    id,
    segment,
    grade,
    originGrade: grade,
    pd0,
    balance,
    rate: priceLoan(s.funding, pd0, lgd, segment),
    termLeft: 24 + Math.floor(u() * 37),
    k: 0,
    stage: 1,
    collateral,
    slot: Math.floor(u() * M),
    born: month,
    defaultedAt: null,
    allowance: 0,
  };
}

const round2 = (x: number) => Math.round(x * 100) / 100;

/** ECL for one loan in today's weather. */
export function loanEcl(l: Loan, s: Pick<BankState, 'scenario' | 'hikeLeft'>): number {
  const { cvi } = macro(s);
  const lgd = lgdFor(l.balance, collateralNet(l, cvi));
  return ecl(l.stage, pdOf(l, s), lgd, l.balance, l.termLeft / 12);
}

/** SICR staging for a loan that has not defaulted: 30+ days past due, or PD doubled since origination. */
export function stageFor(l: Loan, pd: number): Stage {
  if (l.k >= 4 || l.defaultedAt !== null) return 3;
  return l.k >= 2 || pd / l.pd0 >= RULES.sicrPdRatio ? 2 : 1;
}

export function rwaOf(loans: Loan[]): number {
  return loans.reduce((a, l) => a + capitalExposure(l.stage, l.balance, l.allowance) * riskWeight(l.segment, l.stage, l.balance, l.allowance), 0);
}

export function createBank(seed: number): BankState {
  const d = drawer(seedState(seed));
  const base = { scenario: 'calm' as Scenario, hikeLeft: 0, funding: RULES.fundingRate };
  const loans: Loan[] = [];
  for (let i = 0; i < RULES.bookSize; i++) {
    // A seasoned book: loans spread through their lives, balances amortised to match.
    const l = newLoan(i + 1, 0, base, d.u);
    const age = Math.floor(d.u() * 0.9 * l.termLeft);
    loans.push({ ...l, born: -age, termLeft: l.termLeft - age, balance: round2(l.balance * (1 - age / l.termLeft)) });
  }
  for (const l of loans) l.allowance = loanEcl(l, base);
  const rwa = rwaOf(loans);
  const cet1 = RULES.cet1Target * rwa;
  const book = loans.reduce((a, l) => a + l.balance, 0);
  const eclTotal = loans.reduce((a, l) => a + l.allowance, 0);
  return {
    minutes: 9 * 60 + 30,
    rng: d.state,
    month: 0,
    nextId: RULES.bookSize + 1,
    loans,
    cet1,
    funding: RULES.fundingRate,
    repricePending: 0,
    repriceLeft: 0,
    hikeLeft: 0,
    scenario: 'calm',
    scenarioLeft: 0,
    acc: { ...EMPTY_ACC },
    last: { ...EMPTY_ACC, month: 0, book, ecl: eclTotal, charge: 0, profit: 0, dividend: 0, recap: 0, newLoans: 0, nim: avgRate(loans) - RULES.fundingRate },
    totals: { originated: 0, repaid: 0, writtenOff: 0, defaulted: 0, recaps: 0 },
  };
}

function avgRate(loans: Loan[]): number {
  const book = loans.reduce((a, l) => a + l.balance, 0) || 1;
  return loans.reduce((a, l) => a + l.rate * l.balance, 0) / book;
}

/** One loan's instalment day. Returns the loan after it (or null when it has left the book). */
function service(l: Loan, s: BankState, acc: MonthAcc, u: () => number): Loan | null {
  if (l.stage === 3) {
    // Non-performing: no income recognised. After the workout period the bank recovers what it can and writes off the rest.
    if (s.month - (l.defaultedAt ?? s.month) < RULES.workoutMonths) return l;
    const recovered = Math.min(l.balance, Math.max(0, recoveryCash(l, s)));
    acc.recoveries += recovered;
    acc.writeOffs += l.balance - recovered;
    acc.writtenOff += 1;
    return null;
  }
  const interest = (l.balance * l.rate) / 12;
  acc.interest += interest;
  acc.funding += (l.balance * s.funding) / 12;
  acc.opex += (l.balance * RULES.opexRate) / 12;
  const principal = l.balance / Math.max(1, l.termLeft);
  const pd = pdOf(l, s);
  const row = transitionRow(Math.min(l.k, 3), calibrate(pd));
  const x = u();
  let { balance, k } = l;
  if (x < row.miss) {
    balance += interest; // unpaid interest adds to what is owed
    k += 1;
  } else if (x < row.miss + row.cure) {
    balance -= Math.min(balance, principal * (k + 1));
    if (k > 0) acc.cured += 1;
    k = 0;
  } else {
    balance -= Math.min(balance, principal);
  }
  const termLeft = l.termLeft - 1;
  if (l.k < 2 && k >= 2) acc.slipped30 += 1;
  if (k >= 4) {
    acc.slipped90 += 1;
    return { ...l, balance, k: 4, termLeft, stage: 3, defaultedAt: s.month };
  }
  if (balance < 0.005 || (termLeft <= 0 && k === 0)) {
    acc.repaid += 1;
    return null;
  }
  const next = { ...l, balance, k, termLeft };
  return { ...next, stage: stageFor(next, pd) };
}

function recoveryCash(l: Loan, s: BankState): number {
  const net = collateralNet(l, macro(s).cvi);
  const secured = Math.min(l.balance, net);
  return secured + RULES.unsecuredRecoveryRate * Math.max(0, l.balance - net) - RULES.recoveryCostRate * l.balance;
}

/** Month end: weather, repricing, rating migration, new lending, ECL, profit and capital. */
function closeMonth(s: BankState): BankState {
  const d = drawer(s.rng);
  const month = s.month + 1;
  // Weather counts down and clears by itself.
  const scenarioLeft = Math.max(0, s.scenarioLeft - 1);
  const scenario: Scenario = scenarioLeft > 0 ? s.scenario : 'calm';
  const hikeLeft = Math.max(0, s.hikeLeft - 1);
  // A rate hike reaches floating-rate borrowers over a few months.
  const pass = s.repriceLeft > 0 ? s.repricePending / s.repriceLeft : 0;
  const w = { scenario, hikeLeft };
  // Rating migration: downgrades while the recession lasts, recovery towards the original grade in calm.
  let loans = s.loans.map((l) => {
    if (l.stage === 3) return l;
    const x = d.u();
    let grade = l.grade;
    if (scenario === 'recession' && x < 0.02) grade = Math.min(7, grade + 1);
    else if (scenario !== 'recession' && x < 0.08 && grade > l.originGrade) grade -= 1;
    const moved = { ...l, grade, rate: l.rate + pass };
    return { ...moved, stage: stageFor(moved, pdOf(moved, w)) };
  });
  // New lending from the Branch, up to the book size the weather allows (at most 30 a month).
  const want = Math.max(0, Math.min(30, BOOK_TARGET[scenario] - loans.length));
  let nextId = s.nextId;
  const fresh: Loan[] = [];
  for (let i = 0; i < want; i++) fresh.push(newLoan(nextId++, month, { ...w, funding: s.funding }, d.u));
  loans = [...loans, ...fresh];
  // ECL on every loan; the provision charge is the change in the allowance plus what was written off.
  loans = loans.map((l) => ({ ...l, allowance: loanEcl(l, w) }));
  const eclTotal = loans.reduce((a, l) => a + l.allowance, 0);
  const charge = eclTotal - s.last.ecl + s.acc.writeOffs;
  const profit = s.acc.interest - s.acc.funding - s.acc.opex - charge;
  const policy = capitalPolicy(s.cet1 + profit, rwaOf(loans), month % 12 === 0);
  const book = loans.reduce((a, l) => a + l.balance, 0);
  const performing = loans.filter((l) => l.stage !== 3).reduce((a, l) => a + l.balance, 0) || 1;
  const report: MonthReport = {
    ...s.acc,
    month,
    book,
    ecl: eclTotal,
    charge,
    profit,
    dividend: policy.dividend,
    recap: policy.recap,
    newLoans: fresh.length,
    nim: ((s.acc.interest - s.acc.funding) * 12) / performing,
  };
  return {
    ...s,
    rng: d.state,
    month,
    nextId,
    loans,
    cet1: policy.cet1,
    repricePending: s.repricePending - pass,
    repriceLeft: Math.max(0, s.repriceLeft - 1),
    hikeLeft,
    scenario,
    scenarioLeft,
    acc: { ...EMPTY_ACC },
    last: report,
    totals: {
      originated: s.totals.originated + fresh.length,
      repaid: s.totals.repaid + s.acc.repaid,
      writtenOff: s.totals.writtenOff + s.acc.writtenOff,
      defaulted: s.totals.defaulted + s.acc.slipped90,
      recaps: s.totals.recaps + (policy.recap > 0 ? 1 : 0),
    },
  };
}

/** One sim minute. Pure: never mutates `s`. */
export function stepBank(s: BankState): BankState {
  const minutes = s.minutes + 1;
  const slot = minutes % M;
  const d = drawer(s.rng);
  const acc = { ...s.acc };
  const loans: Loan[] = [];
  let touched = false;
  for (const l of s.loans) {
    if (l.slot !== slot) {
      loans.push(l);
      continue;
    }
    touched = true;
    const n = service(l, s, acc, d.u);
    if (n) loans.push(n);
  }
  const next: BankState = touched ? { ...s, minutes, rng: d.state, loans, acc } : { ...s, minutes };
  return slot === 0 ? closeMonth(next) : next;
}

/** Visitor events. */
export function rateHike(s: BankState): BankState {
  return { ...s, funding: s.funding + RULES.hikeBps, repricePending: s.repricePending + RULES.hikeBps, repriceLeft: RULES.repriceMonths, hikeLeft: 6 };
}

/**
 * A recession arrives. When the outlook darkens banks downgrade a slice of the book at once (about a quarter of
 * borrowers one notch, a few two), so Stage 2 and lifetime ECL jump up front: the IFRS 9 "cliff effect".
 */
export function recession(s: BankState): BankState {
  const d = drawer(s.rng);
  const w = { scenario: 'recession' as Scenario, hikeLeft: s.hikeLeft };
  const loans = s.loans.map((l) => {
    if (l.stage === 3) return l;
    const x = d.u();
    const notches = x < 0.05 ? 2 : x < 0.28 ? 1 : 0;
    const moved = notches ? { ...l, grade: Math.min(7, l.grade + notches) } : l;
    return { ...moved, stage: stageFor(moved, pdOf(moved, w)) };
  });
  return { ...s, rng: d.state, loans, scenario: 'recession', scenarioLeft: RULES.recession.months };
}

export function goodYear(s: BankState): BankState {
  return { ...s, scenario: 'goodYear', scenarioLeft: RULES.goodYear.months };
}

/** Days-past-due band of a loan, as the city shows it. */
export type Band = 'green' | 'amber' | 'red';
export const bandOf = (l: Pick<Loan, 'k' | 'stage'>): Band => (l.stage === 3 ? 'red' : l.k >= 2 ? 'amber' : 'green');

/** Headline and caption numbers. Computed from the state, never typed. */
export function bankKpis(s: BankState): Record<string, number> {
  const { cvi } = macro(s);
  let book = 0, npa = 0, ecl = 0, s2 = 0, s3Allow = 0, amber = 0, red = 0, pdSum = 0, coll = 0, fresh = 0;
  for (const l of s.loans) {
    book += l.balance;
    ecl += l.allowance;
    if (l.stage === 3) {
      npa += l.balance;
      s3Allow += l.allowance;
      red += 1;
    } else {
      pdSum += pdOf(l, s);
      if (l.stage === 2) s2 += l.balance;
      if (l.k >= 2) amber += 1;
    }
    coll += Math.min(l.balance, collateralNet(l, cvi));
    if (l.born === s.month) fresh += 1;
  }
  const rwa = rwaOf(s.loans);
  const performing = s.loans.length - red;
  return {
    book,
    gnpa: book ? npa / book : 0,
    ecl,
    cet1: cet1Ratio(s.cet1, rwa),
    nim: s.last.nim,
    month: s.month,
    loans: s.loans.length,
    amber,
    red,
    green: s.loans.length - amber - red,
    npa,
    stage2Share: book ? s2 / book : 0,
    coverage: npa ? s3Allow / npa : 0,
    avgPd: performing ? pdSum / performing : 0,
    collateralCover: book ? coll / book : 0,
    rwa,
    cet1Amount: s.cet1,
    funding: s.funding,
    newLoans: s.last.newLoans,
    freshOnRoad: fresh,
    slipped30: s.last.slipped30,
    slipped90: s.last.slipped90,
    writtenOff: s.last.writtenOff,
    writeOffs: s.last.writeOffs,
    recoveries: s.last.recoveries,
    charge: s.last.charge,
    profit: s.last.profit,
    dividend: s.last.dividend,
    recap: s.last.recap,
    costOfRisk: book ? (s.last.charge * 12) / book : 0,
    recession: s.scenario === 'recession' ? s.scenarioLeft : 0,
    goodYear: s.scenario === 'goodYear' ? s.scenarioLeft : 0,
    hike: s.repriceLeft,
  };
}
