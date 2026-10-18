import type { Lesson } from '../types';

export const powerLesson: Lesson = {
  district: 'power',
  minutes: 6,
  verified: false,
  idea: 'A language model is a very large pattern-completer: it reads tokens, predicts the next ones, and everything it can use has to fit in its context window — so size, speed and cost are always a trade.',
  surface: `
<svg viewBox="0 0 440 150" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Text is cut into tokens, fed into a fixed-size context window, and the model predicts the next token" style="width:100%;max-width:440px;height:auto;display:block;margin:1rem auto">
<g font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="12" fill="#1f2937">
<text x="220" y="20" text-anchor="middle" font-size="16" font-weight="700">Words in, one token at a time out</text>
<rect x="8" y="40" width="108" height="50" rx="8" fill="#e9d5ff"/><text x="62" y="62" text-anchor="middle">Your text</text><text x="62" y="78" text-anchor="middle" font-size="10">"Approve the loan"</text>
<rect x="132" y="40" width="176" height="50" rx="8" fill="#bfdbfe"/><text x="220" y="62" text-anchor="middle">Context window</text><text x="220" y="78" text-anchor="middle" font-size="10">tokens: Appro | ve | the | loan</text>
<rect x="324" y="40" width="108" height="50" rx="8" fill="#fde68a"/><text x="378" y="62" text-anchor="middle">Next token</text><text x="378" y="78" text-anchor="middle" font-size="10">most likely: "?"</text>
<text x="220" y="116" text-anchor="middle" fill="#4b5563">Repeat: add the new token, predict again, until it stops.</text>
<text x="220" y="136" text-anchor="middle" fill="#4b5563">Past the edge of the window, older tokens fall out.</text>
</g>
</svg>

## 1 — The few words you need

| Word | In one line |
|---|---|
| **Model** | The trained system that predicts the next piece of text, code or image |
| **Token** | A chunk of text the model reads: about 4 English characters, or three-quarters of a word |
| **Context window** | Everything the model can see at once: your prompt, files, tool results and its own replies |
| **Prompt** | What you send. The model remembers nothing between calls except what is sent again |
| **Inference** | Running the trained model to get an answer. This is what you pay for |

## 2 — Big, small, fast, slow

| | Frontier model | Small model |
|---|---|---|
| Good at | Hard reasoning, long plans, messy code | Fast, simple, high-volume work |
| Speed | Slower | Much faster |
| Cost per token | Highest | A fraction of it |
| Use it for | Planning, review, ambiguous problems | Classifying, extracting, reformatting |

The rule of thumb: **start small, move up only when it fails.** Most of a day's work is not hard.

## 3 — Cost, in rupees

You pay per token, input and output counted separately (output costs more). A 10-page circular is roughly 7,000 tokens. Read it once and you pay for 7,000 input tokens; send it again with every follow-up and you pay again, unless the tool caches it. Long chats get expensive because they re-send everything each turn.

> As of Oct 2026, the largest windows run from hundreds of thousands to over a million tokens, and prices keep falling. Check the vendor's price page for today's numbers; they change every few months.
`,
  deeper: `
## Why a bigger window is not a free lunch

- **More tokens, more cost and more delay** on every call.
- **Attention gets thin.** Models find facts at the start and end of a long context more reliably than facts buried in the middle. Putting the important thing last, or repeating it, helps.
- **Noise hurts.** Ten irrelevant pages can make the answer worse than one relevant page.

So the skill is not "paste everything". It is choosing the smallest context that carries the facts the model needs.

## Models are not databases

The model has no live view of your bank, your files or today's news unless a tool gives it one. What it "knows" is a compressed memory of its training data, with a cut-off date. It can sound sure and be wrong. That is why later districts exist: context (the Library), tools (the Ports) and checking (the QC Lab).

## Picking a model

1. Name the task. Is it reasoning, writing, extracting or checking?
2. Try the smallest model that could do it.
3. Move up one size only when the output is wrong, not merely different.
4. Keep the choice written down so the next person gets the same result.

Vendor-neutral by design: model names change faster than these principles. Which names are current is a question for the vendor's site, not this lesson.
`,
};
