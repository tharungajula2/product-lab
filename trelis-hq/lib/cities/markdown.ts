// Markdown helpers for the city loader (server only): word counts, one-liners, `## ` sections,
// and plain text for search. Headings inside fenced code blocks are content, never headings.

export function countWords(md: string): number {
  return md
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

/** First paragraph as plain text, without a leading bold label such as "**In one line:**". */
export function ledeOf(md: string): string {
  const para = md
    .replace(/<!--[\s\S]*?-->/g, '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .find((p) => p && !/^(#|\||<|```|~~~|[-*+] |\d+\. |>)/.test(p));
  if (!para) return '';
  const text = para
    .replace(/^\*\*[^*]{1,40}:\*\*\s*/, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]/g, '')
    .replace(/\$([^$]+)\$/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > 220 ? `${text.slice(0, 217).replace(/\s+\S*$/, '')}…` : text;
}

interface Section {
  title: string;
  body: string;
}

/** Splits markdown at `## ` headings: the text before the first heading and one section per heading. */
export function splitSections(md: string): { intro: string; sections: Section[] } {
  const lines = md.split(/\r?\n/);
  const sections: Section[] = [];
  const intro: string[] = [];
  let current: { title: string; lines: string[] } | null = null;
  let fence: { ch: string; len: number } | null = null;

  for (const line of lines) {
    const f = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (f) {
      const ch = f[1][0];
      const len = f[1].length;
      if (!fence) fence = { ch, len };
      else if (ch === fence.ch && len >= fence.len) fence = null;
    } else if (!fence) {
      const h = line.match(/^##\s+(.+?)\s*#*\s*$/);
      if (h) {
        if (current) sections.push({ title: current.title, body: current.lines.join('\n').trim() });
        current = { title: h[1].trim(), lines: [] };
        continue;
      }
    }
    (current ? current.lines : intro).push(line);
  }
  if (current) sections.push({ title: current.title, body: current.lines.join('\n').trim() });
  return { intro: intro.join('\n').trim(), sections };
}

/** Headings (`##` to `####`) and plain body text, for the search index. */
export function searchText(md: string): { headings: string[]; text: string } {
  const headings: string[] = [];
  const body: string[] = [];
  let fence: string | null = null;
  for (const line of md.split(/\r?\n/)) {
    const f = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (f) {
      if (!fence) fence = f[1][0];
      else if (f[1][0] === fence) fence = null;
      continue;
    }
    if (fence) continue; // code, diagrams and charts are not prose
    const h = line.match(/^#{2,4}\s+(.+?)\s*#*\s*$/);
    if (h) headings.push(h[1].replace(/[*_`]/g, '').trim());
    else body.push(line);
  }
  const text = body
    .join(' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|svg)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\$\$?[^$]*\$\$?/g, ' ')
    .replace(/[*_`>|#]|:{3}\w*|-{3,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return { headings, text };
}
