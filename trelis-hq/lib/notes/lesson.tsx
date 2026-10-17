import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeKatex from 'rehype-katex';
import rehypeReact from 'rehype-react';
import * as jsxRuntime from 'react/jsx-runtime';
import React from 'react';
import { ScrollTable } from '@/components/notes/ScrollTable';
import { remarkNoSetextHeadings } from './pipeline';

// City lessons, rendered on the server with the notes renderer pieces: GFM tables in the notes
// scroll table, KaTeX display maths, raw inline SVG kept exactly as written (each lesson SVG
// already carries its own max-width; in dark mode `.prose` puts it on a paper card).
// Single dollars stay text ("$10 million"), as in the original lesson reader.

const ResponsiveTable = (props: React.ComponentPropsWithoutRef<'table'>) => (
  <ScrollTable>
    <table {...props} />
  </ScrollTable>
);

export async function renderLesson(markdown: string): Promise<React.ReactNode> {
  if (!markdown.trim()) return null;
  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath, { singleDollarTextMath: false })
    .use(remarkNoSetextHeadings)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeKatex)
    .use(rehypeReact, { Fragment: React.Fragment, jsx: jsxRuntime.jsx, jsxs: jsxRuntime.jsxs, components: { table: ResponsiveTable } })
    .process(markdown);
  return file.result;
}
