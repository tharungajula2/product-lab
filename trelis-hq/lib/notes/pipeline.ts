import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkDirective from 'remark-directive';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeSlug from 'rehype-slug';
import rehypeKatex from 'rehype-katex';
import rehypePrettyCode from 'rehype-pretty-code';
import { visit } from 'unist-util-visit';

// The notes pipeline from markdown to HTML AST (hast), without React.
// `render.tsx` adds rehype-react on top; the fingerprint test runs this directly.
// Any change here must keep `npm test` (notes fingerprint) green.

interface DirectiveNode {
  type?: string;
  name?: string;
  attributes?: Record<string, unknown>;
  children?: DirectiveNode[];
  data?: Record<string, unknown>;
  [key: string]: unknown;
}

function remarkDirectiveTransform() {
  return (tree: unknown) => {
    visit(tree as never, (node: unknown) => {
      const n = node as DirectiveNode;
      if (
        n.type === 'containerDirective' ||
        n.type === 'leafDirective' ||
        n.type === 'textDirective'
      ) {
        const name = n.name;
        if (
          name === 'permanent-rule' ||
          name === 'never-confuse' ||
          name === 'trap' ||
          name === 'mental-model' ||
          name === 'key-insight'
        ) {
          const data = n.data || (n.data = {});
          data.hName = 'callout';
          data.hProperties = {
            type: name,
            ...(n.attributes || {}),
          };
        }

        if (name === 'never-confuse') {
          const children = (n.children || []) as DirectiveNode[];
          let currentHalf: 'left' | 'right' | null = null;
          let leftTitle = 'First Concept';
          let rightTitle = 'Second Concept';
          const leftChildren: DirectiveNode[] = [];
          const rightChildren: DirectiveNode[] = [];
          const unassignedChildren: DirectiveNode[] = [];
          let hasLeft = false;
          let hasRight = false;

          for (const child of children) {
            const isDir =
              child.type === 'leafDirective' ||
              child.type === 'containerDirective' ||
              child.type === 'textDirective';

            if (isDir && child.name === 'left') {
              hasLeft = true;
              currentHalf = 'left';
              if (child.children && child.children.length > 0) {
                leftTitle = String((child.children[0] as DirectiveNode)?.value || leftTitle);
              }
              continue;
            }

            if (isDir && child.name === 'right') {
              hasRight = true;
              currentHalf = 'right';
              if (child.children && child.children.length > 0) {
                rightTitle = String((child.children[0] as DirectiveNode)?.value || rightTitle);
              }
              continue;
            }

            if (currentHalf === 'left') {
              leftChildren.push(child);
            } else if (currentHalf === 'right') {
              rightChildren.push(child);
            } else {
              unassignedChildren.push(child);
            }
          }

          if (!hasLeft && !hasRight) {
            const halfLength = Math.ceil(children.length / 2);
            leftChildren.push(...children.slice(0, halfLength));
            rightChildren.push(...children.slice(halfLength));
          } else if (unassignedChildren.length > 0) {
            leftChildren.unshift(...unassignedChildren);
          }

          const leftHalfNode = {
            type: 'element',
            tagName: 'div',
            properties: {
              className: 'flex-1 min-w-0 flex flex-col gap-2 bg-foreground/[0.02] dark:bg-foreground/[0.04] p-3 rounded-md border border-border/40',
            },
            children: [
              {
                type: 'element',
                tagName: 'h4',
                properties: {
                  className: 'font-semibold font-sans text-xs uppercase tracking-wide text-foreground/85 mb-1 border-b border-border/30 pb-1 shrink-0',
                },
                children: [{ type: 'text', value: leftTitle }],
              },
              ...leftChildren,
            ],
          };

          const rightHalfNode = {
            type: 'element',
            tagName: 'div',
            properties: {
              className: 'flex-1 min-w-0 flex flex-col gap-2 bg-foreground/[0.02] dark:bg-foreground/[0.04] p-3 rounded-md border border-border/40',
            },
            children: [
              {
                type: 'element',
                tagName: 'h4',
                properties: {
                  className: 'font-semibold font-sans text-xs uppercase tracking-wide text-foreground/85 mb-1 border-b border-border/30 pb-1 shrink-0',
                },
                children: [{ type: 'text', value: rightTitle }],
              },
              ...rightChildren,
            ],
          };

          n.children = [leftHalfNode as unknown as DirectiveNode, rightHalfNode as unknown as DirectiveNode];
        }
      }
    });
  };
}

interface MdNode {
  type: string;
  depth?: number;
  children?: MdNode[];
  position?: { start: { line: number }; end: { line: number } };
}

// Renderer rule 3 (docs/NOTES.md): a paragraph followed by `---` is a paragraph and a rule,
// never a setext heading. ATX headings sit on one line, so a depth-2 heading that spans
// two or more source lines can only be a setext one.
export function remarkNoSetextHeadings() {
  return (tree: unknown) => {
    visit(tree as never, 'heading', (node: MdNode, index: number | undefined, parent: MdNode | undefined) => {
      const pos = node.position;
      if (node.depth !== 2 || !pos || pos.end.line <= pos.start.line || !parent?.children || index === undefined) return;
      parent.children.splice(
        index,
        1,
        { type: 'paragraph', children: node.children || [] },
        { type: 'thematicBreak' },
      );
      return index + 2;
    });
  };
}

function rehypeInlineSvgSize() {
  return (tree: unknown) => {
    visit(tree as never, 'element', (node: { tagName?: string; properties?: Record<string, unknown> }) => {
      if (node.tagName === 'svg') {
        if (!node.properties) return;
        if (node.properties['data-diagram-inner'] || node.properties['data-mermaid']) {
          return;
        }

        delete node.properties.width;
        delete node.properties.height;

        let vbWidth: number | null = null;
        if (node.properties.viewBox) {
          const parts = String(node.properties.viewBox).trim().split(/[\s,]+/);
          if (parts.length >= 4) {
            const w = parseFloat(parts[2]);
            if (!isNaN(w) && w > 0) vbWidth = w;
          }
        }

        const maxWidthPx = vbWidth ? Math.round(vbWidth * 1.5) : 560;
        node.properties.style = `width: 100%; max-width: ${maxWidthPx}px; height: auto; display: block; margin: 1.5rem auto;`;
      }
    });
  };
}

export function createNotesProcessor() {
  return unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkDirective)
    .use(remarkNoSetextHeadings)
    .use(remarkDirectiveTransform)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeInlineSvgSize)
    .use(rehypeSlug)
    .use(rehypeKatex)
    .use(rehypePrettyCode, {
      // Dual themes: tokens carry --shiki-light / --shiki-dark, globals.css picks one per theme.
      theme: { light: 'github-light', dark: 'github-dark' },
      keepBackground: false,
    });
}
