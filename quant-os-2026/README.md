# Quant OS

A reading room for quantitative finance and risk notes, shown as a 2D knowledge graph and linked articles.

## What's inside

- Markdown notes in `brain/` become graph nodes; wikilinks become edges.
- Grid and portfolio views grouped by note metadata.
- Article pages with maths, tables, code and incoming links.
- An optional Gemini chat that uses the notes as context (needs your own API key).

## Status

Prototype. Educational notes and a reading interface; no market data or trading code.

## Built with

Next.js, React, TypeScript, Tailwind CSS, MDX, KaTeX, react-force-graph-2d, Vercel AI SDK.

## Run it

```
npm install
npm run dev
```

Then open http://localhost:3000.

For the chat, set a Google Gemini API key in `.env.local`.
