import type { ComponentType } from 'react';
import type { CityLayout } from '@/lib/cities/layout';
import type { CityParts } from '../parts';
import type { Tones } from '../env';

/**
 * The 3D half of a city theme (the ground plan is lib/cities/themes/<theme>.ts). Everything the
 * world draws that differs between themes comes from here; the HUD, camera, picking, highlights,
 * labels and the render loop are shared by every theme.
 */
export interface WorldTheme {
  /** Day and night colours of ground, roads, sky and light. */
  tones: Tones;
  light: {
    /** Sun (day) and moon (night) positions. */
    sun: [number, number, number];
    moon: [number, number, number];
    /** Directional and hemisphere intensities, day and night. */
    sunI: [number, number];
    hemiI: [number, number];
  };
  /** Landmarks, buildings, trees, lamps and props as instanced parts. `full`: the high tier (every tree). */
  buildParts: (layout: CityLayout, lite: boolean, full?: boolean) => CityParts;
  /** Terrain, roads and anything else on the ground. */
  Ground: ComponentType;
  /** The theme's moving life (traffic, walkers, carts, birds). */
  Life: ComponentType;
  /** Landmark pieces drawn on their own (lettered signs, screens, sculptures), mounted with the detail. */
  Extra?: ComponentType;
  /** A painted sky and distance haze inside the scene (instead of the page's sky behind a clear canvas). */
  atmosphere?: { fog: [number, number] };
  /** The theme brings its own clouds (skip the shared low ones). */
  ownClouds?: boolean;
  /** Set false to leave out the shared night fireflies. */
  fireflies?: boolean;
}
