import { describe, expect, it } from 'vitest';
import { lessons as aiLessons } from '../../ai/content/lessons';
import { lessons as mlLessons } from '../../ml/content/lessons';
import { renderLesson } from '@/lib/notes/lesson';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement, Fragment } from 'react';

// Formulas in the AI and ML City lessons must be KaTeX ($$…$$), never plain text.
// Strip maths and inline SVG, then look for anything that reads like a written-out equation.

const FORMULA_SMELLS: [string, RegExp][] = [
  ['= ln(', /=\s*ln\s*\(/],
  ['ln( outside maths', /\bln\s*\(/],
  ['e^(', /e\^\(/],
  ['^ power', /\^\s*[({\d−-]/],
  [' ÷ (', /\s÷\s*\(/],
  ['÷ in text', /÷/],
  ['× in text', /×/],
  ['Σ in text', /Σ/],
  ['subscript digits', /[₀-₉]/],
  ['superscript digits', /[²³]/],
];

function prose(md: string): string {
  return md
    .replace(/<svg[\s\S]*?<\/svg>/g, '')
    .replace(/\$\$[\s\S]*?\$\$/g, '')
    .replace(/`[^`]*`/g, '');
}

const all = [
  ...Object.entries(aiLessons).map(([id, l]) => [`ai/${id}`, l] as const),
  ...Object.entries(mlLessons).map(([id, l]) => [`ml/${id}`, l] as const),
];

describe('AI and ML lessons write maths in KaTeX', () => {
  for (const [id, lesson] of all) {
    it(`${id} has no plain-text formulas`, () => {
      for (const [layer, md] of [['surface', lesson.surface], ['deeper', lesson.deeper], ['idea', lesson.idea]] as const) {
        const text = prose(md);
        for (const [name, re] of FORMULA_SMELLS) {
          const line = text.split('\n').find((l) => re.test(l));
          expect(line, `${id} ${layer}: ${name}`).toBeUndefined();
        }
      }
    });
  }

  it('every lesson with maths renders it through KaTeX without errors', async () => {
    for (const [id, lesson] of all) {
      const md = `${lesson.surface}\n${lesson.deeper}`;
      if (!md.includes('$$')) continue;
      const html = renderToStaticMarkup(createElement(Fragment, null, await renderLesson(md)));
      expect(html, id).toContain('class="katex');
      expect(html, id).not.toContain('katex-error');
      expect(html, id).not.toContain('$$');
    }
  });
});
