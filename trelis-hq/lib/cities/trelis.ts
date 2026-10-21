import Slugger from 'github-slugger';
import { getDocumentData } from '@/lib/notes/markdown';
import { TRELIS_CITY, type BuildingConfig, type CityConfig, type FloorConfig } from '@/content/site/city.config';
import { BUILD_SETTINGS } from '@/content/site/builds';
import type { CityBuilding, CityDistrict, CitySource } from './types';

// Trelis, the one permanent city (server only). Built from content/site/city.config.ts: every
// active building becomes what the engine calls a district, and every floor a building whose note
// is drawn from where it already lives (a section of a note in content/notes, or a district file
// of a content city). Nothing is copied: the notes stay where they are and render from there.
// Any problem fails the build with a list of what to fix, like the city loader.

const WPM = 225;
const HEX = /^#(?:[0-9a-fA-F]{3}){1,2}$/;
const STYLES: Record<BuildingConfig['quarter'], BuildingConfig['style'][]> = {
  harbour: ['harbour-hall', 'harbour'],
  garden: ['garden-tower', 'garden'],
  'old-town': ['villa', 'old-town'],
};

export const TRELIS_ID = TRELIS_CITY.id;

export interface TrelisDeps {
  /** Loads a content city (content/cities/<id>) with its district files split into buildings. */
  loadContentCity: (id: string) => CitySource;
  splitSections: (md: string) => { intro: string; sections: { title: string; body: string }[] };
  countWords: (md: string) => number;
  ledeOf: (md: string) => string;
}

export class TrelisConfigError extends Error {
  constructor(problems: string[]) {
    super(`content/site/city.config.ts has ${problems.length} problem(s):\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    this.name = 'TrelisConfigError';
  }
}

/** Every ATX heading one level down (## → ###, up to ######), outside fenced code. */
function demote(md: string): string {
  let fence: string | null = null;
  return md
    .split(/\r?\n/)
    .map((line) => {
      const f = line.match(/^\s{0,3}(`{3,}|~{3,})/);
      if (f) {
        if (!fence) fence = f[1][0];
        else if (f[1][0] === fence) fence = null;
        return line;
      }
      if (fence) return line;
      return /^#{2,5}\s/.test(line) ? `#${line}` : line;
    })
    .join('\n');
}

interface ResolvedFloor {
  title: string;
  markdown: string;
  lede: string;
  accent?: string;
  source?: { href: string; label: string };
}

function resolveFloor(f: FloorConfig, where: string, deps: TrelisDeps, problems: string[]): ResolvedFloor | null {
  const from = f.from;
  if ('note' in from) {
    const doc = getDocumentData(from.note);
    if (!doc) {
      problems.push(`${where}: note "${from.note}" does not exist in content/notes (or is not live)`);
      return null;
    }
    const href = `/notes/${doc.slug}`;
    if (!from.section) {
      return { title: f.title ?? doc.title, markdown: doc.content, lede: doc.description, source: { href, label: doc.title } };
    }
    const { sections } = deps.splitSections(doc.content);
    const hit = sections.find((s) => s.title === from.section);
    if (!hit) {
      problems.push(`${where}: note "${from.note}" has no "## ${from.section}" section (headings: ${sections.map((s) => `"${s.title}"`).join(', ')})`);
      return null;
    }
    const anchor = new Slugger().slug(hit.title);
    // The first few prose paragraphs, so the panel can pass over a meta line ("All counts in this section…").
    const lede = hit.body
      .split(/\n\s*\n/)
      .map((p) => deps.ledeOf(p))
      .filter(Boolean)
      .slice(0, 3)
      .join('\n');
    return { title: f.title ?? hit.title, markdown: hit.body, lede, source: { href: `${href}#${anchor}`, label: doc.title } };
  }
  let city: CitySource;
  try {
    city = deps.loadContentCity(from.city);
  } catch (e) {
    problems.push(`${where}: content city "${from.city}" could not be loaded (${e instanceof Error ? e.message.split('\n')[0] : 'unknown error'})`);
    return null;
  }
  const d = city.districts.find((x) => x.id === from.district);
  if (!d) {
    problems.push(`${where}: content/cities/${from.city} has no district "${from.district}"`);
    return null;
  }
  // The district's buildings become the floor's sections, one heading level down, so the floor's
  // own title stays on top (in the HUD and in Reading mode).
  const intro = city.intros[d.id];
  const md = [intro, ...d.buildings.map((b) => `### ${b.title}\n\n${demote(city.markdown[b.key])}`)].filter(Boolean).join('\n\n');
  return { title: f.title ?? d.name, markdown: md, lede: d.summary, accent: d.colour };
}

/** Assembles the city from the config. Throws TrelisConfigError (failing the build) on any problem. */
export function buildTrelis(deps: TrelisDeps, config: CityConfig = TRELIS_CITY): CitySource {
  const problems: string[] = [];
  const seen = new Set<string>();
  const markdown: Record<string, string> = {};
  const districts: CityDistrict[] = [];
  let tourIndex = 0;
  let words = 0;

  config.buildings.forEach((b, i) => {
    const where = `buildings[${i}] "${b.id}"`;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(b.id)) problems.push(`${where}: id must be lower-case words joined by hyphens`);
    if (seen.has(b.id)) problems.push(`${where}: id "${b.id}" is used twice`);
    seen.add(b.id);
    if (!b.name) problems.push(`${where}: "name" is missing`);
    if (!STYLES[b.quarter]) problems.push(`${where}: quarter must be harbour, garden or old-town`);
    else if (!STYLES[b.quarter].includes(b.style)) problems.push(`${where}: style "${b.style}" does not belong to the ${b.quarter} quarter (use ${STYLES[b.quarter].join(' or ')})`);
    const [x, y] = b.position ?? [NaN, NaN];
    if (!Number.isFinite(x) || !Number.isFinite(y) || Math.hypot(x, y) > 92) problems.push(`${where}: position must be [x, y] within 92 m of the centre`);
    for (const o of config.buildings.slice(0, i)) {
      const dist = Math.hypot(o.position[0] - x, o.position[1] - y);
      if (dist < 14) problems.push(`${where}: stands ${dist.toFixed(1)} m from "${o.id}"; keep buildings at least 14 m apart`);
    }

    if (b.status === 'reserved') {
      if (b.floors.length) problems.push(`${where}: a reserved building has no floors; set status: 'active' to open it`);
      if (b.storeys !== undefined && (b.storeys < 1 || b.storeys > 8)) problems.push(`${where}: storeys must be 1 to 8`);
      return;
    }
    if (b.status !== 'active') {
      problems.push(`${where}: status must be 'active' or 'reserved'`);
      return;
    }
    if (!b.summary) problems.push(`${where}: an active building needs a "summary"`);
    if (!b.colour || !HEX.test(b.colour)) problems.push(`${where}: an active building needs a "colour" like "#1C7A60"`);
    if (!b.floors.length) problems.push(`${where}: an active building needs at least one floor`);

    const slugger = new Slugger();
    const floors: CityBuilding[] = [];
    b.floors.forEach((f, fi) => {
      const r = resolveFloor(f, `${where} floor ${fi + 1}`, deps, problems);
      if (!r) return;
      if (!r.markdown.trim()) problems.push(`${where} floor ${fi + 1}: the note is empty`);
      const slug = slugger.slug(r.title);
      const key = `${b.id}/${slug}`;
      const w = deps.countWords(r.markdown);
      words += w;
      markdown[key] = r.markdown;
      floors.push({
        key,
        slug,
        title: r.title,
        districtId: b.id,
        index: floors.length,
        tourIndex: tourIndex++,
        words: w,
        minutes: Math.max(1, Math.round(w / WPM)),
        lede: r.lede,
        ...(r.accent ? { accent: r.accent } : {}),
        ...(r.source ? { source: r.source } : {}),
      });
    });

    districts.push({
      id: b.id,
      name: b.name,
      order: districts.length + 1,
      landmark: `${b.floors.length} ${b.floors.length === 1 ? 'floor' : 'floors'} · ${QUARTER_NAMES[b.quarter]}`,
      colour: b.colour && HEX.test(b.colour) ? b.colour : '#888888',
      summary: b.summary ?? '',
      links: [],
      style: b.style,
      buildings: floors,
    });
  });

  if (!districts.length) problems.push('no active building: at least one needs status "active"');
  if (problems.length) throw new TrelisConfigError(problems);

  return {
    id: config.id,
    theme: 'garden-waterfront',
    ...(BUILD_SETTINGS[config.id]?.badge ? { badge: BUILD_SETTINGS[config.id].badge } : {}),
    name: config.name,
    tagline: config.tagline,
    summary: config.summary,
    status: 'evolving',
    updated: config.updated,
    terms: { district: 'building', districts: 'buildings', building: 'floor', buildings: 'floors' },
    districts,
    buildingCount: tourIndex,
    words,
    welcome: config.welcome.trim(),
    markdown,
    intros: {},
  };
}

export const QUARTER_NAMES: Record<BuildingConfig['quarter'], string> = {
  harbour: 'Harbour Plaza',
  garden: 'Garden Quarter',
  'old-town': 'Hillside Old Town',
};
