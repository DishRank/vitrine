import type { Metadata } from 'next';
import { PLATS } from '@/lib/top/plats';
import GuessGame from './GuessGame';

/** « Devine mon top » : ouverte depuis le lien d'un ami, son top est dans le fragment. */
export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(PLATS).map((plat) => ({ plat }));

type Props = { params: Promise<{ plat: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = PLATS[(await params).plat];
  const title = `Devine mon top ${p.pluriel}`;
  const description = 'Tu crois me connaître ? Une minute, sans compte.';
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      locale: 'fr_FR',
      siteName: 'DishRank',
      url: `/top/${p.slug}/devine`,
      images: [{ url: `/img/devine-${p.slug}-og.png`, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: 'summary_large_image' },
  };
}

export default async function GuessPage({ params }: Props) {
  const { plat } = await params;
  return <GuessGame key={plat} plat={plat} />;
}
