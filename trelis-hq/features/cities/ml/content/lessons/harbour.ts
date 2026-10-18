import type { Lesson } from '../types';

export const harbourLesson: Lesson = {
  district: 'harbour',
  minutes: 6,
  verified: true,
  idea: 'A model only matters once it is used. Deployment is choosing how it scores (nightly for everyone, or live per application), writing it down so someone independent can check it, and wiring its output into the decisions that use it.',
  surface: `
## 1 — Ship and watch

| Step | What happens |
|---|---|
| Document | What the model predicts, the data, the choices and why, the results, the limits |
| Deploy | Batch or real-time |
| Monitor | Watch inputs, scores and real outcomes every month |
| Retrain | When performance slips, rebuild on fresh data |

## 2 — Two ways to score

| Mode | How it works | Good for |
|---|---|---|
| Batch | Score all loans every night | Provisions, portfolio reviews, pre-approved offers |
| Real-time | Score each application through an API in milliseconds | Approving or declining at the point of application |

## 3 — What the score is used for

In the running example the model’s output feeds a chain of decisions.

| Use | How |
|---|---|
| Policy by grade | Approve grades 1–5 automatically, refer 6–7, price 8 higher or decline |
| Provisions | $$\\text{PD} \\times \\text{LGD} \\times \\text{EAD}$$ feeds IFRS 9: USD 278.5 million on the 2014 book, 15.2% of exposure |
| Capital | The same PD and LGD go into the Basel IRB formula |

## 4 — Documentation

In banks, model risk management requires the document, and an independent team re-checks it. It records the target, the data, every design choice, the validation results (ranking, calibration, stability) and the limits.
`,
  deeper: `
## What Project 1 ships

The project’s outputs are the scorecard, the eight-grade rating scale, the validation tables, the provisions and capital figures and a self-contained dashboard that brings them together. It also has a small AI analyst that answers questions about the project’s own results. The cheatsheet does not describe a production scoring service for it, so treat deployment here as the general pattern plus the project’s deliverables.

## MLOps

MLOps is the practices and tools that keep models running reliably in production: versioning, automated retraining, monitoring. A deployed model is a living thing with an owner, a version and a review date.

## Champion and challenger

The champion is the model in production. A challenger runs alongside, scoring but not deciding, to show whether something better has become possible.

## Operational concerns

| Concern | Why it matters |
|---|---|
| Same inputs at scoring as at training | A mismatch silently breaks the model |
| Version everything | You must be able to say which model scored which loan |
| Latency | A real-time score has milliseconds, not minutes |
| Fallback | What happens when the service is down |

## In a bank

Independent validation, change control and sign-off sit between "built" and "live". The Harbour is where those gates are.
`,
};
