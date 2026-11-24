'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect } from 'react';
import { usePalette } from './palette-store';
import type { SearchIndex } from './search-index';

// The palette's code downloads only the first time it opens.
const CommandPalette = dynamic(() => import('./CommandPalette'), { ssr: false });

export function PaletteHost({ index }: { index: SearchIndex }) {
  const open = usePalette((s) => s.open);
  const setOpen = usePalette((s) => s.setOpen);
  const close = useCallback(() => setOpen(false), [setOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!usePalette.getState().open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  return open ? <CommandPalette index={index} close={close} /> : null;
}
