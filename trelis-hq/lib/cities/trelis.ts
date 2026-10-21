import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import Slugger from 'github-slugger';
import { getDocumentData } from '@/lib/notes/markdown';
import { QUARTER_NAMES, TRELIS_CITY, type BuildingConfig, type CityConfig } from '@/content/site/city.config';
import { BUILD_SETTINGS } from '@/content/site/builds';
import { countWords, ledeOf, splitSections } from './markdown';
import type { CityBuilding, CityDistrict, CitySource } from './types';

// Trelis, the one permanent city (server only). The buildings come from content/site/city.config.ts;
// their floors are the files in content/city/<building id>/ (README there), sorted by `floor:`.
// A floor file holds its note, or points at a note in content/notes (`note:` and optional `section:`)
// so that note stays where it is and renders from there. Every active building becomes what the
// engine calls a district, and every floor a building. Any problem fails the build with a list.

const ROOT = path.join(process.cwd(), 'content', 'city');
const WPM = 225;
const HEX = /^#(?:[0-9a-fA-F]{3}){1,2}$/;
const SLUG = /^[a-z0-9]+(?:-+[a-z0-9]+)*$/;
const LANDMARKS: BuildingConfig['style'][] = ['harbour-hall', 'garden-tower', 'villa'];
const STYLES: Record<BuildingConfig['quarter'], BuildingConfig['style'][]> = {
  harbour: ['harbour-hall', 'harbour'],
  garden: ['garden-tower', 'garden'],
  'old-town': ['villa', 'old-town'],
};

export const TRELIS_ID = TRELIS_CITY.id;
export { QUARTER_NAMES };

export class TrelisConfigError extends Error {
  constructor(problems: string[]) {
    super(`The Trelis city (content/site/city.config.ts + content/city/) has ${problems.length} problem(s):\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    this.name = 'TrelisConfigError';
  }
}

const visible = (name: string) => !name.startsWith('_') && !name.startsWith('.');

function str(v: unknown): string {
  if (v instanceof Date) return v.toISOString().split('T')[0];
  return typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '';
}

interface FloorFile {
  /** content/city/<building>/<file> */
  where: string;
  slug: string;
  kind: 'note' | 'cheatsheet';
  floor: number;
  data: Record<string, unknown>;
  body: string;
}

/** The .md files of one building folder (skipping _notes and README), parsed and checked. */
function readFolder(id: string, problems: string[]): FloorFile[] {
  const dir = path.join(ROOT, id);
  if (!fs.existsSync(dir)) return [];
  const out: FloorFile[] = [];
  for (const file of fs.readdirSync(dir).sort()) {
    if (!visible(file) || !file.endsWith('.md') || file.toLowerCase() === 'readme.md') continue;
    const where = `content/city/${id}/${file}`;
    const m = matter(fs.readFileSync(path.join(dir, file), 'utf8'));
    const data = m.data as Record<string, unknown>;
    const slug = file.replace(/\.md$/, '').replace(/^\d+-/, '');
    if (!/^\d+-/.test(file) || !SLUG.test(slug)) problems.push(`${where}: name it NN-words-with-hyphens.md (NN = its place, the rest = its URL)`);
    const building = str(data.building);
    if (building && building !== id) problems.push(`${where}: "building: ${building}" does not match its folder "${id}"`);
    const kindRaw = str(data.kind) || 'note';
    if (kindRaw !== 'note' && kindRaw !== 'cheatsheet') problems.push(`${where}: kind must be note or cheatsheet (got "${kindRaw}")`);
    const kind = kindRaw === 'cheatsheet' ? 'cheatsheet' : 'note';
    const floorRaw = data.floor ?? data.order;
    const floor = Number(floorRaw);
    if (kind === 'note' && (floorRaw === undefined || !Number.isFinite(floor))) {
      problems.push(`${where}: "floor" is missing (a number: its place in the building, bottom to top)`);
    }
    out.push({ where, slug, kind, floor: Number.isFinite(floor) ? floor : 0, data, body: m.content });
  }
  return out;
}

interface Resolved {
  title: string;
  markdown: string;
  lede: string;
  source?: { href: string; label: string };
}

/** The note of a floor file: its own body, or the note (or `## ` section) it points at in content/notes. */
function resolve(f: FloorFile, problems: string[]): Resolved | null {
  const own = str(f.data.title) || str(f.data.name);
  const summary = str(f.data.summary);
  const note = str(f.data.note);
  if (!note) {
    if (!own) problems.push(`${f.where}: "title" is missing`);
    if (!f.body.replace(/<!--[\s\S]*?-->/g, '').trim()) problems.push(`${f.where}: the note is empty`);
    return { title: own || f.slug, markdown: f.body.trim(), lede: summary || ledeOf(f.body) };
  }
  if (f.body.replace(/<!--[\s\S]*?-->/g, '').trim()) problems.push(`${f.where}: points at the note "${note}", so leave its body empty (edit the note instead)`);
  const doc = getDocumentData(note);
  if (!doc) {
    problems.push(`${f.where}: note "${note}" does not exist in content/notes (or is not live)`);
    return null;
  }
  const href = `/notes/${doc.slug}`;
  const section = str(f.data.section);
  if (!section) return { title: own || doc.title, markdown: doc.content.trim(), lede: summary || doc.description, source: { href, label: doc.title } };
  const { sections } = splitSections(doc.content);
  const hit = sections.find((s) => s.title === section);
  if (!hit) {
    problems.push(`${f.where}: note "${note}" has no "## ${section}" section (headings: ${sections.map((s) => `"${s.title}"`).join(', ')})`);
    return null;
  }
  const anchor = new Slugger().slug(hit.title);
  // The first few prose paragraphs, so the panel can pass over a meta line ("All counts in this section…").
  const lede =
    summary ||
    hit.body
      .split(/\n\s*\n/)
      .map((p) => ledeOf(p))
      .filter(Boolean)
      .slice(0, 3)
      .join('\n');
  return { title: own || hit.title, markdown: hit.body, lede, source: { href: `${href}#${anchor}`, label: doc.title } };
}

/** Assembles the city from the config and content/city/. Throws TrelisConfigError (failing the build) on any problem. */
export function buildTrelis(config: CityConfig = TRELIS_CITY): CitySource {
  const problems: string[] = [];
  const seen = new Set<string>();
  const markdown: Record<string, string> = {};
  const districts: CityDistrict[] = [];
  const reserved: NonNullable<CitySource['reserved']>[number][] = [];
  let tourIndex = 0;
  let words = 0;

  // Every folder must belong to a building.
  const ids = new Set(config.buildings.map((b) => b.id));
  if (fs.existsSync(ROOT)) {
    for (const d of fs.readdirSync(ROOT, { withFileTypes: true })) {
      if (d.isDirectory() && visible(d.name) && !ids.has(d.name)) problems.push(`content/city/${d.name}/: no building "${d.name}" in content/site/city.config.ts`);
    }
  }

  config.buildings.forEach((b, i) => {
    const where = `city.config.ts buildings[${i}] "${b.id}"`;
    if (!SLUG.test(b.id)) problems.push(`${where}: id must be lower-case words joined by hyphens`);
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

    const files = readFolder(b.id, problems);
    if (b.status === 'reserved') {
      if (files.length) problems.push(`${where}: content/city/${b.id}/ has floors but the building is reserved; set status: 'active' (with a summary and a colour) to open it`);
      if (b.storeys !== undefined && (b.storeys < 1 || b.storeys > 8)) problems.push(`${where}: storeys must be 1 to 8`);
      reserved.push({ id: b.id, name: b.name, quarter: b.quarter });
      return;
    }
    if (b.status !== 'active') {
      problems.push(`${where}: status must be 'active' or 'reserved'`);
      return;
    }
    if (!b.summary) problems.push(`${where}: an active building needs a "summary"`);
    if (!b.colour || !HEX.test(b.colour)) problems.push(`${where}: an active building needs a "colour" like "#1C7A60"`);

    const notes = files.filter((f) => f.kind === 'note').sort((p, q) => p.floor - q.floor || p.slug.localeCompare(q.slug));
    const sheets = files.filter((f) => f.kind === 'cheatsheet');
    if (!notes.length) problems.push(`${where}: an active building needs at least one floor file in content/city/${b.id}/`);
    if (sheets.length > 1) problems.push(`${where}: only one cheatsheet per building (found ${sheets.map((s) => s.where).join(', ')})`);
    const floorsSeen = new Map<number, string>();
    for (const f of notes) {
      const other = floorsSeen.get(f.floor);
      if (other) problems.push(`${f.where}: floor ${f.floor} is also used by ${other}`);
      floorsSeen.set(f.floor, f.where);
    }
    const slugs = new Set<string>();

    const make = (f: FloorFile, index: number): CityBuilding | null => {
      const r = resolve(f, problems);
      if (!r) return null;
      if (slugs.has(f.slug)) problems.push(`${f.where}: another floor of ${b.id} already has the URL "${f.slug}"`);
      slugs.add(f.slug);
      const key = `${b.id}/${f.slug}`;
      const w = countWords(r.markdown);
      markdown[key] = r.markdown;
      const accent = str(f.data.colour ?? f.data.color);
      return {
        key,
        slug: f.slug,
        title: r.title,
        districtId: b.id,
        index,
        tourIndex: f.kind === 'note' ? tourIndex++ : -1,
        words: w,
        minutes: Math.max(1, Math.round(w / WPM)),
        lede: r.lede,
        kind: f.kind,
        ...(HEX.test(accent) ? { accent } : {}),
        ...(r.source ? { source: r.source } : {}),
      };
    };

    const floors: CityBuilding[] = [];
    for (const f of notes) {
      const fl = make(f, floors.length);
      if (fl) {
        floors.push(fl);
        words += fl.words;
      }
    }
    const cheatsheet = sheets[0] ? make(sheets[0], -1) : null;

    districts.push({
      id: b.id,
      name: b.name,
      order: districts.length + 1,
      landmark: `${floors.length} ${floors.length === 1 ? 'floor' : 'floors'} · ${QUARTER_NAMES[b.quarter]}`,
      colour: b.colour && HEX.test(b.colour) ? b.colour : '#888888',
      summary: b.summary ?? '',
      links: [],
      style: b.style,
      buildings: floors,
      quarter: b.quarter,
      quarterName: QUARTER_NAMES[b.quarter],
      isLandmark: LANDMARKS.includes(b.style),
      ...(cheatsheet ? { cheatsheet } : {}),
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
    quarters: (Object.keys(QUARTER_NAMES) as BuildingConfig['quarter'][]).map((id) => ({ id, name: QUARTER_NAMES[id] })),
    reserved,
    welcome: config.welcome.trim(),
    markdown,
  };
}
