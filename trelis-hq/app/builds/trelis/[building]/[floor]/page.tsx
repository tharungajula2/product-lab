import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cityData, loadCity } from '@/lib/cities/load';
import { trelisMetadata } from '@/lib/cities/metadata';
import { renderFloor } from '@/lib/cities/render';
import { findFloor } from '@/lib/cities/nav';
import { FloorFrame } from '@/components/city/FloorFrame';

// /builds/trelis/<building>/<floor>: one floor, one page. It is also what the HUD shows beside the
// city (FloorFrame decides), so the panel and the full page render the same note, loaded one at a time.
export const dynamicParams = false;

export function generateStaticParams() {
  return cityData(loadCity()).districts.flatMap((d) =>
    [...d.buildings, ...(d.cheatsheet ? [d.cheatsheet] : [])].map((b) => ({ building: d.id, floor: b.slug })),
  );
}

export async function generateMetadata({ params }: { params: Promise<{ building: string; floor: string }> }): Promise<Metadata> {
  const { building, floor } = await params;
  const city = cityData(loadCity());
  const at = findFloor(city, building, floor);
  if (!at) return { title: 'Not found' };
  return trelisMetadata(city, {
    path: at.floor.key,
    title: `${at.floor.title} · ${at.district.name} · ${city.name}`,
    description: at.floor.lede || at.district.summary,
  });
}

export default async function FloorPage({ params }: { params: Promise<{ building: string; floor: string }> }) {
  const { building, floor } = await params;
  const src = loadCity();
  const at = findFloor(cityData(src), building, floor);
  if (!at) notFound();
  const content = await renderFloor(src, at.floor.key);
  return (
    <FloorFrame building={building} floor={floor}>
      {content}
    </FloorFrame>
  );
}
