import type { Lesson } from '../types';

export const balanceLesson: Lesson = {
  district: 'balance',
  minutes: 6,
  verified: true,
  idea: 'When the thing you care about is rare, a model can look accurate by ignoring it. Change the measure first; then weights, resampling or the threshold. Defaults here are 3.44% of loans, so "nobody defaults" is right 96.56% of the time and useless.',
  surface: `
## 1 — The trap

The cheatsheet’s illustration: 1,000 transactions, 20 of them fraud. A model that says "not fraud" every time is 98% accurate and catches nothing.

The running example has the same shape. Of 466,285 loans, 16,018 defaulted within 12 months: 3.44%. A model that predicts "no default" for every loan would be right about 96.56% of the time and find no defaulter at all.

## 2 — The remedies

| Remedy | Big-picture idea | Note |
|---|---|---|
| Use the right metric | Judge by recall, precision, AUC or PR-AUC, not accuracy | Always the first fix |
| Stratified split | Keep the same rare-case share in every part | Done in the project: 3.43% in train and test |
| Class weights | A missed positive costs more than a false alarm | Simple, no data changes |
| Undersampling | Use fewer of the common class | Faster, throws data away |
| Oversampling | Repeat rare examples | Can cause memorising |
| SMOTE | Create new synthetic rare examples between similar ones | A smarter oversample |
| Threshold moving | Flag at a lower probability, such as 0.2 instead of 0.5 | Trades false alarms for catches |

## 3 — Two rules

- Resample the training data only, never validation or test, or the scores become fiction
- After resampling or weighting, predicted probabilities are no longer true probabilities. Recalibrate them if the probability itself is used, as a PD is

## 4 — What Project 1 did

It judged its models by ranking measures (AUC, Gini, KS) and by calibration, not by accuracy, and its stratified splits kept the real default rate in every part. The cheatsheet does not describe any resampling for the PD model, so the weights and SMOTE above are the general toolkit rather than steps the project took.
`,
  deeper: `
## The threshold decides the trade

A classifier gives a probability; a threshold turns it into a decision. The cheatsheet’s illustration (not project data):

| Threshold | Flagged | Recall | Precision |
|---|---|---|---|
| 0.5 | 60 | 35% | 58% |
| 0.3 | 150 | 60% | 40% |
| 0.1 | 400 | 88% | 22% |

The right threshold depends on costs: what a missed defaulter costs against what a wrongly declined good customer costs. The model informs a business decision; it does not make it.

## Precision and recall

Precision asks, of those flagged, how many really defaulted. Recall asks, of real defaulters, how many were caught. Flag no one and accuracy looks high while recall is zero.

## PR curve

For very rare positives the PR curve and PR-AUC are more honest than the ROC curve, because they ignore the huge pile of easy negatives.

## In credit

Credit models usually avoid heavy resampling because the probability itself is the product: it feeds provisions and capital. A scorecard is judged by whether it ranks borrowers correctly and whether its PDs match the real rate.
`,
};
