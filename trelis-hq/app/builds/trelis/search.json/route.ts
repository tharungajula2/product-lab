import { loadCity } from '@/lib/cities/load';
import { searchText } from '@/lib/cities/markdown';
import { floorHref } from '@/lib/cities/nav';
import type { SearchFloor } from '@/components/site/search-index';

// Every Trelis floor for Ctrl+K: title, headings and body text. A static file written at build time
// (no server at runtime); the palette fetches it only when it opens, so pages never carry it.
export const dynamic = 'force-static';

export function GET() {
  const src = loadCity();
  const floors: SearchFloor[] = src.districts.flatMap((d) =>
    [...d.buildings, ...(d.cheatsheet ? [d.cheatsheet] : [])].map((b) => {
      const { headings, text } = searchText(src.markdown[b.key] ?? '');
      return {
        href: floorHref(b.key),
        title: b.kind === 'cheatsheet' ? `${b.title} (cheatsheet)` : b.title,
        building: d.name,
        quarter: d.quarterName ?? '',
        headings,
        text: text.toLowerCase(),
      };
    }),
  );
  return Response.json(floors);
}
