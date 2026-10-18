import type { Lesson } from '../types';

export const sourceLesson: Lesson = {
  district: 'source',
  minutes: 6,
  verified: true,
  idea: 'Every model starts as a question, not as data: turn a vague business wish into one precise yes-or-no target, written down as exactly as a reporting definition, and only then go and fetch the rows.',
  surface: `
## 1 — From a wish to a question

The business says: "we lose too much on bad loans". That is not yet something a model can answer. Framing turns it into a question with a unit, a moment and a measure of success.

| Framing question | Answer in the running example |
|---|---|
| What do we predict? | Will this loan default within 12 months of being issued? |
| For what unit? | One loan |
| When is the prediction made? | On the day of application, before approval |
| Classification or regression? | Classification: yes or no |
| What may the model use? | Only what is known at application |
| How is success judged? | Ranks bad loans above good ones, and the predicted chances match reality |
| What is the baseline? | Predict the average default rate for everyone |

- **Target (label):** the answer the model learns to predict. Here: defaulted within 12 months, yes or no
- **Baseline:** the simplest answer to beat. A model that cannot beat it is not worth running

## 2 — The running example: the river's spring

The whole valley follows one real project: a retail credit-risk system built on public loans.

| Item | Value |
|---|---|
| Data | 466,285 personal loans from LendingClub, a US lending platform that made its loan records public |
| Issued | 2007 to 2014 |
| Columns | 75 per loan |
| Target | Default within 12 months of issue |
| Defaults in the target | 16,018 loans, which is 3.44% |

Why 12 months: both IFRS 9 Stage 1 and Basel work with a one-year chance of default, so the model answers exactly the question the rules ask.

## 3 — Two kinds of column

| Group | Examples | May the model use it? |
|---|---|---|
| Known at application | Loan amount, term, interest rate, grade, income, DTI, home ownership, purpose | Yes |
| Known only later | Loan status, payments received, recoveries, last payment date | No: used only to define default, loss and exposure |
| Identifiers and free text | Loan ID, URL, job title | No |

Keeping these two groups apart is the first rule of the project. A model that learns from "payments received" looks brilliant and is useless on the day of application.
`,
  deeper: `
## Defining the target takes work

The data has no "default date", only a status and a last payment date. The project builds the target in three moves.

| Move | Rule, exactly as coded |
|---|---|
| Which loans defaulted? | Status is Charged Off, Default, or Late (31–120 days) |
| When? | Estimated default date = last payment date + 3 months, roughly when 90 days overdue is reached |
| Within 12 months? | Default 0–12 months after issue means the target is 1; otherwise 0 |

| Result | Loans | Share |
|---|---|---|
| All loans | 466,285 | 100% |
| Ever defaulted | 50,968 | 10.93% |
| Defaulted within 12 months (the target) | 16,018 | 3.44% |
| Defaulted after 12 months | 34,950 | 7.50% |

## The commonest framing mistake

Predicting something that is easy but not useful, or defining the target loosely ("bad customer") so that it means different things in different months. Write the target down as precisely as a reporting definition.

## A caution about the data

Every loan in the file was already approved by LendingClub. The riskiest applicants were turned away and never appear, which is called sampling bias. It is one reason the ranking scores later in the valley look modest.

## In a bank

The framing table is the first page of the model document. A reviewer should be able to read it and know exactly what the model is for and what it is not for.
`,
};
