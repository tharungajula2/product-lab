import type { Metadata } from 'next';
import { CityPage, cityMetadata, cityParams } from './city-page';
import 'katex/dist/katex.min.css';

export const dynamicParams = false;

export function generateStaticParams() {
  return cityParams();
}

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const { city } = await params;
  return cityMetadata(city);
}

export default async function Page({ params }: { params: Promise<{ city: string }> }) {
  const { city } = await params;
  return <CityPage cityId={city} />;
}
