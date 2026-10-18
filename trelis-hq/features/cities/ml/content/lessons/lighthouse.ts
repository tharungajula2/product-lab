import type { Lesson } from '../types';

export const lighthouseLesson: Lesson = {
  district: 'lighthouse',
  minutes: 7,
  verified: true,
  idea: 'A model that cannot be explained cannot be approved, defended or acted on. Scorecards turn the log-odds into points anyone can add up; coefficients, feature importance and SHAP show why a model said what it said.',
  surface: `
## 1 — Ways to explain a model

| Technique | What it shows |
|---|---|
| Coefficients | For linear and logistic models: each input’s push |
| Feature importance | For trees: how much each input improved the splits |
| Permutation importance | Shuffle one input; the more the score drops, the more the model relied on it |
| SHAP values | For any model: how much each input pushed this one prediction up or down |
| Partial dependence | How the prediction changes as one input changes, on average |
| Reason codes | The top reasons for a credit decision, given to the customer |

## 2 — The scorecard: the same model in points

A PD of 0.0052 is hard to use at a branch. Points are easy: add them up and compare with a cut-off.

| Anchor | Value |
|---|---|
| Base score | 600 points at odds of 50 : 1 |
| Points to double the odds | 20 |

| Score | Odds (good : bad) | PD |
|---|---|---|
| 560 | 12.5 : 1 | 7.4% |
| 600 | 50 : 1 | 2.0% |
| 640 | 200 : 1 | 0.5% |

## 3 — Points for a band

Real grade points in the project’s scorecard:

| Grade | A | B | C | D | E | OTHER (F, G) |
|---|---|---|---|---|---|---|
| Points | 77 | 65 | 57 | 50 | 47 | 41 |

The two borrowers from the Training Grounds, now scored: the safe borrower totals 639 points (PD 0.51%), the risky borrower 528 (PD 19.5%). The same answers as the logistic regression, because the scorecard is the model.
`,
  deeper: `
## How the points are built

$$
\\text{Score} = \\text{Offset} + \\text{Factor} \\times \\ln(\\text{odds of good})
$$

where

$$
\\text{Factor} = \\frac{\\text{PDO}}{\\ln 2} = \\frac{20}{0.693} = 28.85
$$

$$
\\text{Offset} = 600 - 28.85 \\times \\ln 50 = 487.12
$$

The total is shared across the 10 inputs, so each band carries its own points.

Worked example (real): grade A has a weight of evidence of +1.054 and the grade weight is −0.618, so $$\\text{points} = 58.34 + 28.85 \\times 0.618 \\times 1.054 = 77$$. Grade E: $$58.34 + 28.85 \\times 0.618 \\times (-0.622) = 47$$.

## The rating scale

The scores are cut into eight equal-sized grades. The default rate must rise steadily from grade 1 to grade 8; in the project it goes from 0.86% to 7.72%, a nine-fold spread. A bank uses a scale like this to set policy by grade: approve grades 1–5 automatically, refer 6–7, price 8 higher or decline.

## SHAP in a sentence

SHAP gives each input a share of the credit or blame for one prediction, so you can say "this application was pushed up mainly by many recent enquiries". It makes boosted models partly explainable.

## Explainability is a trade

| Model | Explainable? |
|---|---|
| Logistic regression, scorecard | Very |
| Decision tree | Yes |
| Random forest, boosting | Partly (with SHAP) |
| Neural network | Hardly |

## In a bank

Reason codes are often a regulatory expectation for declined applicants. The explanation has to be as reliable as the score.
`,
};
