import type { Metadata } from 'next';
import { cityData, loadCity } from '@/lib/cities/load';
import { trelisMetadata } from '@/lib/cities/metadata';

// /builds/trelis: the 3D city, or its library with ?view=read. Both are drawn by the frame in
// layout.tsx (components/city/TrelisShell.tsx); this page only names the place.
export function generateMetadata(): Metadata {
  return trelisMetadata(cityData(loadCity()));
}

export default function TrelisPage() {
  return null;
}
