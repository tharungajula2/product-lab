'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Home, Minus, Plus } from 'lucide-react';
import { activeDistrict, useCity, useCityApi } from '../store';
import { GlassButton } from '../hud/bits';
import { buildGraph, type GNode } from './graph';

// Brain view: the city as a map of ideas. Districts are hubs, buildings their satellites, and
// district links are drawn between them. Hover lights a node's neighbourhood; click (or Enter)
// opens its note in the same panel as the 3D city. Drag to pan, scroll or pinch to zoom.

interface T {
  k: number;
  x: number;
  y: number;
}

export function BrainView() {
  const api = useCityApi();
  const city = useCity((s) => s.city);
  const layout = useCity((s) => s.layout);
  const focus = useCity((s) => s.focus);
  const hovered = useCity((s) => s.hovered);
  const read = useCity((s) => s.progress.read);
  const reduced = useCity((s) => s.reducedMotion);
  const ad = useCity((s) => activeDistrict(s));
  const graph = useMemo(() => buildGraph(city, layout), [city, layout]);
  const svg = useRef<SVGSVGElement>(null);
  const [t, setT] = useState<T>({ k: 1, x: 0, y: 0 });
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const [px, setPx] = useState(1);
  const [kbd, setKbd] = useState<string | null>(null);
  const anim = useRef(0);

  const { minX, minY, maxX, maxY } = graph.bounds;
  const vbW = maxX - minX, vbH = maxY - minY;

  // Screen pixels per graph unit at k = 1 (the viewBox fit), for constant-size labels.
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setPx(Math.min(r.width / vbW, r.height / vbH));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [vbW, vbH]);

  const toSvg = useCallback((cx: number, cy: number) => {
    const el = svg.current;
    const m = el?.getScreenCTM();
    if (!el || !m) return { x: 0, y: 0 };
    const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }, []);

  const animateTo = useCallback(
    (to: T) => {
      cancelAnimationFrame(anim.current);
      if (reduced) {
        setT(to);
        return;
      }
      const from = tRef.current;
      const t0 = performance.now();
      const step = (now: number) => {
        const u = Math.min(1, (now - t0) / 650);
        const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        setT({ k: from.k + (to.k - from.k) * e, x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e });
        if (u < 1) anim.current = requestAnimationFrame(step);
      };
      anim.current = requestAnimationFrame(step);
    },
    [reduced],
  );
  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  // Bring the focused node into the free space beside the note panel.
  useEffect(() => {
    if (!focus || focus.kind === 'welcome') return;
    const id = focus.kind === 'building' ? focus.key : focus.id;
    const n = graph.byId[id];
    const el = svg.current;
    if (!n || !el) return;
    const frame = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      const panel = el.parentElement?.querySelector<HTMLElement>('[data-hud="right"], [data-hud="bottom"]');
      const pr = panel?.getBoundingClientRect();
      let cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      if (pr && panel?.dataset.hud === 'right') cx = r.left + (pr.left - r.left) / 2;
      if (pr && panel?.dataset.hud === 'bottom') cy = r.top + (pr.top - r.top) / 2 + 30;
      const d = toSvg(cx, cy);
      const k = Math.max(tRef.current.k, focus.kind === 'building' ? 1.6 : 1.25);
      animateTo({ k, x: d.x - n.x * k, y: d.y - n.y * k });
    });
    return () => cancelAnimationFrame(frame);
  }, [focus, graph, toSvg, animateTo]);

  // Wheel zoom around the cursor (non-passive, so the page does not scroll).
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = toSvg(e.clientX, e.clientY);
      const cur = tRef.current;
      const k = Math.max(0.5, Math.min(5, cur.k * Math.exp(-e.deltaY * 0.0016)));
      const gx = (p.x - cur.x) / cur.k, gy = (p.y - cur.y) / cur.k;
      cancelAnimationFrame(anim.current);
      const next = { k, x: p.x - gx * k, y: p.y - gy * k };
      tRef.current = next;
      setT(next);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [toSvg]);

  // Drag to pan, two fingers to pinch.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ moved: boolean; start: T; p0: { x: number; y: number }; d0?: number; mid?: { x: number; y: number } } | null>(null);
  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    cancelAnimationFrame(anim.current);
    const pts = [...pointers.current.values()];
    if (pts.length === 2) {
      const a = toSvg(pts[0].x, pts[0].y), b = toSvg(pts[1].x, pts[1].y);
      gesture.current = { moved: true, start: tRef.current, p0: a, d0: Math.hypot(b.x - a.x, b.y - a.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
    } else gesture.current = { moved: false, start: tRef.current, p0: toSvg(e.clientX, e.clientY) };
  };
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    const pts = [...pointers.current.values()];
    if (pts.length === 2 && g.d0 && g.mid) {
      const a = toSvg(pts[0].x, pts[0].y), b = toSvg(pts[1].x, pts[1].y);
      const k = Math.max(0.5, Math.min(5, g.start.k * (Math.hypot(b.x - a.x, b.y - a.y) / g.d0)));
      const gx = (g.mid.x - g.start.x) / g.start.k, gy = (g.mid.y - g.start.y) / g.start.k;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const next = { k, x: mid.x - gx * k, y: mid.y - gy * k };
      tRef.current = next;
      setT(next);
      return;
    }
    const p = toSvg(e.clientX, e.clientY);
    const dx = p.x - g.p0.x, dy = p.y - g.p0.y;
    if (!g.moved && Math.hypot(dx, dy) * px < 5) return;
    if (!g.moved) e.currentTarget.setPointerCapture(e.pointerId);
    g.moved = true;
    const next = { ...g.start, x: g.start.x + dx, y: g.start.y + dy };
    tRef.current = next;
    setT(next);
  };
  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) window.setTimeout(() => (gesture.current = null), 0);
  };

  const open = (n: GNode) => {
    if (gesture.current?.moved) return;
    const s = api.getState();
    if (n.kind === 'building') s.openBuilding(n.id, false);
    else s.openDistrict(n.id, false);
  };

  const focusId = focus?.kind === 'building' ? focus.key : focus?.kind === 'district' ? focus.id : null;
  const spot = hovered ?? kbd ?? focusId;
  const lit = spot ? new Set([spot, ...(graph.near[spot] ?? [])]) : null;
  const scale = t.k * px;
  const fs = (size: number) => size / scale;
  const showBuildingLabels = scale > 0.95;

  const hoverNode = hovered ? graph.byId[hovered] : null;
  const tip = (() => {
    if (!hoverNode || !svg.current) return null;
    const m = svg.current.getScreenCTM();
    const r = svg.current.parentElement?.getBoundingClientRect();
    if (!m || !r) return null;
    const p = new DOMPoint(hoverNode.x * t.k + t.x, hoverNode.y * t.k + t.y).matrixTransform(m);
    const b = hoverNode.kind === 'building' ? city.districts.flatMap((d) => d.buildings).find((x) => x.key === hoverNode.id) : null;
    const d = hoverNode.kind === 'district' ? city.districts.find((x) => x.id === hoverNode.id) : null;
    return { x: p.x - r.left, y: p.y - r.top - hoverNode.r * scale - 10, title: hoverNode.label, text: b?.lede ?? d?.summary ?? '' };
  })();

  const ring = (n: GNode) => n.r + 5 / scale;

  return (
    <div className="graph-paper absolute inset-0">
      <svg
        ref={svg}
        viewBox={`${minX} ${minY} ${vbW} ${vbH}`}
        className="absolute inset-0 size-full touch-none select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        role="group"
        aria-label={`Brain view of ${city.name}: ${city.districts.length} districts, ${city.buildingCount} buildings and the links between districts`}
      >
        <g transform={`translate(${t.x} ${t.y}) scale(${t.k})`}>
          <g aria-hidden>
            {graph.edges.map((e) => {
              const a = graph.byId[e.a], b = graph.byId[e.b];
              const on = !lit || (lit.has(e.a) && lit.has(e.b) && (e.a === spot || e.b === spot));
              if (e.kind === 'member') {
                return <line key={`${e.a}>${e.b}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={a.colour} strokeOpacity={on ? 0.45 : 0.08} strokeWidth={1.2 / scale} />;
              }
              const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
              const dx = b.x - a.x, dy = b.y - a.y;
              const cx = mx - dy * 0.12, cy = my + dx * 0.12;
              const hot = !!lit && on;
              return (
                <path
                  key={`${e.a}~${e.b}`}
                  d={`M${a.x},${a.y} Q${cx},${cy} ${b.x},${b.y}`}
                  fill="none"
                  stroke={hot ? graph.byId[spot!]?.colour ?? 'var(--gold-mark)' : 'var(--ink-faint)'}
                  strokeOpacity={hot ? 0.9 : lit ? 0.07 : 0.32}
                  strokeWidth={(hot ? 2.6 : e.mutual ? 1.6 : 1) / scale}
                  strokeDasharray={e.mutual ? undefined : `${6 / scale} ${5 / scale}`}
                />
              );
            })}
          </g>
          {city.districts.map((d) => {
            const dn = graph.byId[d.id];
            const dim = lit && !lit.has(d.id);
            return (
              <g key={d.id}>
                <g
                  role="button"
                  tabIndex={0}
                  aria-label={`District ${d.order}: ${d.name}. ${d.summary}`}
                  className="cursor-pointer outline-none"
                  opacity={dim ? 0.25 : 1}
                  onPointerEnter={() => api.getState().hover(d.id)}
                  onPointerLeave={() => api.getState().hover(null)}
                  onFocus={() => setKbd(d.id)}
                  onBlur={() => setKbd(null)}
                  onClick={() => open(dn)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      api.getState().openDistrict(d.id, false);
                    }
                  }}
                >
                  {kbd === d.id || focusId === d.id || ad === d.id ? <circle cx={dn.x} cy={dn.y} r={ring(dn)} fill="none" stroke={d.colour} strokeWidth={3 / scale} /> : null}
                  <circle cx={dn.x} cy={dn.y} r={dn.r} fill={d.colour} />
                  <text x={dn.x} y={dn.y} dy="0.35em" textAnchor="middle" fontSize={fs(12)} fontFamily="var(--font-mono)" fill="#fff" style={{ paintOrder: 'stroke', stroke: 'rgb(0 0 0 / 0.25)', strokeWidth: fs(2) }}>
                    {d.order}
                  </text>
                  <text x={dn.x} y={dn.y + dn.r + fs(18)} textAnchor="middle" fontSize={fs(14.5)} fontWeight={600} fill="var(--ink)" style={{ paintOrder: 'stroke', stroke: 'var(--canvas)', strokeWidth: fs(4), strokeLinejoin: 'round' }}>
                    {d.name}
                  </text>
                </g>
                {d.buildings.map((b) => {
                  const n = graph.byId[b.key];
                  const dimB = lit && !lit.has(b.key);
                  const active = focusId === b.key || kbd === b.key || hovered === b.key;
                  const r = Math.max(n.r, 5 / scale);
                  return (
                    <g
                      key={b.key}
                      role="button"
                      tabIndex={0}
                      aria-label={`${b.title}, in ${d.name}${read.includes(b.key) ? ', read' : ''}`}
                      className="cursor-pointer outline-none"
                      opacity={dimB ? 0.22 : 1}
                      onPointerEnter={() => api.getState().hover(b.key)}
                      onPointerLeave={() => api.getState().hover(null)}
                      onFocus={() => setKbd(b.key)}
                      onBlur={() => setKbd(null)}
                      onClick={() => open(n)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          api.getState().openBuilding(b.key, false);
                        }
                      }}
                    >
                      <circle cx={n.x} cy={n.y} r={r + 9 / scale} fill="transparent" />
                      {active ? <circle cx={n.x} cy={n.y} r={r + 4 / scale} fill="none" stroke={d.colour} strokeWidth={2.4 / scale} /> : null}
                      <circle cx={n.x} cy={n.y} r={r} fill={read.includes(b.key) ? d.colour : 'var(--surface-raised)'} stroke={d.colour} strokeWidth={2 / scale} />
                      {showBuildingLabels || active || ad === d.id || hovered === d.id ? (
                        <text x={n.x} y={n.y - r - fs(6)} textAnchor="middle" fontSize={fs(11.5)} fill="var(--ink-muted)" style={{ paintOrder: 'stroke', stroke: 'var(--canvas)', strokeWidth: fs(3.5), strokeLinejoin: 'round' }}>
                          {b.title.length > 34 ? `${b.title.slice(0, 32)}…` : b.title}
                        </text>
                      ) : null}
                    </g>
                  );
                })}
              </g>
            );
          })}
        </g>
      </svg>

      {tip ? (
        <div className="city-glass pointer-events-none absolute z-20 w-64 -translate-x-1/2 -translate-y-full rounded-2xl px-3.5 py-2.5 tg-fade-in" style={{ left: tip.x, top: tip.y }}>
          <p className="text-[13.5px] font-medium text-ink">{tip.title}</p>
          {tip.text ? <p className="mt-0.5 line-clamp-3 text-[12.5px] leading-snug text-ink-muted">{tip.text}</p> : null}
        </div>
      ) : null}

      <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex flex-col items-start gap-2 pb-[env(safe-area-inset-bottom)]">
        <Legend />
        <div className="city-glass pointer-events-auto flex items-center gap-0.5 rounded-2xl p-1">
          <GlassButton label="Zoom in" onClick={() => animateTo({ ...t, k: Math.min(5, t.k * 1.4), x: t.x - (vbW / 2 + minX - t.x) * 0.4, y: t.y - (vbH / 2 + minY - t.y) * 0.4 })}><Plus className="size-4" /></GlassButton>
          <GlassButton label="Zoom out" onClick={() => animateTo({ ...t, k: Math.max(0.5, t.k / 1.4), x: t.x + (vbW / 2 + minX - t.x) * (1 - 1 / 1.4), y: t.y + (vbH / 2 + minY - t.y) * (1 - 1 / 1.4) })}><Minus className="size-4" /></GlassButton>
          <GlassButton label="Whole map" onClick={() => animateTo({ k: 1, x: 0, y: 0 })}><Home className="size-4" /></GlassButton>
        </div>
      </div>
    </div>
  );
}

function Legend() {
  return (
    <div className="city-glass hidden rounded-2xl px-3 py-2 text-[12px] text-ink-muted sm:block">
      <p className="flex items-center gap-2"><svg width="26" height="6" aria-hidden><line x1="0" y1="3" x2="26" y2="3" stroke="var(--ink-faint)" strokeWidth="1.6" /></svg> linked both ways</p>
      <p className="mt-1 flex items-center gap-2"><svg width="26" height="6" aria-hidden><line x1="0" y1="3" x2="26" y2="3" stroke="var(--ink-faint)" strokeWidth="1" strokeDasharray="5 4" /></svg> one way</p>
      <p className="mt-1 flex items-center gap-2"><span className="inline-block size-2.5 rounded-full bg-ink-muted" aria-hidden /> read · <span className="inline-block size-2.5 rounded-full border border-ink-muted" aria-hidden /> not yet</p>
    </div>
  );
}
