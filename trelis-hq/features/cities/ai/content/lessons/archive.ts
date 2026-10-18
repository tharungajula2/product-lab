import type { Lesson } from '../types';

export const archiveLesson: Lesson = {
  district: 'archive',
  minutes: 5,
  verified: false,
  idea: 'The model forgets everything when a session ends, so anything that must last has to be written to a file: the progress log, the rules and the decisions are the project’s memory, not the chat.',
  surface: `
## 1 — What persists, what does not

| Persists | Disappears |
|---|---|
| Files in the repository | The chat history (unless the tool saves it) |
| Project rules file | What the model "learned" from your corrections |
| Progress log and decision notes | A long context once the window is full |
| Saved skills and commands | Anything only said, never written |

## 2 — Three kinds of memory

| Kind | Holds | Lives in |
|---|---|---|
| **Rules** | How to work here | The project file (CLAUDE.md, AGENTS.md) |
| **State** | What is done, what is next | A progress log, one line per session |
| **Facts** | Things about you or the domain | Memory files the tool reads |

## 3 — The handoff habit

At the end of a session write: what shipped, what is half-done, what to do first next time. At the start of the next, the agent reads it and continues, instead of guessing.

## 4 — When the window fills

Long jobs fill the context. Good practice: save the state to a file, start a fresh session, and load only that file. In the city this is the **handoff**: an agent whose context is nearly full writes its notes and restarts clean. Skip it and quality drops.
`,
  deeper: `
## Keep memory small and true

Memory that grows without pruning becomes noise, and wrong memory is worse than none. Review it like code: delete what is stale, correct what changed, never store secrets.

| Do | Don't |
|---|---|
| Record decisions and why | Dump whole conversations |
| Date things that change | Keep "the plan" with no date |
| Link to files instead of copying | Duplicate the same fact in three places |

## Compaction versus restart

- **Compaction** summarises the old part of the chat to free space. Quick, but detail is lost.
- **Restart with notes** begins clean and loads only what you saved. Slower to set up, more reliable.

For work that matters, prefer a restart with written notes.

## In a bank

Memory files are documents. They can hold policy, names and client details if you let them, so they sit under the same data rules as everything else.
`,
};
