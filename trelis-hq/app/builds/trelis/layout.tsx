import type { ReactNode } from 'react';
import { cityData, loadCity } from '@/lib/cities/load';
import { renderWelcome } from '@/lib/cities/render';
import { TrelisShell } from '@/components/city/TrelisShell';
import 'katex/dist/katex.min.css';

// Every /builds/trelis page sits in one frame that stays mounted, so the 3D city stays warm while
// floors open beside it (components/city/TrelisShell.tsx). Only the city's plain data and the
// welcome note are here; each floor's text comes with its own page.
export default async function TrelisLayout({ children }: { children: ReactNode }) {
  const src = loadCity();
  const welcome = await renderWelcome(src);
  return (
    <TrelisShell city={cityData(src)} welcome={welcome}>
      {children}
    </TrelisShell>
  );
}
