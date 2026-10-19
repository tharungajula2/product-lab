import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cityData, getCityIds, loadCity, resolveCityPath } from '@/lib/cities/load';
import { renderCityNotes } from '@/lib/cities/render';
import { CityReading } from '@/components/city/reading/CityReading';
import { OpenInCity, ReadActions } from '@/components/city/reading/ReadActions';
import { CityApp } from '@/components/city/CityApp';
import { SITE_NAME } from '@/lib/site';

// Shared by /builds/<city> and /builds/<city>/<district>[/<building>]: one experience,
// opened at the place the URL names.

export function cityParams(): { city: string }[] {
  return getCityIds().map((city) => ({ city }));
}

export function deepParams(): { city: string; path: string[] }[] {
  return getCityIds().flatMap((city) => {
    const c = loadCity(city);
    return c.districts.flatMap((d) => [{ city, path: [d.id] }, ...d.buildings.map((b) => ({ city, path: [d.id, b.slug] }))]);
  });
}

function clip(s: string, n = 155) {
  if (s.length <= n) return s;
  const t = s.slice(0, n);
  return `${t.slice(0, t.lastIndexOf(' ') > 0 ? t.lastIndexOf(' ') : n)}…`;
}

export function cityMetadata(cityId: string, parts?: string[]): Metadata {
  if (!getCityIds().includes(cityId)) return { title: 'Not found' };
  const city = cityData(loadCity(cityId));
  const at = resolveCityPath(city, parts);
  if (!at) return { title: 'Not found' };
  const title = at.building
    ? `${at.building.title} · ${at.district!.name} · ${city.name}`
    : at.district
      ? `${at.district.name} · ${city.name}`
      : `${city.name}: ${city.tagline.replace(/\.$/, '')}`;
  const description = clip(at.building?.lede || at.district?.summary || city.summary);
  const url = `/builds/${cityId}${parts?.length ? `/${parts.join('/')}` : ''}`;
  const image = { url: `/builds/${cityId}/opengraph-image`, width: 1200, height: 630, alt: `${city.name}, a learning city` };
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', siteName: SITE_NAME, url, title, description, images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image.url] },
  };
}

export async function CityPage({ cityId, parts }: { cityId: string; parts?: string[] }) {
  if (!getCityIds().includes(cityId)) notFound();
  const src = loadCity(cityId);
  const city = cityData(src);
  const at = resolveCityPath(city, parts);
  if (!at) notFound();
  const notes = await renderCityNotes(src);
  const initial = at.building
    ? ({ kind: 'building', key: at.building.key } as const)
    : at.district
      ? ({ kind: 'district', id: at.district.id } as const)
      : null;
  // Reading mode is rendered here on the server; the same note nodes feed the HUD panel.
  const reading = (
    <CityReading
      city={city}
      notes={notes}
      actions={<ReadActions />}
      openIn={(key) => <OpenInCity cityId={city.id} buildingKey={key} />}
    />
  );
  return <CityApp city={city} notes={notes} initial={initial} reading={reading} />;
}
