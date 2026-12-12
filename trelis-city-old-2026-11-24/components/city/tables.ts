'use client';

import { useEffect, type RefObject } from 'react';

// Tables in a Trelis floor become stacked label / value cards when the reading column is narrow
// (CSS in globals.css, `.floor-tables`). Each cell needs its column's header as a label: set
// here from the rendered table, so the notes renderer stays untouched.

export function labelTables(root: HTMLElement | null) {
  if (!root) return;
  root.querySelectorAll('table').forEach((table) => {
    if (table.dataset.stack !== undefined) return;
    const heads = Array.from(table.querySelectorAll('thead th')).map((th) => (th.textContent ?? '').trim());
    if (heads.length < 2) return;
    table.querySelectorAll('tbody tr').forEach((tr) => {
      Array.from(tr.children).forEach((td, i) => {
        if (td instanceof HTMLElement && heads[i]) td.dataset.label = heads[i];
      });
    });
    table.dataset.stack = '';
  });
}

/** Labels the tables under `ref` whenever `dep` (the floor shown) changes. */
export function useStackedTables(ref: RefObject<HTMLElement | null>, dep: unknown) {
  useEffect(() => {
    labelTables(ref.current);
    const id = requestAnimationFrame(() => labelTables(ref.current));
    return () => cancelAnimationFrame(id);
  }, [ref, dep]);
}
