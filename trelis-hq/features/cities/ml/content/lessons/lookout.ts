import type { Lesson } from '../types';

export const lookoutLesson: Lesson = {
  district: 'lookout',
  minutes: 6,
  verified: true,
  idea: 'Before modelling, look hard at the data: how big it is, how rare the target is, what each column looks like and how risk moves across it and across time. EDA tells you what the model will be able to find, and what it will not.',
  surface: `
## 1 — Seven questions for the hilltop

EDA means exploratory data analysis: looking before you build.

| Question | What you look at |
|---|---|
| How big, and how rare is the target? | Row count; share of positives (the target rate) |
| What does each column look like? | Minimum, maximum, average, typical value |
| What is missing? | Share of blanks per column, and whether blanks mean something |
| Are there strange values? | Outliers: an income of ₹10 crore, an age of 150 |
| Which columns move with the target? | Target rate by band of each column |
| Which columns move together? | Correlation between columns |
| Does anything change over time? | Everything above, by month or year |

## 2 — Words you will meet

| Term | Plain meaning |
|---|---|
| Mean | The average |
| Median | The middle value when sorted; not pulled by extremes |
| Standard deviation | How far values typically sit from the average |
| Skew | A lopsided distribution with a long tail on one side. Income is right-skewed |
| Correlation | How strongly two things move together, from −1 to +1 |
| Spearman | A correlation on ranks; safer with skew and outliers |

Correlation is not causation: ice-cream sales and drownings both rise in summer.

## 3 — What the running example shows

The target rate changes by year of issue (the vintage). That is EDA by time.

| Vintage | 12-month default rate |
|---|---|
| 2008 | 6.56% |
| 2013 | 3.18% |
| 2014 | 3.44% |

The early book was small and risky, and LendingClub tightened as it grew. A random split of this file would hide that change; the Dam deals with it.
`,
  deeper: `
## Risk by band

Looking at target rate by band is how the project found its signal. For annual income, risk falls smoothly as income rises, from a weight of evidence of −0.32 for incomes under 40,000 USD to +0.43 above 102,200 USD. A smooth line like this is what you want to see before trusting an input.

## Which columns carry signal

The Forge turns this into a ranking. Of 48 inputs tested, grade (0.294) and interest rate (0.277) came out on top; most of the rest were weak.

## Correlated inputs

Two inputs can carry almost the same information. The cheatsheet's example is grade and interest rate. A model cannot tell which deserves the credit, so its weights become unstable. VIF, the variance inflation factor, measures it; a common rule is to worry above about 5.

## Keep EDA honest

| Habit | Why |
|---|---|
| Look at the training data only when you will use what you learn to build | Looking at test data and then tuning against it makes the test unfair |
| Look at time | A pattern that drifts will break the model later |
| Write down what you saw | The model document starts here |
`,
};
