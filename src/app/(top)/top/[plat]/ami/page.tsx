import type { Metadata } from 'next';
import { PLATS } from '@/lib/top/plats';
import TopGame from '../TopGame';

/** Ouverte depuis le lien d'un ami ; son top est dans le fragment (#…). */
export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(PLATS).map((plat) => ({ plat }));

type Props = { params: Promise<{ plat: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = PLATS[(await params).plat];
  const title = `Mon top ${p.pluriel}. Pas d’accord ?`;
  const description = 'Regarde mon classement, puis fais le tien. Deux minutes, sans compte.';
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      locale: 'fr_FR',
      siteName: 'DishRank',
      url: `/top/${p.slug}/ami`,
      images: [{ url: `/img/top-${p.slug}-og.png`, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: 'summary_large_image' },
  };
}

export default async function TopFriendPage({ params }: Props) {
  const { plat } = await params;
  return <TopGame key={plat} plat={plat} fromFriend />;
}
