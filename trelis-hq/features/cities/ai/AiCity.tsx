'use client';

import dynamic from 'next/dynamic';
import { CityExperience } from '../engine/CityExperience';
import type { LessonContent } from '../engine/lessons';
import { AI_META } from './meta';
import { AI_LAYOUT } from './layout';
import { aiSim } from './sim';

// three.js and the world arrive only here, lazily, on desktop with WebGL.
const World = dynamic(() => import('./world/World3D'), { ssr: false, loading: () => null });

export function AiCity({ lessons }: { lessons: Record<string, LessonContent> }) {
  return <CityExperience meta={AI_META} layout={AI_LAYOUT} sim={aiSim} lessons={lessons} World={World} />;
}
