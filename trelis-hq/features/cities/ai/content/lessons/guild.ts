import type { Lesson } from '../types';

export const guildLesson: Lesson = {
  district: 'guild',
  minutes: 6,
  verified: false,
  idea: 'Write a workflow down once as a skill — a recipe card the agent loads only when needed — and you stop re-explaining it; split big jobs across subagents with their own fresh context, and you can work in parallel without drowning one window.',
  surface: `
## 1 — Four reusable pieces

| Piece | What it is | Loaded when |
|---|---|---|
| **Skill** (a SKILL.md file) | A recipe card: when to use it, steps, examples | Only when the task matches its description |
| **Slash command** | A saved prompt you run by name, like /review | When you type it |
| **Subagent** | A helper with its own context and its own instructions | When the main agent delegates |
| **Project rules** | Always-on facts and rules | Every session |

## 2 — What a skill contains

| Part | Example |
|---|---|
| Name and description | "Circular summary: use when the user shares an RBI circular" |
| Steps | Read it; list obligations; flag dates; output as a table |
| Format | The exact table columns you want |
| A worked example | One good output to copy the shape from |

The description is what makes it fire, so write it as a trigger: **when to use this**.

## 3 — Subagents and parallel work

Each subagent starts with a clean context, does one job and returns a short summary. That keeps the main window light.

| Good split | Bad split |
|---|---|
| Three agents each review one module | Three agents all editing the same file |
| One searches, one summarises | Steps that depend on each other's result |

**Parallel only when the pieces do not touch.**
`,
  deeper: `
## Why skills beat long prompts

A 40-line prompt pasted every time is easy to forget, drift and share badly. A skill is versioned, shareable and loaded on demand, so it costs nothing until used.

## Test a skill like code

1. Run it on a real example.
2. Compare to what a careful person would produce.
3. Fix the steps, not the output.
4. Keep the examples that failed as tests.

## Cost of parallelism

Each subagent has its own context and its own bill. Ten agents is ten times the tokens, and the summaries they return still need a person or a lead agent to reconcile. Use them for work that is wide, not for work that is hard.

> As of Oct 2026 the SKILL.md format and subagents exist in several coding assistants, with small differences in file names and folders. Check your tool's documentation for the exact layout.
`,
};
