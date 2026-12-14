import { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { fetchCities } from '@/lib/supabase';
import { buildSeoMetadata } from '@/lib/seoMetadata';
import HomePageContent from '@/components/HomePageContent';

// ISR: cache pages for 1 hour, serve stale while revalidating
export const revalidate = 3600;

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return buildSeoMetadata({ locale });
}

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  let allCities: string[] = [];
  try {
    allCities = await fetchCities();
  } catch {}

  return (
    <HomePageContent
      locale={locale}
      initialQuery=""
      initialPage=""
      allCities={allCities}
    />
  );
}
