import type { Metadata } from 'next';
import { CityPage, cityMetadata, deepParams } from '../city-page';
import 'katex/dist/katex.min.css';

// Deep links: /builds/<city>/<district> and /builds/<city>/<district>/<building>.
export const dynamicParams = false;

export function generateStaticParams() {
  return deepParams();
}

export async function generateMetadata({ params }: { params: Promise<{ city: string; path: string[] }> }): Promise<Metadata> {
  const { city, path } = await params;
  return cityMetadata(city, path);
}

export default async function Page({ params }: { params: Promise<{ city: string; path: string[] }> }) {
  const { city, path } = await params;
  return <CityPage cityId={city} parts={path} />;
}
