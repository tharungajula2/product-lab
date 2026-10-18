import { describe, expect, it } from 'vitest';
import { visit } from 'unist-util-visit';
import { getDocumentData } from '@/lib/notes/markdown';
import { createNotesProcessor } from '@/lib/notes/pipeline';
import { lessons } from '../content/lessons';
import { districts } from '../content/districts';
import type { DistrictId } from '../content/types';
import { ML_META, NOTE_LINKS, liveLine } from '../meta';
import { BOUNDS, DISTRICT_POS, ORDER, RAIL, RIVER, WATER, buildFiller, riverHalfNear } from '../layout';
import { distToPolyline } from '../../engine/kit/path';
import { mlSim } from '../sim';

const NOTE = 'my-work-cheatsheet';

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

describe('ML City content', () => {
  it('has the 12 districts in pipeline order, each with a real lesson', () => {
    expect(districts.map((d) => d.order)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
    expect(districts.map((d) => d.id)).toEqual(['source', 'sorting', 'lookout', 'forge', 'dam', 'training', 'arena', 'balance', 'test', 'lighthouse', 'harbour', 'weather']);
    expect(ORDER).toEqual(districts.map((d) => d.id));
    for (const d of districts) {
      const l = lessons[d.id];
      expect(l, d.id).toBeDefined();
      expect(l.district).toBe(d.id);
      expect(l.surface.length, d.id).toBeGreaterThan(900);
      expect(l.deeper.length, d.id).toBeGreaterThan(400);
      expect(l.idea.length, d.id).toBeGreaterThan(60);
      expect(l.surface + l.deeper, d.id).not.toMatch(/^#+ .*\?\s*$/m); // no question sections, no quizzes
    }
    expect(ML_META.districts.map((d) => d.id)).toEqual(districts.map((d) => d.id));
  });

  it('quotes project numbers only as they stand in the my-work cheatsheet', () => {
    const doc = getDocumentData(NOTE);
    expect(doc).toBeTruthy();
    const note = doc!.content;
    const all = Object.values(lessons).map((l) => l.surface + l.deeper).join('\n');
    for (const quoted of ['466,285', '16,018', '184,525', '46,132', '235,628', '3.44%', '0.692', '0.385', '0.284', '0.007', '0.294', '0.277', '278.5', '125.6']) {
      expect(note, quoted).toContain(quoted);
    }
    for (const used of ['466,285', '16,018', '184,525', '46,132', '235,628', '0.692', '0.385', '0.007', '0.294', '0.277', '278.5', '0.0326', '0.0331']) {
      expect(all, used).toContain(used);
      expect(note, used).toContain(used);
    }
  });

  it('tours all 12 districts in order between an opening and a closing shot', () => {
    const tour = ML_META.tour;
    expect(tour).toHaveLength(14);
    expect(tour[0].camera).toBeDefined();
    expect(tour[13].camera).toBeDefined();
    expect(tour.slice(1, 13).map((s) => s.districtId)).toEqual(districts.map((d) => d.id));
    for (const s of tour) expect(s.caption({}).length).toBeGreaterThan(40);
  });

  it('deep-links every district to a real heading of the my-work cheatsheet', async () => {
    const ids = await headingIds(NOTE);
    for (const [district, links] of Object.entries(NOTE_LINKS)) {
      expect(links.length, district).toBeGreaterThan(0);
      for (const l of links) {
        expect(l.slug).toBe(NOTE);
        expect(ids.has(l.headingId), `${district} → #${l.headingId}`).toBe(true);
      }
    }
  });
});

describe('ML City layout', () => {
  const ids = Object.keys(DISTRICT_POS) as DistrictId[];

  it('places every district inside the valley without overlaps', () => {
    expect([...ids].sort()).toEqual(districts.map((d) => d.id).sort());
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

  it('puts the Dam and the Harbour on the river and every other district on dry land', () => {
    for (const id of ids) {
      const p = DISTRICT_POS[id];
      const d = distToPolyline([p.x, p.z], RIVER.line);
      if (id === 'dam' || id === 'harbour') expect(d, id).toBeLessThan(riverHalfNear([p.x, p.z]) + 2);
      else expect(d, id).toBeGreaterThan(p.r + 3);
    }
    expect(WATER.length).toBeGreaterThan(20);
  });

  it('runs the rail past every station in pipeline order, west to east', () => {
    expect(RAIL).toHaveLength(12);
    const xs = ORDER.map((id) => DISTRICT_POS[id].x);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    ORDER.forEach((id, i) => {
      const p = DISTRICT_POS[id];
      expect(Math.hypot(RAIL[i][0] - p.x, RAIL[i][1] - p.z), id).toBeLessThan(p.r);
    });
  });

  it('builds the same filler every time, clear of the rail and the water', () => {
    const a = buildFiller(17), b = buildFiller(17);
    expect(a.trees).toEqual(b.trees);
    expect(a.trees.length).toBeGreaterThan(40);
    expect(a.terraces.length).toBeGreaterThan(10);
    for (const t of a.trees) {
      expect(distToPolyline([t.x, t.z], RAIL)).toBeGreaterThan(1.5);
      expect(distToPolyline([t.x, t.z], RIVER.line)).toBeGreaterThan(riverHalfNear([t.x, t.z]));
    }
  });
});

describe('ML City live words', () => {
  it('every tour caption and district line quotes the living valley once it runs', () => {
    let st = mlSim.init(5);
    for (let i = 0; i < 400; i++) st = mlSim.step(st);
    const k = mlSim.kpis(st);
    for (const d of districts) {
      const line = liveLine(d.id, k);
      expect(line.length, d.id).toBeGreaterThan(40);
      expect(line, d.id).not.toMatch(/NaN|undefined|Infinity/);
      expect(liveLine(d.id, {})).toBe('');
    }
    for (const stop of ML_META.tour) {
      expect(stop.caption(k).length).toBeGreaterThan(stop.caption({}).length);
      expect(stop.caption(k)).not.toMatch(/NaN|undefined|Infinity/);
    }
    for (const def of ML_META.kpis) expect(Number.isFinite(k[def.key]), def.key).toBe(true);
    expect(ML_META.hour).toBe(17.5);
  });
});
