import { notFound } from 'next/navigation';
import { resolveRestaurantPage } from '@/lib/restaurantPage';

/**
 * Garde 404 de la fiche restaurant : une fiche inexistante répond un vrai 404 (et non
 * 200 + noindex), une panne de la base un vrai 500 que Google repassera. Détails :
 * lib/restaurantPage.
 *
 * Plus de `loading.tsx` (déc. 2026) : son <Suspense> laissait, même dans le HTML mis
 * en cache, « Chargement du restaurant… » à la place du contenu, renvoyé dans un bloc
 * caché remplacé par un script. Les robots qui ne lancent pas le JS (assistants IA,
 * aperçus de liens) ne voyaient pas la fiche. Servie par le cache (ISR), elle arrive
 * maintenant en quelques centaines de ms : l'écran d'attente ne servait plus.
 */
export default async function RestaurantLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string; city: string; restoSlug: string }>;
}) {
  const { city, restoSlug } = await params;
  if (!(await resolveRestaurantPage(city, restoSlug))) notFound();
  return children;
}
