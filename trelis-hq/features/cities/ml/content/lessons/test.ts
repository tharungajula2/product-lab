import type { Lesson } from '../types';

export const testLesson: Lesson = {
  district: 'test',
  minutes: 8,
  verified: true,
  idea: 'A model must pass three tests on loans it has never seen: it must rank risky borrowers above safe ones, its probabilities must be accurate, and it must stay stable. Passing one is not passing all.',
  surface: `
## 1 — Three tests, like a weather forecaster

Ranking asks: on days she said "high chance of rain", did it rain more than on days she said "low"? Calibration asks: on all the days she said 30%, did it rain on about 30%? Stability asks: is she still forecasting for the climate she learned on?

| Test | Measures | Checked on |
|---|---|---|
| Ranking | AUC, Gini, KS | Train, test, out-of-time |
| Calibration | Brier score, Hosmer–Lemeshow | Train, test, out-of-time |
| Stability | PSI, CSI | Train against out-of-time |

## 2 — AUC and Gini

Pick one loan that defaulted and one that did not, at random. AUC is the chance the model gave the defaulter the higher PD. A coin toss scores 0.5; a perfect model scores 1. $$\\text{Gini} = 2 \\times \\text{AUC} - 1$$.

| Model | Sample | AUC | Gini |
|---|---|---|---|
| Model A (7 inputs) | Out-of-time 2014 | 0.636 | 0.271 |
| Model B (10 inputs) | Train | 0.684 | 0.368 |
| Model B | Test | 0.682 | 0.363 |
| **Model B** | **Out-of-time 2014** | **0.692** | **0.385** |

KS for Model B on 2014 is 0.284.

## 3 — How to read it

- Test close to train: the model has not memorised its training loans
- Model B beats Model A by about 0.07 of Gini: the platform’s own grade and rate carry real extra signal
- A Gini near 0.38 is modest, and honest: every loan was already approved, so the riskiest applicants never appear in the data
`,
  deeper: `
## KS in one picture

Sort loans from riskiest to safest and walk down the list. At each point compare the share of all defaulters passed with the share of all good loans passed. KS is the widest gap. In the project the three riskiest grades hold 37% of all loans but 65% of all defaults, and the widest gap, 27.4 points, sits there.

## Calibration

The Brier score is the average of $$(\\text{predicted PD} - \\text{outcome})^2$$, where the outcome is 1 for default and 0 otherwise. Lower is better. Compare it with a model that predicts 3.43% for everyone, which scores 0.0331; Model B scores 0.0326 on test.

The Hosmer–Lemeshow test sorts loans into ten groups by predicted PD and compares predicted with actual defaults. A p-value above 0.05 passes.

| Model B | HL p-value | Result |
|---|---|---|
| Train | 0.0004 | Fails |
| Test | 0.494 | Passes |
| Out-of-time 2014 | 0.0012 | Fails |

With 184,525 or 235,628 loans the test detects gaps far too small to matter, so it is read together with a grade-by-grade table. The project tried intercept recalibration and Platt scaling; at this sample size the test still flagged a gap, and the project says so openly.

## The confusion matrix

For a chosen threshold, count true positives, false positives, false negatives and true negatives. Accuracy, precision, recall and F1 all come from those four counts.

## Hold the test set back

Score the chosen model on the untouched test set, and on an out-of-time sample if it will be used on future cases. If it fails, go back; do not keep tweaking against the test set.
`,
};
