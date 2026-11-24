'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useCity, useCityApi } from '../store';
import type { AnimGroup } from './parts';
import { worldTheme } from './themes';
import { buildBatches, disposeBatches, materials, type Batch } from './kit';
import { env } from './env';

// The built city: every landmark and building as instanced meshes, generated from the layout.
// Hover lightens a building, selection tints it with its district colour (instance colours, no
// extra meshes). At night the windows light up and a few flicker on and off.
// Pointer picking runs against one instanced mesh of invisible hit-boxes (one per building or
// landmark), never against the detailed parts. All moving landmark pieces share one set of
// instanced meshes whose matrices are updated per frame.

const WHITE = new THREE.Color('#ffffff');
const WIN_DAY = new THREE.Color('#8DA2AC');
const WIN_OFF = new THREE.Color('#27323A');
const WIN_ON = new THREE.Color('#FFD27A');

function ownerOf(id: string | null): string | null {
  if (!id) return null;
  return id.includes('/') ? id : `d:${id}`;
}

export function CityModel({ detail = true }: { detail?: boolean }) {
  const api = useCityApi();
  const layout = useCity((s) => s.layout);
  const lite = useCity((s) => s.lite);
  const full = useCity((s) => s.quality === 'high');

  const parts = useMemo(() => worldTheme(layout.theme).buildParts(layout, lite, full), [layout, lite, full]);
  const solid = useMemo(() => buildBatches(parts.solid, { shadows: !lite, raycast: false }), [parts, lite]);
  // The district detail (trees, furniture, props) arrives a moment after the land and the landmarks.
  const decor = useMemo(() => (detail ? buildBatches(parts.decor, { shadows: !lite, raycast: false }) : []), [parts, lite, detail]);
  useEffect(
    () => () => {
      disposeBatches(solid);
      disposeBatches(decor);
    },
    [solid, decor],
  );

  const ownerIndex = useMemo(() => new Map(parts.owners.map((o, i) => [o, i])), [parts]);
  // owner → instances to tint (glow parts keep their own colours)
  const byOwner = useMemo(() => {
    const m: [number, number][][] = parts.owners.map(() => []);
    solid.forEach((b, bi) => {
      if (b.mat === 'glow') return;
      b.owners.forEach((o, i) => {
        if (o >= 0) m[o].push([bi, i]);
      });
    });
    return m;
  }, [parts, solid]);

  // Owners of each district whose buildings are the floors of its landmark (Trelis): the whole
  // tower lights up when the building is hovered or open.
  const towerOwners = useMemo(() => {
    const m = new Map<string, number[]>();
    parts.owners.forEach((o, i) => {
      const b = o.startsWith('d:') ? null : layout.buildings[o];
      const did = o.startsWith('d:') ? o.slice(2) : b?.districtId;
      if (!did || !layout.districts[did]?.tower) return;
      const list = m.get(did);
      if (list) list.push(i);
      else m.set(did, [i]);
    });
    return m;
  }, [parts, layout]);

  // Highlights: repaint only the owners that change.
  useEffect(() => {
    const painted = new Set<number>();
    const tmp = new THREE.Color();
    const tint = new THREE.Color();
    const paintOwner = (o: number, colour: THREE.Color | null, k: number) => {
      for (const [bi, i] of byOwner[o] ?? []) {
        const b = solid[bi];
        tmp.setRGB(b.base[i * 3], b.base[i * 3 + 1], b.base[i * 3 + 2]);
        if (colour) tmp.lerp(colour, k);
        b.mesh.setColorAt(i, tmp);
        if (b.mesh.instanceColor) b.mesh.instanceColor.needsUpdate = true;
      }
    };
    const paint = () => {
      const s = api.getState();
      const want = new Map<number, [THREE.Color, number]>();
      const f = s.focus;
      const focusId = f?.kind === 'building' ? f.key : f?.kind === 'district' ? `d:${f.id}` : null;
      if (focusId) {
        const o = ownerIndex.get(focusId);
        const did = focusId.startsWith('d:') ? focusId.slice(2) : s.byKey[focusId]?.districtId;
        if (did) {
          const colour = new THREE.Color(s.byDistrict[did].colour);
          // A tower: lightly tinted as a whole, the open floor strongly.
          for (const t of towerOwners.get(did) ?? []) want.set(t, [colour, focusId.startsWith('d:') ? 0.3 : 0.12]);
          if (o !== undefined) want.set(o, [colour, focusId.startsWith('d:') ? 0.34 : 0.5]);
        }
      }
      const h = ownerOf(s.hovered);
      if (h) {
        const hd = h.startsWith('d:') ? h.slice(2) : null;
        const list = hd && towerOwners.has(hd) ? towerOwners.get(hd)! : [ownerIndex.get(h)].filter((x): x is number => x !== undefined);
        for (const o of list) {
          const prev = want.get(o);
          want.set(o, prev ? [tint.copy(prev[0]).lerp(WHITE, 0.4).clone(), Math.max(prev[1], 0.42)] : [WHITE, 0.3]);
        }
      }
      for (const o of painted) if (!want.has(o)) paintOwner(o, null, 0);
      painted.clear();
      for (const [o, [c, k]] of want) {
        paintOwner(o, c, k);
        painted.add(o);
      }
    };
    paint();
    return api.subscribe((s, p) => {
      if (s.focus !== p.focus || s.hovered !== p.hovered) paint();
    });
  }, [api, byOwner, ownerIndex, solid, towerOwners]);

  // Window candidates for the night flicker.
  const flicker = useMemo(() => {
    const list: [Batch, number][] = [];
    const c = new THREE.Color();
    for (const b of solid) {
      if (b.mat !== 'glow') continue;
      for (let i = 0; i < b.owners.length; i++) {
        c.setRGB(b.base[i * 3], b.base[i * 3 + 1], b.base[i * 3 + 2]);
        if (Math.abs(c.r - WIN_DAY.r) + Math.abs(c.g - WIN_DAY.g) + Math.abs(c.b - WIN_DAY.b) < 0.01) list.push([b, i]);
      }
    }
    return list;
  }, [solid]);

  const lastN = useRef(-1);
  const nextFlick = useRef(0);
  const glowBatches = useMemo(() => [...solid, ...decor].filter((b) => b.mat === 'glow'), [solid, decor]);
  const detailBatches = useMemo(() => [...solid, ...decor].filter((b) => b.lod), [solid, decor]);
  useEffect(() => {
    lastN.current = -1;
  }, [glowBatches]);
  useFrame(({ clock, camera }) => {
    // Level of detail: fine props only once the camera is close enough to see them.
    const near = (camera as THREE.OrthographicCamera).zoom / env.fit > 1.55;
    for (const b of detailBatches) b.mesh.visible = near;
    const n = env.night;
    const beam = materials().beam as THREE.MeshBasicMaterial;
    beam.opacity = 0.16 * n;
    if (n !== lastN.current) {
      lastN.current = n;
      const c = new THREE.Color();
      for (const b of glowBatches) {
        const nb = b.night!;
        for (let i = 0; i < b.owners.length; i++) {
          c.setRGB(
            b.base[i * 3] + (nb[i * 3] - b.base[i * 3]) * n,
            b.base[i * 3 + 1] + (nb[i * 3 + 1] - b.base[i * 3 + 1]) * n,
            b.base[i * 3 + 2] + (nb[i * 3 + 2] - b.base[i * 3 + 2]) * n,
          );
          b.mesh.setColorAt(i, c);
        }
        if (b.mesh.instanceColor) b.mesh.instanceColor.needsUpdate = true;
      }
    }
    // A few windows switch on or off now and then: the city is lived in.
    if (n > 0.6 && flicker.length && clock.elapsedTime > nextFlick.current && !api.getState().reducedMotion) {
      nextFlick.current = clock.elapsedTime + 0.5;
      for (let k = 0; k < 3; k++) {
        const [b, i] = flicker[Math.floor(Math.random() * flicker.length)];
        const nb = b.night!;
        const off = Math.abs(nb[i * 3] - WIN_OFF.r) < 0.02;
        const to = off ? WIN_ON : WIN_OFF;
        nb[i * 3] = to.r;
        nb[i * 3 + 1] = to.g;
        nb[i * 3 + 2] = to.b;
        const c = new THREE.Color().setRGB(b.base[i * 3], b.base[i * 3 + 1], b.base[i * 3 + 2]).lerp(to, n);
        b.mesh.setColorAt(i, c);
        if (b.mesh.instanceColor) b.mesh.instanceColor.needsUpdate = true;
      }
    }
  });

  // One simple box per clickable thing: what the pointer is tested against.
  const hits = useMemo(() => {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    const mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, transparent: true, opacity: 0 });
    const own = layout.hits;
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, own ? own.length : parts.owners.length));
    const dummy = new THREE.Object3D();
    const ids: string[] = [];
    if (own) {
      mesh.count = own.length;
      own.forEach((h, i) => {
        dummy.position.set(h.x, h.y, h.z);
        dummy.rotation.set(0, h.rot, 0);
        dummy.scale.set(h.w, h.h, h.d);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        ids.push(h.owner);
      });
      mesh.computeBoundingSphere();
      return { mesh, geo, mat, ids };
    }
    parts.owners.forEach((o, i) => {
      if (o.startsWith('d:')) {
        const d = layout.districts[o.slice(2)];
        const w = d.landmark.r * 2.6;
        dummy.position.set(d.x, d.y, d.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(w, d.landmark.h, w);
      } else {
        const b = layout.buildings[o];
        dummy.position.set(b.x, b.y, b.z);
        dummy.rotation.set(0, b.rot, 0);
        // A floor is picked through its building (its own hit-box is empty).
        if (b.pick === false) dummy.scale.set(0, 0, 0);
        else dummy.scale.set(b.w + 0.6, b.h + 2.2, b.d + 0.6);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      ids.push(o);
    });
    mesh.computeBoundingSphere();
    return { mesh, geo, mat, ids };
  }, [parts, layout]);
  useEffect(
    () => () => {
      hits.mesh.dispose();
      hits.geo.dispose();
      hits.mat.dispose();
    },
    [hits],
  );

  const idOf = (e: { instanceId?: number }): string | null => {
    if (e.instanceId === undefined) return null;
    const id = hits.ids[e.instanceId];
    if (!id) return null;
    return id.startsWith('d:') ? id.slice(2) : id;
  };

  return (
    <>
      <primitive
        object={hits.mesh}
        onPointerMove={(e: { stopPropagation: () => void; instanceId?: number }) => {
          e.stopPropagation();
          const id = idOf(e);
          api.getState().hover(id);
          document.body.style.cursor = id ? 'pointer' : '';
        }}
        onPointerOut={(e: { instanceId?: number }) => {
          const id = idOf(e);
          if (api.getState().hovered === id) {
            api.getState().hover(null);
            document.body.style.cursor = '';
          }
        }}
        onClick={(e: { delta: number; stopPropagation: () => void; instanceId?: number }) => {
          if (e.delta > 6) return; // a drag that ends on a building is not a tap
          e.stopPropagation();
          const id = idOf(e);
          if (!id) return;
          const s = api.getState();
          if (id.includes('/')) s.openBuilding(id);
          else s.openDistrict(id);
        }}
      />
      <group>
        {solid.map((b, i) => (
          <primitive key={`s${i}`} object={b.mesh} />
        ))}
      </group>
      <group>
        {decor.map((b, i) => (
          <primitive key={`d${i}`} object={b.mesh} />
        ))}
      </group>
      <AnimSet groups={parts.anims} />
    </>
  );
}

/**
 * The moving pieces of the landmarks (the Lab's spiral, the scale, boats, flags, the lighthouse
 * beam, clock hands, blinking lights) in one shared set of instanced meshes: each instance keeps
 * its local matrix and the index of its group, and the group transform is applied per frame.
 */
function AnimSet({ groups }: { groups: AnimGroup[] }) {
  const api = useCityApi();
  const batches = useMemo(() => {
    // The owner slot carries the group index for these parts.
    const all = groups.flatMap((g, gi) => g.parts.map((p) => ({ ...p, o: gi })));
    const b = buildBatches(all, { shadows: false, raycast: false });
    for (const x of b) {
      x.mesh.frustumCulled = false;
      x.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    }
    return b;
  }, [groups]);
  const local = useMemo(
    () =>
      batches.map((b) =>
        Array.from({ length: b.owners.length }, (_, i) => {
          const m = new THREE.Matrix4();
          b.mesh.getMatrixAt(i, m);
          return m;
        }),
      ),
    [batches],
  );
  useEffect(() => () => disposeBatches(batches), [batches]);
  const glow = useMemo(() => batches.filter((b) => b.mat === 'glow'), [batches]);
  const tmp = useMemo(
    () => ({
      g: groups.map(() => new THREE.Matrix4()),
      m: new THREE.Matrix4(),
      o: new THREE.Object3D(),
      inner: new THREE.Object3D(),
      zero: new THREE.Matrix4().makeScale(0, 0, 0),
      hidden: groups.map(() => false),
    }),
    [groups],
  );
  const lastN = useRef(-1);
  const lastT = useRef(-1);
  useFrame(({ clock }) => {
    const n = env.night;
    if (n !== lastN.current) {
      lastN.current = n;
      const c = new THREE.Color();
      const d = new THREE.Color();
      for (const b of glow) {
        const nb = b.night!;
        for (let i = 0; i < b.owners.length; i++) {
          c.setRGB(b.base[i * 3], b.base[i * 3 + 1], b.base[i * 3 + 2]).lerp(d.setRGB(nb[i * 3], nb[i * 3 + 1], nb[i * 3 + 2]), n);
          b.mesh.setColorAt(i, c);
        }
        if (b.mesh.instanceColor) b.mesh.instanceColor.needsUpdate = true;
      }
    }
    const reduced = api.getState().reducedMotion;
    const now = reduced ? 0 : clock.elapsedTime;
    if (now === lastT.current) return;
    lastT.current = now;
    const { o, inner } = tmp;
    groups.forEach((g, gi) => {
      const t = now * g.speed + g.phase;
      o.position.set(g.x, g.y, g.z);
      o.rotation.set(0, g.yaw, 0);
      o.updateMatrix();
      inner.position.set(0, 0, 0);
      inner.rotation.set(0, 0, 0);
      if (!reduced) {
        if (g.kind === 'spin') inner.rotation.y = t;
        else if (g.kind === 'wheel') inner.rotation.z = -t;
        else if (g.kind === 'rock') inner.rotation.z = Math.sin(t) * g.amp;
        else if (g.kind === 'bob') {
          inner.position.y = Math.sin(t) * g.amp * 2;
          inner.rotation.z = Math.sin(t * 0.8) * g.amp * 0.4;
        }
      }
      inner.updateMatrix();
      tmp.g[gi].multiplyMatrices(o.matrix, inner.matrix);
      tmp.hidden[gi] = g.kind === 'blink' && !reduced && Math.sin(t * Math.PI) <= -0.2;
    });
    batches.forEach((b, bi) => {
      for (let i = 0; i < b.owners.length; i++) {
        const gi = b.owners[i];
        b.mesh.setMatrixAt(i, tmp.hidden[gi] ? tmp.zero : tmp.m.multiplyMatrices(tmp.g[gi], local[bi][i]));
      }
      b.mesh.instanceMatrix.needsUpdate = true;
    });
  });
  return (
    <>
      {batches.map((b, i) => (
        <primitive key={i} object={b.mesh} />
      ))}
    </>
  );
}
