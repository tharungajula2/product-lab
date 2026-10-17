// The living bank's teaching parameters. Every number here is ILLUSTRATIVE: chosen so the toy bank
// behaves like a real one in shape, not calibrated to any real bank or to RBI figures.
// Ported from the first city's rule pack (features/credit-risk-city/content/rules, removed in Session 4).

export type Segment = 'retail' | 'sme' | 'corporate';

export const SEGMENTS: Segment[] = ['retail', 'sme', 'corporate'];

export const RULES = {
  /** 12-month PD by internal grade, G1 (best) to G8. */
  gradePd: [0.0005, 0.001, 0.0025, 0.005, 0.01, 0.025, 0.06, 0.15],
  pdFloor: 0.0003,
  pdCap: 0.999,
  /** SICR (significant increase in credit risk): current PD ÷ PD at origination at or above this → Stage 2. */
  sicrPdRatio: 2,
  /** Roll-rate model: relative miss propensity by bucket (current, 1–30, 31–60, 61–90 days past due). */
  rollMissWeights: [1, 4, 8, 12],
  /** Share of borrowers who did not miss and clear all their arrears that month, by bucket. */
  rollCureShares: [0, 0.5, 0.3, 0.2],
  rollMissCap: 0.95,
  /** Recovery on the unsecured part of a defaulted loan, and the cost of recovering. */
  unsecuredRecoveryRate: 0.1,
  recoveryCostRate: 0.05,
  /** Collateral haircut: forced-sale discount on the value the bank holds. */
  haircut: 0.3,
  /** Months a defaulted loan spends at the Recovery Docks before the bank recovers what it can and writes off the rest. */
  workoutMonths: 12,
  /** Standardised-approach risk weights. */
  riskWeights: { retail: 0.75, sme: 0.85, corporate: 1 } as Record<Segment, number>,
  /** Defaulted loans: 150% risk weight while specific provisions are under 20% of the balance, then 100%. */
  defaultedRwLow: 1.5,
  defaultedRwHigh: 1,
  defaultedProvisionThreshold: 0.2,
  /** Operating cost as an annual share of the loan book. */
  opexRate: 0.012,
  /** Cost of funds (deposits and borrowings) per year, before any rate hike. */
  fundingRate: 0.065,
  /** Pricing: funding + expected loss + capital charge + opex + margin (all annual). */
  pricingCet1: 0.11,
  hurdleRate: 0.15,
  margin: 0,
  /** Capital policy: at each year end, pay out capital above this CET1 ratio; below the minimum the bank is recapitalised to `recapTo` at once. */
  cet1Target: 0.16,
  cet1Minimum: 0.045,
  cet1MinPlusBuffer: 0.07,
  recapTo: 0.08,
  /** A rate hike: 50 bps on funding at once, passed on to (floating-rate) loans over three months. */
  hikeBps: 0.005,
  repriceMonths: 3,
  /** Scenarios: PD multiplier, collateral value index, months they last. */
  recession: { pd: 1.8, cvi: 0.85, months: 12 },
  goodYear: { pd: 0.7, cvi: 1.05, months: 12 },
  /** Loans in the book on day one, and how many sim minutes make one bank month. */
  bookSize: 240,
  monthMinutes: 120,
} as const;

export type Rules = typeof RULES;
