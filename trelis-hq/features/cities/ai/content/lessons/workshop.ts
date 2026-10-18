import type { Lesson } from '../types';

export const workshopLesson: Lesson = {
  district: 'workshop',
  minutes: 7,
  verified: false,
  idea: 'An agent is a model in a loop: it thinks, uses a tool, looks at the result, and repeats until the job is done — and the harness around it (Claude Code and its peers) decides what it may touch and when it must ask.',
  surface: `
<svg viewBox="0 0 440 180" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The agent loop: think, act with a tool, observe the result, repeat until done" style="width:100%;max-width:440px;height:auto;display:block;margin:1rem auto">
<g font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="12" fill="#1f2937">
<text x="220" y="20" text-anchor="middle" font-size="16" font-weight="700">The agent loop</text>
<rect x="20" y="50" width="100" height="50" rx="8" fill="#e9d5ff"/><text x="70" y="72" text-anchor="middle">Think</text><text x="70" y="88" text-anchor="middle" font-size="10">what next?</text>
<rect x="170" y="50" width="100" height="50" rx="8" fill="#bfdbfe"/><text x="220" y="72" text-anchor="middle">Act</text><text x="220" y="88" text-anchor="middle" font-size="10">call a tool</text>
<rect x="320" y="50" width="100" height="50" rx="8" fill="#fde68a"/><text x="370" y="72" text-anchor="middle">Observe</text><text x="370" y="88" text-anchor="middle" font-size="10">read the result</text>
<path d="M120 75 L170 75 M270 75 L320 75" stroke="#4b5563" stroke-width="2" fill="none"/>
<path d="M370 100 L370 130 L70 130 L70 100" stroke="#4b5563" stroke-width="2" fill="none"/>
<text x="220" y="124" text-anchor="middle" font-size="11" fill="#4b5563">repeat</text>
<text x="220" y="158" text-anchor="middle" fill="#4b5563">Stops when the goal is met, a check fails, or it needs you.</text>
</g>
</svg>

## 1 — Chatbot versus agent

| | Chatbot | Agent |
|---|---|---|
| Output | An answer | Changes in the world (files edited, tests run) |
| Steps | One reply per message | Many steps toward a goal |
| Tools | None, or few | Files, shell, search, other apps |
| Who checks | You, at the end | You, plus its own checks along the way |

## 2 — The harness

The **harness** is the program around the model that gives it hands: it reads files, runs commands, shows you diffs and asks permission. Claude Code is one; others work the same way. The model is the engine; the harness is the vehicle.

| Harness job | Why it matters |
|---|---|
| Offer tools | The model can only act through what is offered |
| Gate permissions | Risky actions wait for your yes |
| Manage context | Decides what the model sees each turn |
| Log everything | You can review what happened |

## 3 — What makes a loop go wrong

- A vague goal: it loops without knowing when it is done.
- Too much freedom: it changes things you did not mean to.
- No check: it believes its own work.
- Context full: it forgets the start of the job.
`,
  deeper: `
## Autonomy is a dial

| Level | You | Good for |
|---|---|---|
| Suggest | Read and copy | Learning, anything sensitive |
| Ask each step | Approve every action | New tools, new repos |
| Auto with rules | Approve classes of action | Routine, well-tested work |
| Unattended | Review the result | Only where a wrong move is cheap and reversible |

## In the city

Crates go in, agents work them, QC passes or rejects. Notice that more agents is not always faster: if the spec is vague, more agents just produce more rejects in parallel.

## Reading a loop's log

When an agent goes wrong, read what it did, not what it said. Its summary can be wrong; the commands it ran and the files it changed are the record.
`,
};
