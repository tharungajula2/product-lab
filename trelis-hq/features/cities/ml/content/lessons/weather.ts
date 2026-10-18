import type { Lesson } from '../types';

export const weatherLesson: Lesson = {
  district: 'weather',
  minutes: 7,
  verified: true,
  idea: 'A deployed model is never finished. The world changes, so you watch whether today’s borrowers still look like the ones the model learned from, using PSI, and you retrain when they do not. Model risk is the discipline of doing this on purpose.',
  surface: `
## 1 — Two kinds of drift

| What drifts | Plain meaning | How to spot it |
|---|---|---|
| Data drift | The inputs change: new customer types, a new channel | PSI and CSI |
| Concept drift | The link between inputs and outcome changes: a recession makes the same borrower riskier | Falling AUC, predicted and actual rates parting |

## 2 — PSI: has the population moved

The population stability index compares how scores were spread in training with how they are spread now. For each score band, work out the term below, then add the bands up:

$$
\\text{PSI} = \\sum_{i=1}^{n} \\left(\\text{now}_i - \\text{then}_i\\right) \\times \\ln\\left(\\frac{\\text{now}_i}{\\text{then}_i}\\right)
$$

- $$\\text{now}_i$$ is the share of scores in band $$i$$ now
- $$\\text{then}_i$$ is the share of scores in band $$i$$ in training
- $$n$$ is the number of score bands

| PSI | Reading |
|---|---|
| Below 0.1 | Stable |
| 0.1 – 0.25 | Watch it |
| Above 0.25 | The population has shifted; review the model |

Worked example (illustrative): a band held 25% in training and 30% now, so $$(0.30 - 0.25) \\times \\ln(1.2) = 0.009$$.

## 3 — The real result

Comparing the training loans with 2014:

| Measure | Value | Reading |
|---|---|---|
| Score PSI, Model A | 0.005 | Stable |
| Score PSI, Model B | 0.007 | Stable |
| Input that moved most (DTI), CSI | 0.042 | Still stable |

CSI, the characteristic stability index, is the same calculation on one input at a time, to find which input moved.

## 4 — The loop

Monitor every month: inputs, scores and real outcomes. When PSI crosses 0.25, or performance slips, retrain on fresh data, validate again and redeploy. In the valley, the Weather Station raises its flag and a retraining train sets off for the Training Grounds.
`,
  deeper: `
## Portfolio monitoring in the project

Beyond model stability the project watches the book itself: default rates by vintage at fixed ages (months on book), delinquency status by vintage, and the path from origination grade to final outcome. Vintage curves show that the crisis-era 2007 and 2008 loans were far worse at every age, and that from 2010 the book settled near 3.5% by month 12.

## An honest limit

LendingClub provides one snapshot of each loan, not a month-by-month history, so true roll rates cannot be calculated. The project says so, and uses status tables as a stand-in.

## Assumptions to watch

| Assumption | Risk |
|---|---|
| One lifetime-PD curve for the whole book, with no link to the economy | It will not move in a recession |
| Loans still running are counted as survivors | Later months may look safer than they will turn out |

## Model risk

Model risk is the chance of loss from a wrong or misused model. Its practices: document everything, validate independently, monitor, set limits on use, and state shortcuts openly. The project’s table of what is real, what is a proxy and what is only a demonstration is a small example.

## Retraining

Rebuild on fresh data only when the evidence says so, and validate the new version before it replaces the old one. A retrained model resets the PSI baseline.

## In a bank

Thresholds such as 0.1 and 0.25 are written into the monitoring policy, with named owners and a required action at each level.
`,
};
