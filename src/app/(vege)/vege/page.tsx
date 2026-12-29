import type { Metadata } from 'next';
import Vege from './Vege';

const title = 'Végé à Lyon, sans salade triste';
const description = 'Les plats végé des restos de Lyon où tes amis mangent aussi ce qu’ils veulent. Avec les prix.';
export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: 'website', locale: 'fr_FR', siteName: 'DishRank', url: '/vege' },
};

export default function Page() {
  return <Vege />;
}
