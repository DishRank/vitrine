import SiteAnalytics from '@/components/SiteAnalytics';
import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { headers } from 'next/headers';
import FlagPolyfill from '@/components/FlagPolyfill';
import '../globals.css';

// Applique la préférence de thème (localStorage) AVANT le paint → pas de flash.
// Classe `.dark` / `.light` sur <html> ; SANS préférence = thème SYSTÈME (le
// média-requête `prefers-color-scheme` de globals.css prend le relais).
// On synchronise aussi `color-scheme` sur <html> pour que l'UA rende nativement
// dans le bon schéma (fond du canvas, ascenseurs, champs) : sans préférence on
// déclare `light dark` → l'UA suit l'OS ; avec préférence on la fige.
const THEME_INIT = `try{var e=document.documentElement,t=localStorage.getItem('dr-pro-theme');if(t==='dark'){e.classList.add('dark');e.style.colorScheme='dark';}else if(t==='light'){e.classList.add('light');e.style.colorScheme='light';}else{e.style.colorScheme='light dark';}}catch(_){}`;

/**
 * Layout racine de la zone /pro (espace restaurateur).
 *
 * /pro vit HORS de [locale] (D1 du plan espace-pro-web) : URLs propres sans
 * préfixe de langue, FR-only au lancement, jamais indexé. Comme les autres
 * zones hors-locale (/join, /menu), ce segment rend son propre <html> — il n'y
 * a pas de root layout global.
 *
 * `force-dynamic` : les pages /pro reçoivent un nonce CSP par requête via le
 * proxy (strict-dynamic) — un prerender statique aurait des scripts non-noncés
 * jamais hydratés (cf. la leçon /auth/confirm dans proxy.ts).
 */
export const dynamic = 'force-dynamic';

// Inter : dessinée pour les interfaces denses, très lisible aux petites tailles
// (l'espace pro est une « app » de gestion, pas une page vitrine) — plus
// pratique que la police géométrique Outfit du site. Scopée à /pro : c'est le
// SEUL segment qui définit --font-inter (cf. font-family de body dans
// globals.css, qui retombe sur --font-outfit ailleurs).
const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' });

export const metadata: Metadata = {
  title: { default: 'Espace restaurateur — DishRank', template: '%s — DishRank Pro' },
  description: 'Gérez votre établissement sur DishRank : fiche, menu, avis et statistiques.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  // La barre d'adresse garde la couleur de marque…
  themeColor: '#C2452D',
  // …mais on déclare le support des deux schémas → l'UA suit l'OS dès le rendu
  // serveur (avant le script d'init), et bascule le rendu natif en dark si l'OS
  // est en dark. Le script d'init la fige ensuite si une préférence existe.
  colorScheme: 'light dark',
};

export default async function ProLayout({ children }: { children: React.ReactNode }) {
  // Nonce CSP posé par le proxy (strict-dynamic) — requis pour le script inline.
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    // suppressHydrationWarning : le script d'init modifie la classe de <html>
    // (thème) avant l'hydratation et le navigateur retire l'attribut nonce du
    // DOM → mismatch attendu server/client, à ne pas signaler.
    <html lang="fr" className={inter.variable} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body className="min-h-screen bg-[var(--bg)] text-[var(--text)] antialiased">
        {/* Injecte la police « Twemoji Country Flags » → les emoji drapeau des
            types de cuisine s'affichent en icônes (et pas « FR » sur Windows).
            globals.css met déjà cette police en tête du font-family de body. */}
        <FlagPolyfill />
        {children}
        <SiteAnalytics />
      </body>
    </html>
  );
}
