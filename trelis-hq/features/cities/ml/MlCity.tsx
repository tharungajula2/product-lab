'use client';

import dynamic from 'next/dynamic';
import { CityExperience } from '../engine/CityExperience';
import type { LessonContent } from '../engine/lessons';
import { ML_META } from './meta';
import { ML_LAYOUT } from './layout';
import { mlSim } from './sim';

// three.js and the world arrive only here, lazily, on desktop with WebGL.
const World = dynamic(() => import('./world/World3D'), { ssr: false, loading: () => null });

export function MlCity({ lessons }: { lessons: Record<string, LessonContent> }) {
  return <CityExperience meta={ML_META} layout={ML_LAYOUT} sim={mlSim} lessons={lessons} World={World} />;
}
