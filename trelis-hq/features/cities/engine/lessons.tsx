'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { LessonSummary } from './types';

/** A lesson as the client gets it: the summary plus markdown already rendered on the server. */
export interface LessonContent {
  summary: LessonSummary;
  surface: ReactNode;
  deeper: ReactNode;
}

export const LessonsContext = createContext<Record<string, LessonContent>>({});

export const useLessons = () => useContext(LessonsContext);
export const useLesson = (id: string | null): LessonContent | undefined => {
  const all = useContext(LessonsContext);
  return id ? all[id] : undefined;
};
