import { createNotesProcessor } from './pipeline';
import rehypeReact from 'rehype-react';
import * as jsxRuntime from 'react/jsx-runtime';
import React from 'react';
import { MermaidDiagram } from '@/components/notes/MermaidDiagram';
import { Callout, CalloutType } from '@/components/notes/Callout';
import { ScrollTable } from '@/components/notes/ScrollTable';
import Slugger from 'github-slugger';

function getCodeString(children: React.ReactNode): string {
  if (typeof children === 'string') return children;
  if (typeof children === 'number') return String(children);
  if (Array.isArray(children)) return children.map(getCodeString).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(children) && children.props && children.props.children) {
    return getCodeString(children.props.children);
  }
  return '';
}

// Custom component for tables
const ResponsiveTable = (props: React.ComponentPropsWithoutRef<'table'>) => (
  <ScrollTable>
    <table {...props} />
  </ScrollTable>
);

// Custom component for pre blocks
const ResponsivePre = (props: React.ComponentPropsWithoutRef<'pre'> & { 'data-language'?: string }) => {
  const children = React.Children.toArray(props.children);
  const codeChild = children.find(
    (child) => React.isValidElement(child)
  );

  const isMermaid =
    props['data-language'] === 'mermaid' ||
    (codeChild && React.isValidElement<Record<string, unknown>>(codeChild) && (
      codeChild.props['data-language'] === 'mermaid' ||
      (typeof codeChild.props.className === 'string' && codeChild.props.className.includes('language-mermaid'))
    ));

  if (isMermaid && codeChild && React.isValidElement<{ children?: React.ReactNode }>(codeChild)) {
    const rawChart = getCodeString(codeChild.props.children).trim();
    return <MermaidDiagram chart={rawChart} />;
  }

  return (
    <div className="my-6 w-full max-w-full overflow-x-auto">
      <pre {...props} />
    </div>
  );
};

// Inline SVG sizing (renderer rule 1) happens in the pipeline (rehypeInlineSvgSize), which
// sets each author SVG's own max-width. SVGs are passed through untouched here, so KaTeX's
// internal SVGs (roots, long arrows) keep KaTeX's own sizing.

// h2/h3 keep their github-slugger id (cities deep-link to them) and gain a copy-link anchor.
// The reader handles the click (copies the URL); without JS it is a plain #link.
function anchoredHeading(Tag: 'h2' | 'h3') {
  return function AnchoredHeading({ id, children, ...rest }: React.ComponentPropsWithoutRef<'h2'>) {
    if (!id) return <Tag {...rest}>{children}</Tag>;
    return (
      <Tag id={id} {...rest}>
        {children}
        <a href={`#${id}`} className="heading-anchor" aria-label="Copy link to this section">
          #
        </a>
      </Tag>
    );
  };
}

/**
 * Renderer rule 4 (docs/NOTES.md): the frontmatter description shows in the header only.
 * If a note's first paragraph repeats it, that paragraph is left out of the body.
 */
export function stripLeadingDescription(content: string, description: string): string {
  const norm = (t: string) => t.replace(/[*_`>#]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const target = norm(description);
  if (!target) return content;
  const body = content.replace(/^\s+/, '');
  const end = body.search(/\n\s*\n/);
  const first = end === -1 ? body : body.slice(0, end);
  if (norm(first) !== target) return content;
  return end === -1 ? '' : body.slice(end);
}

/**
 * Extract ## headings from markdown content for the Table of Contents.
 *
 * IMPORTANT: Lines inside fenced code blocks (``` or ~~~, any language tag)
 * are content, not headings. A `## Heading` inside a code fence must not
 * become a TOC entry. This function tracks fence open/close state and skips
 * any heading-like line found while inside a fence.
 */
export function extractHeadings(content: string) {
  const headings: { id: string; text: string }[] = [];
  const slugger = new Slugger();

  // Process line by line, tracking fenced code block state.
  // A fence is opened/closed by a line that starts (after optional spaces) with
  // ``` or ~~~ (optionally followed by a language tag on the same line).
  const lines = content.split('\n');
  let insideFence = false;
  let fenceChar = '';   // '`' or '~' — the character that opened the current fence
  let fenceLen = 0;     // length of the opening fence marker (≥ 3)

  for (const line of lines) {
    // Detect fence open/close: a line starting with ≥3 identical ` or ~ characters
    const fenceMatch = line.match(/^(\s{0,3})(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[2];
      const ch = marker[0];
      const len = marker.length;

      if (!insideFence) {
        // Opening a new fence
        insideFence = true;
        fenceChar = ch;
        fenceLen = len;
        continue;
      } else if (ch === fenceChar && len >= fenceLen) {
        // Closing the current fence (same character, same or greater length)
        insideFence = false;
        fenceChar = '';
        fenceLen = 0;
        continue;
      }
      // Otherwise it's a fence-like line inside the fence — treat as content
    }

    if (insideFence) continue;

    // Match ## headings outside of fences
    const mdMatch = line.match(/^##\s+(.+)$/);
    if (mdMatch) {
      const text = mdMatch[1].trim();
      const id = slugger.slug(text);
      headings.push({ id, text });
    }
  }

  // Fallback: HTML h2 headings (for HTML notes that have no markdown headings)
  if (headings.length === 0) {
    const htmlRegex = /<h2(?:\s+id=["']([^"']+)["'])?[^>]*>(.*?)<\/h2>/gi;
    let htmlMatch;
    while ((htmlMatch = htmlRegex.exec(content)) !== null) {
      const rawId = htmlMatch[1];
      const text = htmlMatch[2].replace(/<[^>]*>/g, '').trim();
      const id = rawId || slugger.slug(text);
      headings.push({ id, text });
    }
  }

  return headings;
}

export async function renderMarkdown(content: string) {
  const processor = createNotesProcessor()
    .use(rehypeReact, {
      Fragment: React.Fragment,
      jsx: jsxRuntime.jsx,
      jsxs: jsxRuntime.jsxs,
      components: {
        table: ResponsiveTable,
        pre: ResponsivePre,
        h2: anchoredHeading('h2'),
        h3: anchoredHeading('h3'),
        callout: (props: { type?: string; children?: React.ReactNode }) => (
          <Callout type={props.type as CalloutType}>{props.children}</Callout>
        ),
      },
    });

  const file = await processor.process(content);
  return file.result;
}
