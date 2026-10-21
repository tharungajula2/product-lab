import type { ReactNode } from 'react';
import { renderMarkdown } from '@/lib/notes/render';
import type { CitySource } from './types';

// Renders city notes on the server with the notes engine (tables, mermaid, SVG, KaTeX, callouts),
// exactly as /notes does. One floor per page: each floor page renders only its own note, and the
// HUD shows that same page, so no page ever carries every note.

/** One floor (or cheatsheet) by key. */
export function renderFloor(src: CitySource, key: string): Promise<ReactNode> {
  return renderMarkdown(src.markdown[key] ?? '');
}

/** The welcome note at the Harbour Plaza. */
export async function renderWelcome(src: CitySource): Promise<ReactNode> {
  return src.welcome ? renderMarkdown(src.welcome) : null;
}
