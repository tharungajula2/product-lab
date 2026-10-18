import type { Lesson } from '../types';

export const forgeLesson: Lesson = {
  district: 'forge',
  minutes: 8,
  verified: true,
  idea: 'Features are raw columns made ready for a model. In credit scoring the classic way is to cut each input into bands, give every band a weight of evidence, and keep only the inputs whose information value shows they can tell good borrowers from bad.',
  surface: `
## 1 — Turning columns into inputs

| Technique | Example |
|---|---|
| One-hot encoding | One yes/no column per category |
| Ordinal encoding | Low = 1, medium = 2, high = 3 |
| Binning | Age becomes age bands |
| Ratios | $$\\text{EMI} \\div \\text{income}$$ |
| WoE encoding | Replace each band with its weight of evidence (credit scorecards) |

Feature engineering is where domain knowledge pays off: a model given FOIR or utilisation directly learns faster than one that has to find them.

## 2 — Weight of evidence, per band

Each input is cut into bands, then each band gets one number that says how strongly it points to good or bad borrowers.

$$
\\text{WoE} = \\ln\\left(\\frac{\\text{share of all good loans in the band}}{\\text{share of all bad loans in the band}}\\right)
$$

| WoE | Reads as |
|---|---|
| Positive | More than its share of good loans: safer than average |
| Zero | Tells you nothing |
| Negative | More than its share of bad loans: riskier than average |

How the project cuts the bands: start with 20 equal-sized bands, then merge neighbours until every band holds at least 5% of loans and risk moves in one direction only (monotonic).

## 3 — Information value, per input

IV adds up every band's contribution to score a whole input.

| IV | Strength |
|---|---|
| Below 0.02 | Useless: dropped |
| 0.02 – 0.1 | Weak |
| 0.1 – 0.3 | Medium |
| 0.3 – 0.5 | Strong |
| Above 0.5 | Suspicious: too good, check for leakage |

## 4 — The real ranking

| Input | IV |
|---|---|
| Grade | 0.294 |
| Interest rate | 0.277 |
| Credit enquiries, last 6 months | 0.076 |
| Annual income | 0.060 |

Of 48 inputs tested, 12 cleared 0.02. Two were then dropped as unstable, leaving 10 inputs for Model B. Model A drops grade, sub-grade and interest rate too, leaving 7.
`,
  deeper: `
## Why bands, not raw numbers

Raw inputs are messy: income runs from tiny to millions, with outliers and blanks, and the link to default is rarely a straight line. WoE bands tame outliers and blanks, make risk move in one clear direction, and put every input on the same scale. Every band can be explained to a credit committee and a regulator.

## A worked IV

Two bands. Band 1 holds 80% of goods and 60% of bads; band 2 holds 20% and 40%. This is an illustration, not project data.

| Band | Goods | Bads | WoE | Contribution |
|---|---|---|---|---|
| 1 | 80% | 60% | $$\\ln(0.80 \\div 0.60) = +0.29$$ | $$0.20 \\times 0.29 = 0.058$$ |
| 2 | 20% | 40% | $$\\ln(0.20 \\div 0.40) = -0.69$$ | $$-0.20 \\times -0.69 = 0.139$$ |

IV is the sum, 0.197: a medium input.

## Two models, one question

Grade, sub-grade and interest rate are LendingClub's own risk assessment. Model A asks how well borrowers can be ranked from fundamentals alone; Model B asks how well with everything. The gap between them shows how much signal was already in the platform's pricing.

## The unstable pair

Total current balance and total revolving limit are missing for loans before late 2012, so they would behave differently over time. They are dropped even though they passed the IV cut.

## In a bank

Features are part of the model's definition. A feature that cannot be explained, or that will not exist at the moment of scoring, does not go in.
`,
};
