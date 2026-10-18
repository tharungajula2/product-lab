import { describe, expect, it } from 'vitest';
import { placeLabels, totalOverlap } from '../kit/labels';
import { CREDIT_RISK_LAYOUT } from '../../credit-risk/layout';
import { districts as crDistricts } from '../../credit-risk/content/districts';
import { AI_LAYOUT } from '../../ai/layout';
import { districts as aiDistricts } from '../../ai/content/districts';
import { ML_LAYOUT } from '../../ml/layout';
import { districts as mlDistricts } from '../../ml/content/districts';
import type { CityLayout } from '../types';

const cities: [string, CityLayout, { id: string; name: string }[]][] = [
  ['credit-risk', CREDIT_RISK_LAYOUT, crDistricts],
  ['ai', AI_LAYOUT, aiDistricts],
  ['ml', ML_LAYOUT, mlDistricts],
];

describe('2D map labels', () => {
  for (const [name, layout, ds] of cities) {
    for (const size of [3, 4.4]) {
      it(`${name} labels do not overlap each other at size ${size}`, () => {
        const items = ds.map((d) => ({ id: d.id, ...layout.districts[d.id], text: d.name.replace(/^The /, '') }));
        const placed = placeLabels(items, size);
        expect(placed).toHaveLength(ds.length);
        expect(totalOverlap(placed)).toBe(0);
      });
    }
  }

  it('moves a label that would collide with its neighbour', () => {
    const placed = placeLabels(
      [
        { id: 'a', x: 0, z: 0, r: 2, text: 'Engine Room' },
        { id: 'b', x: 1, z: 1, r: 2, text: 'Reporting Tower' },
      ],
      3,
    );
    expect(totalOverlap(placed)).toBe(0);
  });
});
