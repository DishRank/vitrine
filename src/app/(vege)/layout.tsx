import type { Metadata, Viewport } from 'next';
import { Outfit } from 'next/font/google';
import localFont from 'next/font/local';
import VegeAnalytics from './VegeAnalytics';
import '../globals.css';

/**
 * Racine de /vege : page STATIQUE (données dans src/data/vege-lyon.json, avis lus
 * par le navigateur), donc sans nonce ; CSP posée par le proxy, comme /dish.
 * En test : hors index et hors sitemap. À ouvrir à Google si le test passe.
 */
const outfit = Outfit({ subsets: ['latin'], display: 'swap', variable: '--font-outfit' });
const display = localFont({
  src: '../../fonts/bricolage-grotesque-latin-wdth.woff2',
  variable: '--font-display',
  weight: '200 800',
  display: 'swap',
  declarations: [{ prop: 'font-stretch', value: '75% 100%' }],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://dishrank.fr'),
  applicationName: 'DishRank',
  robots: { index: false, follow: false },
  icons: { icon: '/img/icon-v2.webp', apple: '/apple-touch-icon.png' },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, colorScheme: 'light', themeColor: '#FAF4EA' };

export default function VegeLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${outfit.variable} ${display.variable}`}>
      <body>
        {children}
        <VegeAnalytics />
      </body>
    </html>
  );
}
