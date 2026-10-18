import { describe, expect, it } from 'vitest';
import { visit } from 'unist-util-visit';
import { getDocumentData } from '@/lib/notes/markdown';
import { createNotesProcessor } from '@/lib/notes/pipeline';
import { BUILDS } from '@/content/site/lab';
import { lessons } from '../content/lessons';
import { districts } from '../content/districts';
import type { DistrictId } from '../content/types';
import { CREDIT_RISK_META, NOTE_LINKS, liveLine } from '../meta';
import { BOUNDS, DISTRICT_POS, LOOP_ORDER, RIVER_CENTRE, RIVER_HALF, buildFiller } from '../layout';
import { distToPolyline } from '../../engine/kit/path';
import { creditRiskSim } from '../sim';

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

describe('Credit Risk City content', () => {
  it('keeps the 18 districts in lifecycle order, each with its lesson', () => {
    expect(districts.map((d) => d.order)).toEqual(Array.from({ length: 18 }, (_, i) => i + 1));
    for (const d of districts) {
      const l = lessons[d.id];
      expect(l, d.id).toBeDefined();
      expect(l!.district).toBe(d.id);
      expect(l!.surface.length).toBeGreaterThan(500);
    }
    expect(CREDIT_RISK_META.districts.map((d) => d.id)).toEqual(districts.map((d) => d.id));
  });

  it('tours all 18 districts in order between an opening and a closing shot', () => {
    const tour = CREDIT_RISK_META.tour;
    expect(tour).toHaveLength(20);
    expect(tour[0].camera).toBeDefined();
    expect(tour[19].camera).toBeDefined();
    expect(tour.slice(1, 19).map((s) => s.districtId)).toEqual(districts.map((d) => d.id));
    for (const s of tour) expect(s.caption({}).length).toBeGreaterThan(40);
  });

  it('deep-links every district to a real heading of the credit-risk cheatsheet', async () => {
    const ids = await headingIds('credit-risk-cheatsheet');
    for (const [district, links] of Object.entries(NOTE_LINKS)) {
      expect(links.length, district).toBeGreaterThan(0);
      for (const l of links) expect(ids.has(l.headingId), `${district} → #${l.headingId}`).toBe(true);
    }
  });

  it('points Lab write-up links at real headings of the work notes', async () => {
    const ids = await headingIds('my-work-cheatsheet');
    for (const b of BUILDS)
      for (const l of b.links.filter((x) => x.href.startsWith('/notes/my-work-cheatsheet#'))) expect(ids.has(l.href.split('#')[1]), l.href).toBe(true);
  });
});

describe('Credit Risk City layout', () => {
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

  it('keeps districts out of the river, except the two that work on it', () => {
    for (const id of ids) {
      const p = DISTRICT_POS[id];
      const gap = distToPolyline([p.x, p.z], RIVER_CENTRE) - RIVER_HALF - p.r;
      if (id === 'recovery' || id === 'port') expect(gap, id).toBeLessThan(0.5);
      else expect(gap, id).toBeGreaterThan(0.5);
    }
  });

  it('runs the Loan Loop past every district except the central studio', () => {
    expect(LOOP_ORDER).toEqual(districts.filter((d) => d.id !== 'studio').map((d) => d.id));
  });

  it('builds the same filler every time', () => {
    const a = buildFiller(7), b = buildFiller(7);
    expect(a.houses).toEqual(b.houses);
    expect(a.houses.length).toBeGreaterThan(14); // thinned by about a third in Session 8
    expect(a.trees.length).toBeGreaterThan(40);
  });
});

describe('Credit Risk City live words', () => {
  it('every tour caption and district line quotes the living bank once it runs', () => {
    let st = creditRiskSim.init(5);
    for (let i = 0; i < 600; i++) st = creditRiskSim.step(st);
    const k = creditRiskSim.kpis(st);
    for (const d of districts) {
      const line = liveLine(d.id, k);
      expect(line.length, d.id).toBeGreaterThan(40);
      expect(line, d.id).not.toMatch(/NaN|undefined|Infinity/);
      expect(liveLine(d.id, {})).toBe('');
    }
    for (const stop of CREDIT_RISK_META.tour) {
      expect(stop.caption(k).length).toBeGreaterThan(stop.caption({}).length);
      expect(stop.caption(k)).not.toMatch(/NaN|undefined|Infinity/);
    }
    expect(CREDIT_RISK_META.tour[10].caption(k)).toMatch(/₹[\d,.]+ (crore|lakh) of ECL/);
    for (const def of CREDIT_RISK_META.kpis) expect(Number.isFinite(k[def.key]), def.key).toBe(true);
  });
});
