import type { Lesson } from '../types';

export const studioLesson: Lesson = {
  district: 'studio',
  minutes: 6,
  verified: false,
  idea: 'Every district comes down to one loop you can run on any tool: Pick the task, Plan it, Feed the context, Fence the risk, Check the result, Keep what you learned.',
  surface: `
<svg viewBox="0 0 440 150" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The six-step loop: Pick, Plan, Feed, Fence, Check, Keep" style="width:100%;max-width:440px;height:auto;display:block;margin:1rem auto">
<g font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="12" fill="#1f2937">
<text x="220" y="20" text-anchor="middle" font-size="16" font-weight="700">The six-step loop</text>
<rect x="8" y="40" width="64" height="44" rx="8" fill="#e9d5ff"/><text x="40" y="66" text-anchor="middle">Pick</text>
<rect x="80" y="40" width="64" height="44" rx="8" fill="#bfdbfe"/><text x="112" y="66" text-anchor="middle">Plan</text>
<rect x="152" y="40" width="64" height="44" rx="8" fill="#bfdbfe"/><text x="184" y="66" text-anchor="middle">Feed</text>
<rect x="224" y="40" width="64" height="44" rx="8" fill="#fde68a"/><text x="256" y="66" text-anchor="middle">Fence</text>
<rect x="296" y="40" width="64" height="44" rx="8" fill="#fecdd3"/><text x="328" y="66" text-anchor="middle">Check</text>
<rect x="368" y="40" width="64" height="44" rx="8" fill="#bbf7d0"/><text x="400" y="66" text-anchor="middle">Keep</text>
<path d="M400 84 L400 112 L40 112 L40 84" stroke="#4b5563" stroke-width="2" fill="none"/>
<text x="220" y="132" text-anchor="middle" fill="#4b5563">What you Keep makes the next Pick better.</text>
</g>
</svg>

## 1 — The loop, and where it lives in the city

| Step | The move | District |
|---|---|---|
| **Pick** | Choose a task and how much AI does (suggest, draft, act) | Power Station |
| **Plan** | Spec it; have the AI plan before it builds | Drafting Room |
| **Feed** | Give only the context it needs | Library, Ports |
| **Fence** | Set permissions, protect data and secrets | Gatehouse |
| **Check** | Tests, evals, your own read of the evidence | QC Lab |
| **Keep** | Save rules, skills, progress and decisions | Skills Guild, Memory Archive |

## 2 — Ship it

Git, review, CI, deploy and rollback (Shipping Dock), then watch quality, cost and speed (Control Tower). The loop does not end at deploy; it ends when you have written down what you learned.

## 3 — How this site was built

This site and the Punarnava build were made this way, with Claude Code: a project file with the rules, a plan in sessions, one session per chat, checks at the end of each, a progress log, and a human pushing the button. The person did not write code; they ran the loop.

## 4 — Your first week

1. Pick one small, real task you already understand.
2. Write the spec in six lines.
3. Feed it only the files it needs.
4. Fence it: read-only first.
5. Check against something you know is true.
6. Keep one note about what worked.
`,
  deeper: `
## What does not change

Tools, model names and buttons change every few months. The loop does not, because it is about how work stays correct when part of the work is done by something that can be wrong.

## When to stop and take over

| Signal | Action |
|---|---|
| You cannot explain the plan | Do not approve it |
| Three rejects on the same task | The spec is wrong, not the agent |
| The output looks right but you cannot check it | Do not use it |
| It touches money, customers or a regulator | A person signs off |

## Grow in this order

1. Use AI to explain things you already know, so you can judge it.
2. Use it to draft things you will fully review.
3. Use it to act, with fences and checks.
4. Only then let it run for longer stretches.

## Keep the receipts

Save the spec, the plan, the checks and the result together. Months later, "why did we do it this way?" will have an answer.
`,
};
