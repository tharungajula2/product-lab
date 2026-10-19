import type { ReactNode } from 'react';
import { renderMarkdown } from '@/lib/notes/render';
import type { CitySource } from './types';

// Renders a city's notes on the server with the notes engine (tables, mermaid, SVG, KaTeX,
// callouts), exactly as /notes does. Only finished React nodes reach the browser.

export interface CityNotes {
  welcome: ReactNode;
  /** By building key. */
  buildings: Record<string, ReactNode>;
  /** By district id; only districts with text before their first building. */
  intros: Record<string, ReactNode>;
}

// One render per city per build worker: every deep-link page of a city shares it.
const cache = new Map<string, Promise<CityNotes>>();

async function render(src: CitySource): Promise<CityNotes> {
  const buildings: Record<string, ReactNode> = {};
  for (const [key, md] of Object.entries(src.markdown)) buildings[key] = await renderMarkdown(md);
  const intros: Record<string, ReactNode> = {};
  for (const [id, md] of Object.entries(src.intros)) intros[id] = await renderMarkdown(md);
  const welcome = src.welcome ? await renderMarkdown(src.welcome) : null;
  return { welcome, buildings, intros };
}

export function renderCityNotes(src: CitySource): Promise<CityNotes> {
  let p = cache.get(src.id);
  if (!p) {
    p = render(src);
    cache.set(src.id, p);
  }
  return p;
}
