'use client';

import { ThemeProvider as NextThemes } from 'next-themes';

export const THEME_STORAGE_KEY = 'tg-theme';

/** Class on <html>, follows the system by default, no flash (next-themes injects a blocking script). */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemes attribute="class" defaultTheme="system" enableSystem storageKey={THEME_STORAGE_KEY} disableTransitionOnChange>
      {children}
    </NextThemes>
  );
}
