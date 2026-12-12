# LOC-IQ

A prototype that weighs several location signals to check whether a loan applicant's declared address holds up.

## What's inside

- An investigation view that ranks location hypotheses and explains the verdict.
- A graph showing how each identifier, data source and signal leads to the decision.
- A reference catalogue of possible data sources, fields and derived signals.
- Engine assertions in `scripts/test_engine.ts`. All case data is synthetic.

## Status

Prototype. Synthetic data only; not a live underwriting or fraud tool.

## Built with

Next.js, React, TypeScript, Tailwind CSS, Radix UI, React Flow.

## Run it

```
npm install
npm run dev
npm test
```
