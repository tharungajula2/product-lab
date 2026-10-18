import type { Lesson } from '../types';

export const draftingLesson: Lesson = {
  district: 'drafting',
  minutes: 5,
  verified: false,
  idea: 'Thinking is cheap and rework is expensive, so make the AI plan before it builds: a clear spec in, a plan you can read and correct, and the work cut into sessions small enough to finish and check.',
  surface: `
## 1 — Why plan first

A vague request gets a confident guess. A guess that turns out wrong is built, tested, rejected and rebuilt, and every pass costs time and tokens. A two-minute plan catches the wrong guess before any work exists. In the city, watch what a **vague spec** does to the rework count.

## 2 — A spec in six lines

| Line | Question it answers |
|---|---|
| Goal | What must be true when this is done? |
| Why | Who needs it and what it changes |
| Inputs | Which files, data or documents it may use |
| Out of scope | What it must not touch |
| Done means | The checks that prove it (tests, a number, a screen) |
| Risks | What could go wrong, and what must stop and ask |

## 3 — Plan mode

Most coding agents have a plan mode: the agent reads and proposes but changes nothing. You read the plan, fix it, then let it run. **If you cannot explain the plan back in your own words, do not approve it.**

## 4 — Cut the work into sessions

- One session, one goal, one set of files.
- Each session ends with a check and a short note in the progress log.
- Order sessions so each builds on a checked result.
`,
  deeper: `
## A good plan has four properties

| Property | Test |
|---|---|
| **Specific** | Names files, functions or tables, not "improve the code" |
| **Ordered** | Each step can be checked before the next starts |
| **Bounded** | Says what is out of scope |
| **Reversible** | You can undo it if the check fails |

## How much planning

| Task | Plan |
|---|---|
| Fix a typo | None. Just do it |
| Add a small feature | A few lines, read before approving |
| Change how data flows | A written spec and a plan in plan mode |
| Anything touching money, customers or regulators | Spec, plan, review by a person, then work |

## Ask the model to find the gaps

Before it builds, ask: "What is unclear in this spec? What would you assume? What could go wrong?" Answers to those three questions are cheaper than a rebuild.
`,
};
