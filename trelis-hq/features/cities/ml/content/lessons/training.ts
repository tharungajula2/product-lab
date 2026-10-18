import type { Lesson } from '../types';

export const trainingLesson: Lesson = {
  district: 'training',
  minutes: 8,
  verified: true,
  idea: 'Start with a dumb baseline, then the simplest real model. Logistic regression adds up the evidence from each input into one number and turns it into a probability. It is the credit standard because every push on a decision can be read line by line.',
  surface: `
## 1 — Always start with a baseline

Predict the average default rate for everyone. In the project that is 3.43%. Any model that cannot beat it is not worth running.

## 2 — Probability, odds, log-odds

Three ways of saying the same thing.

| Probability of default | Odds (bad : good) | Log-odds |
|---|---|---|
| 50% | 1 : 1 | 0 |
| 20% | 1 : 4 | −1.39 |
| 3.4% | 1 : 28 | −3.34 |
| 1% | 1 : 99 | −4.60 |

Probability is stuck between 0 and 1. Log-odds can be any number, which makes them natural to build by adding.

## 3 — Add up the evidence

$$
z = \\text{intercept} + \\text{weight}_1 \\times \\text{WoE}_1 + \\text{weight}_2 \\times \\text{WoE}_2 + \\cdots
$$

then

$$
\\text{PD} = \\frac{1}{1 + e^{-z}}
$$

- The intercept, −3.338, is the log-odds of an average borrower: it works back to 3.43%, the training default rate
- The weights are learned by maximum likelihood: choose the ones that make the real outcomes most likely

## 4 — Two borrowers, same model

| Input | Safe borrower | Risky borrower |
|---|---|---|
| Grade | A | E |
| Credit enquiries | none | 2 or more |
| Annual income | over 102,200 USD | under 40,000 USD |
| **z** | −5.26 | −1.43 |
| **PD** | **0.52%** | **19.3%** |

The same starting point, pushed in opposite directions by the evidence: half a percent for one, nearly one in five for the other.
`,
  deeper: `
## Reading the weights

| Input | Coefficient | Significant? |
|---|---|---|
| Intercept | −3.338 | Yes |
| Annual income | −0.920 | Yes |
| Credit enquiries | −0.748 | Yes |
| Grade | −0.618 | Yes |
| Sub-grade | −0.107 | No |
| Term | −0.017 | No |

Every coefficient is negative, and that is correct: WoE is positive for safe bands while the model predicts default, so a safer band pushes the log-odds down. A positive coefficient would mean something is wrong, and the code flags it.

Sub-grade and term are not significant once grade and interest rate are in, because they repeat the same information. In production they would be candidates to drop.

## How a model learns, in general

| Piece | Plain meaning |
|---|---|
| Parameters | The numbers the model learns |
| Loss function | A score of how wrong it is; lower is better |
| Gradient descent | Nudge each parameter in the direction that lowers the loss, and repeat, like walking downhill in fog |
| Hyperparameters | Settings you choose before training |

## A baseline you can measure

A model that predicts 3.43% for everyone has a Brier score of 0.0331. Model B scores 0.0326 on test: better, but only a little, which is normal when defaults are rare.

## Why not something fancier

Every decision must be explained, for example "declined mainly because of many recent credit enquiries and low income". With WoE inputs each push can be read directly. That is why logistic regression remains the standard for bank scorecards.
`,
};
