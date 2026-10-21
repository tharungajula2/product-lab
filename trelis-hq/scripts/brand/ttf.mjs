// A tiny TrueType reader: just enough to turn a line of text into SVG outline paths.
// Reads cmap (format 4/12), hmtx, loca and glyf (simple and composite glyphs). No kerning tables;
// pair adjustments are passed in by the caller.
import { readFileSync } from 'node:fs';

export function loadFont(file) {
  const buf = readFileSync(file);
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const u16 = (o) => dv.getUint16(o);
  const i16 = (o) => dv.getInt16(o);
  const u32 = (o) => dv.getUint32(o);

  const tables = {};
  const numTables = u16(4);
  for (let i = 0; i < numTables; i++) {
    const r = 12 + i * 16;
    const tag = String.fromCharCode(buf[r], buf[r + 1], buf[r + 2], buf[r + 3]);
    tables[tag] = u32(r + 8);
  }

  const head = tables.head;
  const unitsPerEm = u16(head + 18);
  const longLoca = i16(head + 50) === 1;
  const numGlyphs = u16(tables.maxp + 4);
  const numHMetrics = u16(tables.hhea + 34);
  const os2 = tables['OS/2'];
  const capHeight = os2 && u16(os2) >= 2 ? i16(os2 + 88) : Math.round(unitsPerEm * 0.7);

  const advance = (g) => u16(tables.hmtx + 4 * Math.min(g, numHMetrics - 1));
  const loca = (g) => (longLoca ? u32(tables.loca + g * 4) : u16(tables.loca + g * 2) * 2);

  // cmap: prefer format 12, fall back to format 4.
  let cmapFn = () => 0;
  {
    const c = tables.cmap;
    const n = u16(c + 2);
    let f4 = 0;
    let f12 = 0;
    for (let i = 0; i < n; i++) {
      const pid = u16(c + 4 + i * 8);
      const eid = u16(c + 6 + i * 8);
      const off = c + u32(c + 8 + i * 8);
      const fmt = u16(off);
      if (pid === 3 && eid === 10 && fmt === 12) f12 = off;
      if (pid === 3 && eid === 1 && fmt === 4) f4 = off;
      if (pid === 0 && fmt === 4 && !f4) f4 = off;
    }
    if (f12) {
      const groups = u32(f12 + 12);
      cmapFn = (cp) => {
        for (let i = 0; i < groups; i++) {
          const g = f12 + 16 + i * 12;
          const s = u32(g);
          const e = u32(g + 4);
          if (cp >= s && cp <= e) return u32(g + 8) + (cp - s);
        }
        return 0;
      };
    } else if (f4) {
      const segX2 = u16(f4 + 6);
      const ends = f4 + 14;
      const starts = ends + segX2 + 2;
      const deltas = starts + segX2;
      const ranges = deltas + segX2;
      cmapFn = (cp) => {
        for (let i = 0; i < segX2 / 2; i++) {
          if (u16(ends + i * 2) < cp) continue;
          const s = u16(starts + i * 2);
          if (s > cp) return 0;
          const d = i16(deltas + i * 2);
          const ro = u16(ranges + i * 2);
          if (ro === 0) return (cp + d) & 0xffff;
          const g = u16(ranges + i * 2 + ro + 2 * (cp - s));
          return g ? (g + d) & 0xffff : 0;
        }
        return 0;
      };
    }
  }

  /** Contours of glyph g as arrays of {x, y, on}. */
  function contours(g, depth = 0) {
    if (g >= numGlyphs || depth > 8) return [];
    const start = loca(g);
    const end = loca(g + 1);
    if (end === start) return [];
    const o = tables.glyf + start;
    const nc = i16(o);
    if (nc >= 0) {
      const endPts = [];
      for (let i = 0; i < nc; i++) endPts.push(u16(o + 10 + i * 2));
      const nPts = nc ? endPts[nc - 1] + 1 : 0;
      let p = o + 10 + nc * 2;
      p += 2 + u16(p);
      const flags = [];
      while (flags.length < nPts) {
        const f = buf[p++];
        flags.push(f);
        if (f & 8) {
          let r = buf[p++];
          while (r--) flags.push(f);
        }
      }
      const xs = [];
      let v = 0;
      for (const f of flags) {
        if (f & 2) { const d = buf[p++]; v += f & 16 ? d : -d; }
        else if (!(f & 16)) { v += i16(p); p += 2; }
        xs.push(v);
      }
      const ys = [];
      v = 0;
      for (const f of flags) {
        if (f & 4) { const d = buf[p++]; v += f & 32 ? d : -d; }
        else if (!(f & 32)) { v += i16(p); p += 2; }
        ys.push(v);
      }
      const out = [];
      let s = 0;
      for (const e of endPts) {
        const c = [];
        for (let i = s; i <= e; i++) c.push({ x: xs[i], y: ys[i], on: (flags[i] & 1) === 1 });
        out.push(c);
        s = e + 1;
      }
      return out;
    }
    // Composite glyph
    const out = [];
    let p = o + 10;
    for (;;) {
      const flags = u16(p);
      const gi = u16(p + 2);
      p += 4;
      let dx;
      let dy;
      if (flags & 1) { dx = i16(p); dy = i16(p + 2); p += 4; }
      else { dx = dv.getInt8(p); dy = dv.getInt8(p + 1); p += 2; }
      let a = 1, b = 0, c = 0, d = 1;
      const f2 = (q) => i16(q) / 16384;
      if (flags & 8) { a = d = f2(p); p += 2; }
      else if (flags & 0x40) { a = f2(p); d = f2(p + 2); p += 4; }
      else if (flags & 0x80) { a = f2(p); b = f2(p + 2); c = f2(p + 4); d = f2(p + 6); p += 8; }
      for (const ct of contours(gi, depth + 1)) {
        out.push(ct.map((pt) => ({ x: a * pt.x + c * pt.y + dx, y: b * pt.x + d * pt.y + dy, on: pt.on })));
      }
      if (!(flags & 0x20)) break;
    }
    return out;
  }

  return { unitsPerEm, capHeight, glyph: cmapFn, advance, contours };
}

const n = (v) => Number(v.toFixed(2));

/**
 * Lay out `text` at `size` (px per em) with its baseline at y = 0, starting at x = 0.
 * kern: { 'Tr': -40 } in font units; tracking in em.
 * Returns { d, width, bbox }.
 */
export function textPath(font, text, size, { kern = {}, tracking = 0, x: x0 = 0, y: y0 = 0 } = {}) {
  const s = size / font.unitsPerEm;
  let pen = 0;
  let d = '';
  const bb = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
  const chars = [...text];
  chars.forEach((ch, i) => {
    const g = font.glyph(ch.codePointAt(0));
    for (const c of font.contours(g)) {
      const pts = c.map((p) => ({ x: x0 + (pen + p.x) * s, y: y0 - p.y * s, on: p.on }));
      for (const p of pts) {
        bb.x1 = Math.min(bb.x1, p.x); bb.x2 = Math.max(bb.x2, p.x);
        bb.y1 = Math.min(bb.y1, p.y); bb.y2 = Math.max(bb.y2, p.y);
      }
      d += contourPath(pts);
    }
    pen += font.advance(g) + (kern[ch + (chars[i + 1] ?? '')] ?? 0);
    if (i < chars.length - 1) pen += tracking * font.unitsPerEm;
  });
  return { d, width: pen * s, bbox: bb };
}

function contourPath(pts) {
  if (!pts.length) return '';
  const len = pts.length;
  // Start on an on-curve point (or the midpoint of two off-curve points).
  let startIdx = pts.findIndex((p) => p.on);
  let start;
  if (startIdx === -1) {
    start = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
    startIdx = 0;
  } else start = pts[startIdx];
  let d = `M${n(start.x)} ${n(start.y)}`;
  let ctrl = null;
  for (let k = 1; k <= len; k++) {
    const p = pts[(startIdx + k) % len];
    if (p.on) {
      if (ctrl) d += `Q${n(ctrl.x)} ${n(ctrl.y)} ${n(p.x)} ${n(p.y)}`;
      else d += `L${n(p.x)} ${n(p.y)}`;
      ctrl = null;
    } else {
      if (ctrl) {
        const mid = { x: (ctrl.x + p.x) / 2, y: (ctrl.y + p.y) / 2 };
        d += `Q${n(ctrl.x)} ${n(ctrl.y)} ${n(mid.x)} ${n(mid.y)}`;
      }
      ctrl = p;
    }
  }
  if (ctrl) d += `Q${n(ctrl.x)} ${n(ctrl.y)} ${n(start.x)} ${n(start.y)}`;
  return d + 'Z';
}
