import type { Metadata } from 'next';
import { PLATS } from '@/lib/top/plats';
import TopGame from './TopGame';

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(PLATS).map((plat) => ({ plat }));

type Props = { params: Promise<{ plat: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = PLATS[(await params).plat];
  const title = `C’est quoi, ton top ${p.pluriel} ?`;
  const description = 'Quelques duels, et tu as ton classement à envoyer à tes potes. Sans compte.';
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      locale: 'fr_FR',
      siteName: 'DishRank',
      url: `/top/${p.slug}`,
      images: [{ url: `/img/top-${p.slug}-og.png`, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: 'summary_large_image' },
  };
}

export default async function TopPage({ params }: Props) {
  const { plat } = await params;
  return <TopGame key={plat} plat={plat} fromFriend={false} />;
}
