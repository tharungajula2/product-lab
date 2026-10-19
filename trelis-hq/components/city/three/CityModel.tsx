'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useCity, useCityApi } from '../store';
import { buildCityParts, type AnimGroup } from './parts';
import { buildBatches, disposeBatches, materials, type Batch } from './kit';
import { env } from './env';

// The built city: every landmark and building as instanced meshes, generated from the layout.
// Hover lightens a building, selection tints it with its district colour (instance colours, no
// extra meshes). At night the windows light up and a few flicker on and off.

const WHITE = new THREE.Color('#ffffff');
const WIN_DAY = new THREE.Color('#8DA2AC');
const WIN_OFF = new THREE.Color('#27323A');
const WIN_ON = new THREE.Color('#FFD27A');

function ownerOf(id: string | null): string | null {
  if (!id) return null;
  return id.includes('/') ? id : `d:${id}`;
}

export function CityModel() {
  const api = useCityApi();
  const layout = useCity((s) => s.layout);
  const lite = useCity((s) => s.lite);

  const parts = useMemo(() => buildCityParts(layout, lite), [layout, lite]);
  const solid = useMemo(() => buildBatches(parts.solid, { shadows: !lite, raycast: true }), [parts, lite]);
  const decor = useMemo(() => buildBatches(parts.decor, { shadows: !lite, raycast: false }), [parts, lite]);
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
        if (o !== undefined && did) want.set(o, [new THREE.Color(s.byDistrict[did].colour), 0.34]);
      }
      const h = ownerOf(s.hovered);
      if (h) {
        const o = ownerIndex.get(h);
        if (o !== undefined) {
          const prev = want.get(o);
          want.set(o, prev ? [tint.copy(prev[0]).lerp(WHITE, 0.4).clone(), 0.42] : [WHITE, 0.3]);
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
  }, [api, byOwner, ownerIndex, solid]);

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
  useFrame(({ clock }) => {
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

  const idOf = (e: { object: THREE.Object3D; instanceId?: number }): string | null => {
    const b = solid.find((x) => x.mesh === e.object);
    if (!b || e.instanceId === undefined) return null;
    const o = b.owners[e.instanceId];
    const id = o >= 0 ? parts.owners[o] : null;
    if (!id) return null;
    return id.startsWith('d:') ? id.slice(2) : id;
  };

  return (
    <>
      <group
        onPointerMove={(e) => {
          e.stopPropagation();
          const id = idOf(e);
          api.getState().hover(id);
          document.body.style.cursor = id ? 'pointer' : '';
        }}
        onPointerOut={(e) => {
          const id = idOf(e);
          if (api.getState().hovered === id) {
            api.getState().hover(null);
            document.body.style.cursor = '';
          }
        }}
        onClick={(e) => {
          if (e.delta > 6) return; // a pan that ends on a building is not a tap
          e.stopPropagation();
          const id = idOf(e);
          if (!id) return;
          const s = api.getState();
          if (id.includes('/')) s.openBuilding(id);
          else s.openDistrict(id);
        }}
      >
        {solid.map((b, i) => (
          <primitive key={`s${i}`} object={b.mesh} />
        ))}
      </group>
      <group>
        {decor.map((b, i) => (
          <primitive key={`d${i}`} object={b.mesh} />
        ))}
      </group>
      {parts.anims.map((g, i) => (
        <Anim key={i} group={g} />
      ))}
    </>
  );
}

/** A small moving piece of a landmark: the Lab's spiral, the scale, boats, flags, the lighthouse beam. */
function Anim({ group }: { group: AnimGroup }) {
  const api = useCityApi();
  const inner = useRef<THREE.Group>(null);
  const batches = useMemo(() => buildBatches(group.parts, { shadows: false, raycast: false }), [group]);
  useEffect(() => () => disposeBatches(batches), [batches]);
  const glow = useMemo(() => batches.filter((b) => b.mat === 'glow'), [batches]);
  const lastN = useRef(-1);
  useFrame(({ clock }) => {
    const g = inner.current;
    if (!g) return;
    const n = env.night;
    if (n !== lastN.current) {
      lastN.current = n;
      const c = new THREE.Color();
      for (const b of glow) {
        for (let i = 0; i < b.owners.length; i++) {
          const nb = b.night!;
          c.setRGB(b.base[i * 3], b.base[i * 3 + 1], b.base[i * 3 + 2]).lerp(new THREE.Color(nb[i * 3], nb[i * 3 + 1], nb[i * 3 + 2]), n);
          b.mesh.setColorAt(i, c);
        }
        if (b.mesh.instanceColor) b.mesh.instanceColor.needsUpdate = true;
      }
    }
    if (api.getState().reducedMotion) return;
    const t = clock.elapsedTime * group.speed + group.phase;
    if (group.kind === 'spin') g.rotation.y = t;
    else if (group.kind === 'wheel') g.rotation.z = -t;
    else if (group.kind === 'rock') g.rotation.z = Math.sin(t) * group.amp;
    else if (group.kind === 'bob') {
      g.position.y = Math.sin(t) * group.amp * 2;
      g.rotation.z = Math.sin(t * 0.8) * group.amp * 0.4;
    } else if (group.kind === 'blink') g.visible = Math.sin(t * Math.PI) > -0.2;
  });
  return (
    <group position={[group.x, group.y, group.z]} rotation={[0, group.yaw, 0]}>
      <group ref={inner}>
        {batches.map((b, i) => (
          <primitive key={i} object={b.mesh} />
        ))}
      </group>
    </group>
  );
}
