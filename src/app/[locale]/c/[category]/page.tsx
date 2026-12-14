import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { fetchCities, fetchAllCategorySlugs } from '@/lib/supabase';
import { buildSeoMetadata } from '@/lib/seoMetadata';
import { hasChildren } from '@/lib/categoryHierarchy';
import { isIndexableWith, shownDishes } from '@/lib/indexable';
import HomePageContent from '@/components/HomePageContent';

export const revalidate = 3600;

// Aucune page pré-générée au build : chaque URL est rendue à sa première visite puis
// servie par le cache (ISR, cf. `revalidate`). Sans cette fonction, le segment
// dynamique serait rendu à chaque requête (~2 s pour Googlebot, déc. 2026).
export async function generateStaticParams() {
  return [];
}

type Props = {
  params: Promise<{ locale: string; category: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, category } = await params;
  // Accept either a real DB slug OR a hierarchy-only virtual parent
  // (e.g. european, drinks, middle-eastern) — those don't exist in the DB
  // but aggregate real children via expandCategorySlug.
  // Pas de `.catch` : une liste vide par erreur changeait une catégorie valable en
  // 404 / noindex. Une erreur répond 500, Google repasse.
  const all = await fetchAllCategorySlugs();
  if (!all.has(category) && !hasChildren(category)) return { robots: { index: false, follow: false } };

  // Page trop maigre (moins de MIN_DISHES_FOR_INDEX plats affichés) : noindex, mais
  // follow pour que le maillage interne passe. Règle partagée avec le sitemap.
  const dishes = await shownDishes(category);
  const seo = await buildSeoMetadata({ locale, category, dishes });
  if (!isIndexableWith(dishes, category)) return { ...seo, robots: { index: false, follow: true } };
  return seo;
}

export default async function CategoryPage({ params }: Props) {
  const { locale, category } = await params;
  setRequestLocale(locale);

  const [allCategorySlugs, allCities] = await Promise.all([fetchAllCategorySlugs(), fetchCities()]);
  if (!allCategorySlugs.has(category) && !hasChildren(category)) notFound();

  return (
    <HomePageContent
      locale={locale}
      category={category}
      initialQuery=""
      initialPage=""
      allCities={allCities}
    />
  );
}
