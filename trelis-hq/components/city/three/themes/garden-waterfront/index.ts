import type { WorldTheme } from '../types';
import { buildWaterfrontParts } from './kit';
import { Ground } from './Ground';
import { WaterfrontLife } from './Life';

// Theme "garden-waterfront" (Trelis): a warm golden-hour day with a low sun and long, soft shadows
// over the water; a calm blue night with lit windows, lamp pools and the lighthouse beam turning.
// `ground`, `groundEdge` tint the vertex-coloured terrain and board (white = their own colours);
// `pad` tints the board's lip.
export const gardenWaterfront: WorldTheme = {
  tones: {
    ground: ['#FFFFFF', '#3A4651'],
    groundEdge: ['#FFFFFF', '#3A4048'],
    plaza: ['#E9DDC2', '#2A2F35'],
    road: ['#FFFFFF', '#4A505A'],
    dash: ['#F6F3EC', '#56625B'],
    pad: ['#E5D9C0', '#3A3F47'],
    sky: ['#F4E3C6', '#121822'],
    skyHi: ['#FAF1E0', '#222C3C'],
    skyLo: ['#E6C59A', '#080B10'],
    hemiSky: ['#FFF1D6', '#5A6C92'],
    hemiGround: ['#B7AE7A', '#1A1F26'],
    sun: ['#FFD8A2', '#A9BDE8'],
  },
  light: { sun: [140, 82, 70], moon: [-90, 130, 60], sunI: [2.6, 0.62], hemiI: [1.35, 0.5] },
  buildParts: buildWaterfrontParts,
  Ground,
  Life: WaterfrontLife,
};
