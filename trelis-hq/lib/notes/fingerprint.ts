import { createNotesProcessor } from './pipeline';

// A note's fingerprint: structural counts taken from the real notes pipeline.
// If a renderer change moves any count, the renderer is wrong (CLAUDE.md section 3).
export interface NoteFingerprint {
  h2: number;
  h3: number;
  h4: number;
  tables: number;
  svgs: number;
  displayMath: number;
  inlineMath: number;
  mermaid: number;
  codeBlocks: number;
  words: number;
}

interface HastNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

function classes(node: HastNode): string[] {
  const c = node.properties?.className;
  if (Array.isArray(c)) return c.map(String);
  if (typeof c === 'string') return c.split(/\s+/);
  return [];
}

function language(node: HastNode): unknown {
  return node.properties?.['data-language'] ?? node.properties?.dataLanguage;
}

function isMermaidPre(node: HastNode): boolean {
  if (language(node) === 'mermaid') return true;
  return (node.children || []).some(
    (child) =>
      child.tagName === 'code' &&
      (language(child) === 'mermaid' || classes(child).includes('language-mermaid')),
  );
}

export async function fingerprintNote(content: string): Promise<NoteFingerprint> {
  const processor = createNotesProcessor();
  const tree = (await processor.run(processor.parse(content))) as unknown as HastNode;

  const fp: NoteFingerprint = {
    h2: 0, h3: 0, h4: 0, tables: 0, svgs: 0,
    displayMath: 0, inlineMath: 0, mermaid: 0, codeBlocks: 0, words: 0,
  };
  const text: string[] = [];

  // Text inside svgs, maths, code and style/script is not counted as words.
  function walk(node: HastNode, inSvg: boolean, inMath: boolean, inCode: boolean) {
    if (node.type === 'text') {
      if (!inSvg && !inMath && !inCode) text.push(node.value || '');
      return;
    }
    let svg = inSvg;
    let math = inMath;
    let code = inCode;
    if (node.type === 'element') {
      const tag = node.tagName;
      const cls = classes(node);
      if (tag === 'h2') fp.h2++;
      else if (tag === 'h3') fp.h3++;
      else if (tag === 'h4') fp.h4++;
      else if (tag === 'table') fp.tables++;
      else if (tag === 'svg' && !inSvg && !inMath) fp.svgs++;
      else if (tag === 'pre') {
        if (isMermaidPre(node)) fp.mermaid++;
        else fp.codeBlocks++;
      } else if (tag === 'style' || tag === 'script') return;

      if (cls.includes('katex-display')) fp.displayMath++;
      else if (cls.includes('katex') && !inMath) fp.inlineMath++;

      if (tag === 'svg') svg = true;
      if (cls.includes('katex') || cls.includes('katex-display')) math = true;
      if (tag === 'pre') code = true;
    }
    for (const child of node.children || []) walk(child, svg, math, code);
  }

  walk(tree, false, false, false);
  fp.words = text.join(' ').split(/\s+/).filter(Boolean).length;
  return fp;
}
