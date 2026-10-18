import type { Lesson } from '../types';

export const libraryLesson: Lesson = {
  district: 'library',
  minutes: 6,
  verified: false,
  idea: 'A model only knows what is in its context, so building with AI is mostly the work of getting the right few pages in front of it: a project file it always reads, documents it can fetch, and retrieval when there are too many to paste.',
  surface: `
## 1 — Three ways to feed a model

| Way | What it is | Use it when |
|---|---|---|
| **Project file** | A short file the tool reads at the start of every session (for example CLAUDE.md or AGENTS.md) | Rules and facts that are always true for this project |
| **Attach / paste** | You put the document in the chat | One document, used now |
| **Retrieval (RAG)** | The system searches your documents and pastes only the best few passages | Too many documents to fit, or they change |

## 2 — Retrieval in four steps

| Step | What happens |
|---|---|
| 1. Chunk | Cut documents into passages of a few hundred words |
| 2. Embed | Turn each passage into a list of numbers (an **embedding**) that captures its meaning |
| 3. Search | Turn the question into numbers too; find the passages whose numbers sit closest |
| 4. Answer | Paste the top few passages into the context and ask the model to answer from them |

**Embedding**: a meaning-fingerprint. "Loan default" and "borrower stops paying" land near each other even though they share no words.

## 3 — What goes in a project file

- What the project is, in five lines.
- Who you are and how you want to be spoken to.
- The rules that must not break (never touch folder X, always run the tests).
- Where things live, and the commands that matter.
- Keep it **short**. It is read every time and costs tokens every time.
`,
  deeper: `
## Why retrieval fails (and how to see it)

| Symptom | Likely cause | Fix |
|---|---|---|
| Right document, wrong passage | Chunks cut mid-idea | Chunk by section; overlap a little |
| Answer ignores your policy | The policy never reached the context | Print what was retrieved; check it |
| Confident wrong answer | The retrieved text did not contain it, so the model guessed | Tell it to say "not found" when the context lacks the answer |
| Old answer | Documents were not re-indexed | Re-index when sources change |

## The rule behind all of it

**Put the evidence in the context, and ask for the answer to cite it.** If the model cannot point to the passage it used, treat the answer as a guess.

## In a bank

Retrieval is how an internal assistant can answer from the credit policy without that policy ever being used to train a public model. The index and the model must both sit where your bank's data rules allow; the Gatehouse covers that line.
`,
};
