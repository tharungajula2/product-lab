import type { Lesson } from '../types';

export const qclabLesson: Lesson = {
  district: 'qclab',
  minutes: 7,
  verified: false,
  idea: 'A model sounds equally sure when it is right and when it is wrong, so nothing ships on its word: tests, type checks, evals and a human read of the evidence decide what passes.',
  surface: `
<svg viewBox="0 0 440 130" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Work goes through checks; a pass ships, a reject goes back for rework" style="width:100%;max-width:440px;height:auto;display:block;margin:1rem auto">
<g font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="12" fill="#1f2937">
<rect x="10" y="30" width="90" height="46" rx="8" fill="#bfdbfe"/><text x="55" y="58" text-anchor="middle">Work done</text>
<rect x="150" y="30" width="130" height="46" rx="8" fill="#fde68a"/><text x="215" y="50" text-anchor="middle">Checks</text><text x="215" y="66" text-anchor="middle" font-size="10">tests · types · evals · eyes</text>
<rect x="330" y="14" width="100" height="36" rx="8" fill="#bbf7d0"/><text x="380" y="37" text-anchor="middle">Pass: ship</text>
<rect x="330" y="62" width="100" height="36" rx="8" fill="#fecdd3"/><text x="380" y="85" text-anchor="middle">Reject</text>
<path d="M100 53 L150 53 M280 53 L330 32 M280 53 L330 80" stroke="#4b5563" stroke-width="2" fill="none"/>
<path d="M380 98 L380 116 L55 116 L55 76" stroke="#4b5563" stroke-width="2" fill="none"/>
<text x="215" y="112" text-anchor="middle" font-size="11" fill="#4b5563">rework</text>
</g>
</svg>

## 1 — Ways AI goes wrong

| Failure | What it looks like | Catch it with |
|---|---|---|
| **Hallucination** | Invented facts, functions, citations | Check against the source |
| **Wrong but plausible** | Right shape, wrong number | A test with a known answer |
| **Lost the thread** | Ignores an earlier rule | A checklist against the spec |
| **Silent change** | Edits something you did not ask about | Read the diff |
| **Overconfident summary** | "All tests pass" when none ran | Run them yourself |

## 2 — The checks, cheapest first

| Check | Catches | Cost |
|---|---|---|
| Type check / linter | Obvious structural errors | Seconds |
| Unit tests | Logic that broke | Seconds |
| Evals (a fixed set of cases scored each time) | Quality drift in AI outputs | Minutes |
| Human read of the evidence | Meaning, risk, judgement | Your time |

## 3 — The rule

**Ask for the evidence, not the claim.** "Show me the test output" beats "are you sure?". A model asked if it is sure usually says yes.
`,
  deeper: `
## What a reject costs

Every reject is a second pass of work and tokens. That is why the Drafting Room and the QC Lab are linked: a better spec lowers the reject rate. In the city, watch the pass rate fall when a vague spec arrives.

## Flaky tests

A flaky test passes and fails with no change in the code. It rejects good work and trains people to ignore red results. Fix or quarantine it fast; do not let the agent "fix" it by loosening the assertion.

## Evals for AI features

If your product uses a model, a test is a fixed list of inputs with the expected behaviour, scored each time you change a prompt or model. Include cases where the right answer is "I don't know". A good result is both right on the answerable ones and silent on the rest.

## What to read yourself

Anything touching money, customers or regulators. The numbers, the sources and the edge cases. Let the machine check the typing; keep the judgement.
`,
};
