'use client';

import { createContext, useContext } from 'react';
import type { CityData } from '@/lib/cities/types';
import type { TrelisRoute } from '@/lib/cities/nav';

// Shared by the Trelis frame (TrelisShell), the city and the pages inside it.
export interface ShellValue {
  city: CityData;
  /** The 3D city (or its library) is showing; floor pages render into the HUD. */
  inCity: boolean;
  route: TrelisRoute;
  /** Leave the city for the full page of what the address bar names (call before navigating there). */
  exitCity: () => void;
}

export const ShellContext = createContext<ShellValue | null>(null);

export const useTrelisShell = () => useContext(ShellContext);
