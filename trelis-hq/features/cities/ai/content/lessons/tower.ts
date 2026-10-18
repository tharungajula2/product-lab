import type { Lesson } from '../types';

export const towerLesson: Lesson = {
  district: 'tower',
  minutes: 6,
  verified: false,
  idea: 'What you cannot see you cannot run: track what the system did, what it cost and how often it was right, and match the model to the task so you pay for thinking only where thinking is needed.',
  surface: `
## 1 — Four dials on the tower

| Dial | Question | If it goes wrong |
|---|---|---|
| **Quality** | How often is the output accepted? | Pass rate falls, rework rises |
| **Cost** | Tokens used, and the rupees they turn into | A surprise bill |
| **Speed** | How long from request to result? | People stop using it |
| **Context** | How full are the windows? | Quality drops quietly |

## 2 — Observability, simply

Keep a record of every run: what was asked, which model, how many tokens, what tools were called, what the result was. With that you can answer "why did it cost that?" and "when did it start getting worse?".

## 3 — Which model for which job

| Job | Start with |
|---|---|
| Extract, classify, reformat | A small, fast model |
| Draft, summarise, routine code | A mid-size model |
| Plan, review, hard reasoning | A frontier model |
| Same task a thousand times a day | The smallest that passes your evals |

## 4 — Cost habits

- Put a budget and an alert on every key.
- Keep prompts and project files short.
- Reuse cached context where the tool supports it.
- Do not loop an agent without a stop rule.
`,
  deeper: `
## A rupee estimate

$$\\text{tokens} \\times \\text{price per token}$$. A job that reads 50,000 tokens and writes 5,000 costs less than one that re-reads the same 50,000 on twenty follow-ups. Multiply the cost of one run by how often it runs a month before you promise anyone a number.

> Prices, limits and plan names change often. As of Oct 2026, check the vendor's pricing page and your own usage dashboard rather than any figure written here.

## Evals decide model changes

When a new model appears, do not switch on reputation. Run your fixed set of cases through both and compare pass rate, speed and cost. Keep the cheaper one if the pass rate holds.

## Incident habits

| When | Do |
|---|---|
| Quality drops | Check the last change to prompt, model or data first |
| Cost spikes | Look for a loop or a very long context |
| Output is risky | Pause the agent, keep the log, tell the owner |

## In a bank

The log is also your audit trail. Decide how long it is kept, who can read it and what it must not contain before you turn it on.
`,
};
