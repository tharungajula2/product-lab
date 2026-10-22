import type { Quality } from './store';

// The render quality tier, picked once from what the device says about itself (no benchmark):
//   high   desktop-class: soft sun shadows, bloom, the full city
//   medium phones with headroom and smaller laptops: cheaper shadows, no bloom
//   low    everything else: contact shadows only, fewer props, pixel ratio 1
// The world then watches its own frame rate and steps down a tier if it stays slow
// (components/city/three/World.tsx). `?quality=high|medium|low` forces a tier (for testing).

interface NavigatorHints {
  deviceMemory?: number;
  hardwareConcurrency?: number;
  connection?: { saveData?: boolean };
}

export function detectQuality(): Quality {
  try {
    const asked = new URLSearchParams(window.location.search).get('quality');
    if (asked === 'high' || asked === 'medium' || asked === 'low') return asked;
    const nav = navigator as Navigator & NavigatorHints;
    const mobile = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
    const mem = nav.deviceMemory ?? 8;
    const cores = nav.hardwareConcurrency ?? 8;
    if (nav.connection?.saveData) return 'low';
    if (mobile) return mem >= 6 && cores >= 8 ? 'medium' : 'low';
    if (mem <= 4 || cores <= 4) return 'medium';
    return 'high';
  } catch {
    return 'medium';
  }
}

/** One step down, or null at the bottom. */
export function lowerQuality(q: Quality): Quality | null {
  return q === 'high' ? 'medium' : q === 'medium' ? 'low' : null;
}
