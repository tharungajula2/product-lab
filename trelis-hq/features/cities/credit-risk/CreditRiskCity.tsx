'use client';

import dynamic from 'next/dynamic';
import { CityExperience } from '../engine/CityExperience';
import type { LessonContent } from '../engine/lessons';
import { CREDIT_RISK_META } from './meta';
import { CREDIT_RISK_LAYOUT } from './layout';
import { creditRiskSim } from './sim';

// three.js and the world arrive only here, lazily, on desktop with WebGL.
const World = dynamic(() => import('./world/World3D'), { ssr: false, loading: () => null });

export function CreditRiskCity({ lessons }: { lessons: Record<string, LessonContent> }) {
  return <CityExperience meta={CREDIT_RISK_META} layout={CREDIT_RISK_LAYOUT} sim={creditRiskSim} lessons={lessons} World={World} />;
}
