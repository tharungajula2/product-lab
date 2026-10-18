import type { DistrictId, Lesson } from '../types';
import { arenaLesson } from './arena';
import { balanceLesson } from './balance';
import { damLesson } from './dam';
import { forgeLesson } from './forge';
import { harbourLesson } from './harbour';
import { lighthouseLesson } from './lighthouse';
import { lookoutLesson } from './lookout';
import { sortingLesson } from './sorting';
import { sourceLesson } from './source';
import { testLesson } from './test';
import { trainingLesson } from './training';
import { weatherLesson } from './weather';

/** One lesson per district, in cheatsheet format. */
export const lessons: Record<DistrictId, Lesson> = {
  source: sourceLesson,
  sorting: sortingLesson,
  lookout: lookoutLesson,
  forge: forgeLesson,
  dam: damLesson,
  training: trainingLesson,
  arena: arenaLesson,
  balance: balanceLesson,
  test: testLesson,
  lighthouse: lighthouseLesson,
  harbour: harbourLesson,
  weather: weatherLesson,
};
