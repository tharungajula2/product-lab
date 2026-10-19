'use client';

import { createContext, useContext, type ReactNode } from 'react';

// Server-rendered notes handed to the client city: the welcome, each building and district intros.
export interface CityNotesValue {
  welcome: ReactNode;
  buildings: Record<string, ReactNode>;
  intros: Record<string, ReactNode>;
}

export const CityNotesContext = createContext<CityNotesValue>({ welcome: null, buildings: {}, intros: {} });

export const useCityNotes = () => useContext(CityNotesContext);
