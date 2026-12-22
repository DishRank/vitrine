import type { Metadata } from 'next';
import DuelDuJour from './DuelDuJour';

/**
 * « Le duel du jour » : page statique, le duel est lu par le navigateur. Le lien
 * ne porte pas de date : partagé hier, il ouvre le duel d'aujourd'hui. Titre et
 * image restent donc génériques.
 */
const title = 'Le duel du jour';
const description = 'Une question par jour entre deux plats. Tu votes, tu vois ce que les autres ont choisi. Sans compte.';

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    title,
    description,
    type: 'website',
    locale: 'fr_FR',
    siteName: 'DishRank',
    url: '/duel',
    images: [{ url: '/img/duel-og.png', width: 1200, height: 630, alt: title }],
  },
  twitter: { card: 'summary_large_image' },
};

export default function DuelPage() {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return (
    <>
      {base && <link rel="preconnect" href={base} crossOrigin="anonymous" />}
      <DuelDuJour />
    </>
  );
}
