import * as THREE from 'three';
import type { CityLook } from '@/lib/cities/types';

// Frame-shared values that change every frame, read by many parts of the scene without React.
export const env = {
  /** 0 = day (light theme), 1 = night (dark theme), eased between. */
  night: 0,
  /** Zoom at which the whole city fits; the camera rig keeps it current. */
  fit: 4,
  /** The look of the city on screen (set by World before the first frame). */
  look: 'classic' as CityLook,
};

type ToneKey =
  | 'ground' | 'groundEdge' | 'plaza' | 'road' | 'dash' | 'pad'
  | 'sky' | 'skyHi' | 'skyLo' | 'hemiSky' | 'hemiGround' | 'sun';

/** Day and night colours of the scenery, as a lerp pair, per city look. */
export const LOOK_TONES: Record<CityLook, Record<ToneKey, readonly [string, string]>> = {
  classic: {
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
  // Trelis green and cream: lawn-tinted ground, cream paths, a soft green-cream sky.
  garden: {
    ground: ['#E3E7D0', '#141B16'],
    groundEdge: ['#C5CCAA', '#0C120E'],
    plaza: ['#F6F3EC', '#1F2A23'],
    road: ['#DED5C1', '#2A332C'],
    dash: ['#F6F3EC', '#56625B'],
    pad: ['#FFFDF8', '#56655A'],
    sky: ['#EDF0E4', '#0D1410'],
    skyHi: ['#FAFBF5', '#18241D'],
    skyLo: ['#D7E0CA', '#060A08'],
    hemiSky: ['#FBFBEF', '#4F6A86'],
    hemiGround: ['#C9D2B0', '#18231C'],
    sun: ['#FFF3DA', '#A8BCE6'],
  },
};

const a = new THREE.Color();
const b = new THREE.Color();
export function tone(key: ToneKey, out: THREE.Color, t = env.night): THREE.Color {
  const pair = LOOK_TONES[env.look][key];
  a.set(pair[0]);
  b.set(pair[1]);
  return out.copy(a).lerp(b, t);
}
