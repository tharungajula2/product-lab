// Label placement for the 2D map: each district name tries below, above, right, then left of its
// circle and takes the first spot that clears every label already placed and every other circle.
// All in map (world) units, so the result holds at any screen width. Pure, so it is tested.

export interface LabelInput {
  id: string;
  x: number;
  z: number;
  r: number;
  text: string;
}

export interface PlacedLabel {
  id: string;
  x: number;
  y: number;
  anchor: 'start' | 'middle' | 'end';
  box: Box;
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Rough text width for system sans at this size: good enough for collision tests. */
export const textWidth = (text: string, size: number) => text.length * size * 0.56;

const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

function circleBox(c: LabelInput): Box {
  return { x0: c.x - c.r, y0: c.z - c.r, x1: c.x + c.r, y1: c.z + c.r };
}

export function placeLabels(items: LabelInput[], size: number, frame?: Box): PlacedLabel[] {
  const placed: PlacedLabel[] = [];
  const gap = size * 0.5;
  for (const it of items) {
    const w = textWidth(it.text, size);
    const h = size * 1.15;
    // Baseline positions; the box spans from the cap height to just below the baseline.
    const candidates: { x: number; y: number; anchor: PlacedLabel['anchor'] }[] = [
      { x: it.x, y: it.z + it.r + gap + size * 0.9, anchor: 'middle' },
      { x: it.x, y: it.z - it.r - gap, anchor: 'middle' },
      { x: it.x + it.r + gap, y: it.z + size * 0.35, anchor: 'start' },
      { x: it.x - it.r - gap, y: it.z + size * 0.35, anchor: 'end' },
      { x: it.x, y: it.z + it.r + gap * 2 + size * 1.9, anchor: 'middle' },
      { x: it.x, y: it.z - it.r - gap * 2 - size, anchor: 'middle' },
    ];
    let best: PlacedLabel | null = null;
    let bestCost = Infinity;
    for (const c of candidates) {
      const x0 = c.anchor === 'middle' ? c.x - w / 2 : c.anchor === 'start' ? c.x : c.x - w;
      const box: Box = { x0, y0: c.y - size * 0.9, x1: x0 + w, y1: c.y - size * 0.9 + h };
      let cost = 0;
      for (const p of placed) cost += overlap(box, p.box);
      for (const o of items) if (o.id !== it.id) cost += overlap(box, circleBox(o)) * 0.5;
      if (frame) {
        const inside = overlap(box, frame);
        cost += (w * h - inside) * 2;
      }
      if (cost < bestCost - 1e-6) {
        bestCost = cost;
        best = { id: it.id, x: c.x, y: c.y, anchor: c.anchor, box };
      }
      if (cost === 0) break;
    }
    placed.push(best!);
  }
  return placed;
}

export function totalOverlap(labels: PlacedLabel[]): number {
  let t = 0;
  for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) t += overlap(labels[i].box, labels[j].box);
  return t;
}
