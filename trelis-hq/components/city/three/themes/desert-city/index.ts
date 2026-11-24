import type { WorldTheme } from '../types';
import { buildDesertParts } from './kit';
import { Ground } from './Ground';
import { Traffic } from './Traffic';

// Theme "desert-city" (Mizan): a warm Gulf day on a round sand plate, a cool night.
export const desertCity: WorldTheme = {
  tones: {
    ground: ['#ECE5D4', '#18201B'],
    groundEdge: ['#D6CBB2', '#0F1512'],
    plaza: ['#F4EEE1', '#222B25'],
    road: ['#D2C8B3', '#29332D'],
    dash: ['#F7F2E6', '#56625B'],
    pad: ['#FFFFFF', '#59665E'],
    sky: ['#F1ECE0', '#0E1512'],
    skyHi: ['#FBF8F1', '#1B2620'],
    skyLo: ['#E1D9C6', '#070B09'],
    hemiSky: ['#FFF9EE', '#51658A'],
    hemiGround: ['#D8CBAF', '#1A231F'],
    sun: ['#FFF0D6', '#A8BCE6'],
  },
  light: { sun: [90, 150, 70], moon: [-80, 140, 40], sunI: [2.35, 0.7], hemiI: [1.6, 0.55] },
  buildParts: buildDesertParts,
  Ground,
  Life: Traffic,
};
