# Runway 250

A local-first life-planning game where small daily actions move an avatar along a 250-day journey.

## What's inside

- A daily loop: pick your energy, do short quests, write a reflection.
- A journey timeline with an avatar that sharpens over time.
- Installable as an offline web app (service worker and manifest).
- Optional Gemini endpoints for quests and riddles, with local fallbacks.

## Status

Prototype. Runs locally with sample data; the pitch pages use simulated numbers.

## Built with

Next.js, React, TypeScript, Tailwind CSS, Zustand, Serwist, Recharts, Google GenAI SDK.

## Run it

```
npm install
npm run dev
```

Then open http://localhost:3000.

Set a Gemini API key in `.env.local` to use generated quests.
