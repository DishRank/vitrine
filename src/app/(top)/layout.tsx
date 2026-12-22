import type { Metadata, Viewport } from 'next';
import { Outfit } from 'next/font/google';
import localFont from 'next/font/local';
import TopAnalytics from './TopAnalytics';
import '../globals.css';

/**
 * Racine de /top/<plat> (« C'est quoi, ton top burgers ? ») et de /duel (« Le
 * duel du jour »). Pages de TEST (déc. 2026) : FR seulement, hors index, hors
 * sitemap, sans lien depuis le site.
 * Hors de [locale] comme /s et /g, mais STATIQUE : aucune donnée serveur, donc
 * pas de nonce (CSP statique posée par le proxy, comme /dish).
 */
const outfit = Outfit({ subsets: ['latin'], display: 'swap', variable: '--font-outfit' });
const display = localFont({
  src: '../../fonts/bricolage-grotesque-latin-wdth.woff2',
  variable: '--font-display',
  weight: '200 800',
  display: 'swap',
  declarations: [{ prop: 'font-stretch', value: '75% 100%' }],
});
// Même police, instance condensée figée : seulement pour l'image à partager.
const image = localFont({
  src: '../../fonts/bricolage-condensed-extrabold.woff2',
  variable: '--font-image',
  weight: '800',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL('https://dishrank.fr'),
  applicationName: 'DishRank',
  robots: { index: false, follow: false },
  icons: { icon: '/img/icon-v2.webp', apple: '/apple-touch-icon.png' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light',
  themeColor: '#E9A92B',
};

export default function TopLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${outfit.variable} ${display.variable} ${image.variable}`}>
      <body>
        {children}
        <TopAnalytics />
      </body>
    </html>
  );
}
