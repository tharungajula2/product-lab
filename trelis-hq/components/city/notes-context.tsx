'use client';

import { createContext, useContext, type ReactNode } from 'react';

// What the server rendered for the HUD: the welcome note, and the floor page the address bar is on
// (the floor's own page, shown in the panel). Floors load one at a time, as their pages.
export interface CityNotesValue {
  welcome: ReactNode;
  floor: { key: string; node: ReactNode } | null;
}

export const CityNotesContext = createContext<CityNotesValue>({ welcome: null, floor: null });

export const useCityNotes = () => useContext(CityNotesContext);
