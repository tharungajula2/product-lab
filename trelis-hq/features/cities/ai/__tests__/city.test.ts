import { describe, expect, it } from 'vitest';
import { visit } from 'unist-util-visit';
import { getDocumentData } from '@/lib/notes/markdown';
import { createNotesProcessor } from '@/lib/notes/pipeline';
import { lessons } from '../content/lessons';
import { districts } from '../content/districts';
import type { DistrictId } from '../content/types';
import { AI_META, NOTE_LINKS, liveLine } from '../meta';
import { BELT, BOUNDS, DISTRICT_POS, STREETS, WATER, buildFiller } from '../layout';
import { distToPolyline } from '../../engine/kit/path';
import { aiSim } from '../sim';

/** Heading ids exactly as the notes reader renders them. */
async function headingIds(slug: string): Promise<Set<string>> {
  const doc = getDocumentData(slug);
  if (!doc) throw new Error(`note ${slug} missing`);
  const p = createNotesProcessor();
  const tree = await p.run(p.parse(doc.content));
  const ids = new Set<string>();
  visit(tree as never, 'element', (n: { tagName?: string; properties?: { id?: unknown } }) => {
    if (n.tagName && /^h[1-6]$/.test(n.tagName) && typeof n.properties?.id === 'string') ids.add(n.properties.id);
  });
  return ids;
}

describe('AI City content', () => {
  it('has the 12 districts in build order, each with a real lesson', () => {
    expect(districts.map((d) => d.order)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
    expect(districts.map((d) => d.id)).toEqual(['power', 'library', 'drafting', 'workshop', 'ports', 'guild', 'archive', 'qclab', 'gatehouse', 'dock', 'tower', 'studio']);
    for (const d of districts) {
      const l = lessons[d.id];
      expect(l, d.id).toBeDefined();
      expect(l.district).toBe(d.id);
      expect(l.surface.length, d.id).toBeGreaterThan(900);
      expect(l.deeper.length, d.id).toBeGreaterThan(400);
      expect(l.idea.length, d.id).toBeGreaterThan(60);
      expect(l.surface + l.deeper, d.id).not.toMatch(/^#+ .*\?\s*$/m); // no question sections, no quizzes
    }
    expect(AI_META.districts.map((d) => d.id)).toEqual(districts.map((d) => d.id));
  });

  it('tours all 12 districts in order between an opening and a closing shot', () => {
    const tour = AI_META.tour;
    expect(tour).toHaveLength(14);
    expect(tour[0].camera).toBeDefined();
    expect(tour[13].camera).toBeDefined();
    expect(tour.slice(1, 13).map((s) => s.districtId)).toEqual(districts.map((d) => d.id));
    for (const s of tour) expect(s.caption({}).length).toBeGreaterThan(40);
  });

  it('deep-links every district to a real heading of the agentic-AI cheatsheet', async () => {
    const ids = await headingIds('agentic-ai-ba-cheatsheet');
    for (const [district, links] of Object.entries(NOTE_LINKS)) {
      expect(links.length, district).toBeGreaterThan(0);
      for (const l of links) expect(ids.has(l.headingId), `${district} → #${l.headingId}`).toBe(true);
    }
  });
});

describe('AI City layout', () => {
  const ids = Object.keys(DISTRICT_POS) as DistrictId[];

  it('places every district inside the city without overlaps', () => {
    expect(ids.sort()).toEqual(districts.map((d) => d.id).sort());
    for (const id of ids) {
      const p = DISTRICT_POS[id];
      expect(p.x - p.r, id).toBeGreaterThan(BOUNDS.minX);
      expect(p.x + p.r, id).toBeLessThan(BOUNDS.maxX);
      expect(p.z - p.r, id).toBeGreaterThan(BOUNDS.minZ);
      expect(p.z + p.r, id).toBeLessThan(BOUNDS.maxZ);
    }
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) {
        const a = DISTRICT_POS[ids[i]], b = DISTRICT_POS[ids[j]];
        expect(Math.hypot(a.x - b.x, a.z - b.z), `${ids[i]} / ${ids[j]}`).toBeGreaterThan(a.r + b.r + 2);
      }
  });

  it('keeps every district on land, west of the harbour', () => {
    const minWaterX = Math.min(...WATER.map((p) => p[0]));
    for (const id of ids) expect(DISTRICT_POS[id].x + DISTRICT_POS[id].r, id).toBeLessThan(minWaterX);
  });

  it('runs the Build Line past drafting, the workshop, QC and the dock, in that order', () => {
    const xs = (['drafting', 'workshop', 'qclab', 'dock'] as DistrictId[]).map((id) => DISTRICT_POS[id].x);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    for (const id of ['drafting', 'workshop', 'qclab', 'dock'] as DistrictId[]) {
      const p = DISTRICT_POS[id];
      expect(distToPolyline([p.x, p.z], BELT), id).toBeLessThan(p.r + 2.5);
    }
    for (const s of STREETS) expect(s.length).toBeGreaterThanOrEqual(2);
  });

  it('builds the same filler every time, clear of the lines', () => {
    const a = buildFiller(11), b = buildFiller(11);
    expect(a.sheds).toEqual(b.sheds);
    expect(a.sheds.length).toBeGreaterThan(8);
    for (const s of a.sheds) expect(distToPolyline([s.x, s.z], BELT)).toBeGreaterThan(2);
  });
});

describe('AI City live words', () => {
  it('every tour caption and district line quotes the living foundry once it runs', () => {
    let st = aiSim.init(5);
    for (let i = 0; i < 400; i++) st = aiSim.step(st);
    const k = aiSim.kpis(st);
    for (const d of districts) {
      const line = liveLine(d.id, k);
      expect(line.length, d.id).toBeGreaterThan(40);
      expect(line, d.id).not.toMatch(/NaN|undefined|Infinity/);
      expect(liveLine(d.id, {})).toBe('');
    }
    for (const stop of AI_META.tour) {
      expect(stop.caption(k).length).toBeGreaterThan(stop.caption({}).length);
      expect(stop.caption(k)).not.toMatch(/NaN|undefined|Infinity/);
    }
    for (const def of AI_META.kpis) expect(Number.isFinite(k[def.key]), def.key).toBe(true);
    // The foundry opens in daylight (Session 8): a fixed daytime hour, never the night world.
    expect(AI_META.night).toBeFalsy();
    expect(AI_META.hour).toBeGreaterThanOrEqual(9);
    expect(AI_META.hour).toBeLessThanOrEqual(15);
  });
});
