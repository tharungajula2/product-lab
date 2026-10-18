import type { Lesson } from '../types';

export const sortingLesson: Lesson = {
  district: 'sorting',
  minutes: 5,
  verified: true,
  idea: 'Real data arrives messy. Cleaning means deciding, openly and column by column, what to do with blanks, strange values and wrong types, and never throwing away the fact that something was missing: a blank is often a signal.',
  surface: `
## 1 — Five problems, five habits

| Problem | Common fixes | Watch out |
|---|---|---|
| Duplicate rows | Remove them | Make sure they are true duplicates |
| Missing values | Drop a mostly empty column; fill with the median or most common value (imputation); or give "missing" its own flag or band | Missingness often carries meaning, such as an income not declared |
| Outliers | Cap at a percentile (winsorising); take a log; or bin | Some outliers are real and important |
| Wrong types | Parse dates and numbers stored as text | Two-digit years |
| Messy categories | Standardise "Salaried", "salaried ", "SALARIED" | Spelling variants hide in the long tail |

## 2 — What the project did with blanks

Project 1 does not guess a missing value. Blanks get their own band, named MISSING, and the data then says what that band means.

| Annual income band (USD) | Weight of evidence | Reading |
|---|---|---|
| Under 40,000 | −0.32 | Riskier than average |
| Over 102,200 | +0.43 | Safest |
| MISSING | −1.14 | Much riskier: an unknown income is a warning sign |

A model that quietly filled those blanks with the median income would have thrown that warning away.

## 3 — Categories and small groups

Categories that hold under 5% of loans are grouped together as OTHER, so no band rests on too few loans to trust.
`,
  deeper: `
## Missing for a reason

Two of the inputs, total current balance and total revolving limit, are missing for loans issued before late 2012. The project drops both: they would behave differently over time, because whether they exist depends on the date, not on the borrower. A column that is missing for a structural reason needs a decision, not a fill.

## Smoothing

When counts are turned into ratios, a band with zero bad loans would divide by zero. The project adds 0.5 to each count so every band has a finite score.

## The rules of cleaning

| Rule | Why |
|---|---|
| Learn every fill value from the training data only | A median taken from the whole file lets the test data quietly shape the training |
| Record every choice | A reviewer must be able to repeat it |
| Keep the raw file untouched | You can always go back |

## In a bank

Data quality checks are a control. A cleaning step that changes a column silently is a model risk, so each rule is written into the configuration and reproduced by code, not done by hand.
`,
};
