import type { Quality } from './store';

// The render quality tier. Every device starts on MEDIUM (Save-Data asks for LOW). The world then
// measures itself (components/city/three/World.tsx): if the first 3 seconds run above 55 fps it
// promotes to HIGH; whenever 2 seconds run under 45 fps it drops one tier.
//   high   sharper shadows (2048 map), bloom, every tree, pixel ratio up to 1.75 (desktop)
//   medium shadows on a 1024 map, no bloom, core trees, pixel ratio up to 1.5
//   low    contact shadows only, core trees, fewer windows, no clouds, pixel ratio 1
// `?quality=high|medium|low` forces a tier and turns the measuring off (for testing).

interface NavigatorHints {
  connection?: { saveData?: boolean };
}

/** The tier forced by `?quality=`, or null. */
export function forcedQuality(): Quality | null {
  try {
    const asked = new URLSearchParams(window.location.search).get('quality');
    return asked === 'high' || asked === 'medium' || asked === 'low' ? asked : null;
  } catch {
    return null;
  }
}

export function detectQuality(): Quality {
  try {
    const forced = forcedQuality();
    if (forced) return forced;
    const nav = navigator as Navigator & NavigatorHints;
    if (nav.connection?.saveData) return 'low';
    return 'medium';
  } catch {
    return 'medium';
  }
}

/** One step down, or null at the bottom. */
export function lowerQuality(q: Quality): Quality | null {
  return q === 'high' ? 'medium' : q === 'medium' ? 'low' : null;
}
