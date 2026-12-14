'use client';

/**
 * Page 404 du site public. Composant CLIENT (déc. 2026) : depuis que les pages
 * publiques sont statiques (ISR), un notFound() pendant leur rendu affiche cette
 * page dans un rendu statique, sans requête. Côté serveur, getTranslations() sans
 * locale va la chercher dans les en-têtes HTTP (next-intl) : Next refusait
 * (« Page changed from static to dynamic ») et toute URL inconnue répondait 500
 * au lieu de 404. Ici, les textes viennent du NextIntlClientProvider du layout.
 *
 * Pas de generateMetadata (impossible dans un composant client) : le titre est un
 * <title> rendu par le composant, et Next pose lui-même le « noindex » des 404.
 */
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import AnimatedLogo from '@/components/AnimatedLogo';
import DownloadButtons from '@/components/DownloadButtons';

export default function NotFound() {
  const t = useTranslations('notFound');

  return (
    <>
      {/* React 19 remonte ce <title> dans le <head>. */}
      <title>{t('title')}</title>
      <nav className="border-b border-[var(--border)] px-4 sm:px-8 flex items-center h-[72px]">
        <Link
          href="/"
          aria-label="DishRank — accueil"
          className="flex items-center gap-2.5 font-extrabold text-lg text-[#C2452D] dark:text-white"
        >
          <AnimatedLogo size={32} />
          <span className="text-[var(--text)]">DishRank</span>
        </Link>
      </nav>
      <main className="flex-1 flex flex-col items-center justify-center text-center px-6 py-10 relative overflow-hidden min-h-[70vh]">
        <div className="relative z-10">
          <p className="text-[clamp(5rem,14vw,9rem)] font-black leading-none tracking-tighter text-[var(--primary)] opacity-25 -mb-4">
            404
          </p>
          <h1 className="text-[clamp(1.6rem,3.5vw,2.4rem)] font-extrabold leading-tight mb-3">
            {t.rich('heading', { em: (chunks) => <em className="not-italic text-[var(--primary-light)]">{chunks}</em> })}
          </h1>
          <p className="text-[var(--text2)] text-[clamp(0.95rem,1.2vw,1.1rem)] max-w-[420px] mx-auto mb-8 leading-relaxed">
            {t('description')}
          </p>
          <div className="flex flex-col items-center gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-7 py-3.5 bg-[var(--primary)] text-white font-semibold rounded-full hover:bg-[var(--primary-light)] transition-colors"
            >
              {t('backHome')}
            </Link>
            <DownloadButtons size="md" />
          </div>
        </div>
      </main>
    </>
  );
}
