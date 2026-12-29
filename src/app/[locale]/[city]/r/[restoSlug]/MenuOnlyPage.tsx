/**
 * Page restaurant « carte relevée, pas encore d'avis » (19/09).
 *
 * POURQUOI. Jusqu'ici une fiche n'existait QUE si le restaurant avait des avis : 11
 * restaurants publiés, alors que la base en compte 1 253 avec une carte complète
 * relevée sur leur site. Tout ce travail restait invisible pour les moteurs et pour
 * les assistants IA, qui ne peuvent citer que ce qu'ils peuvent lire.
 *
 * CE QUI EST DIT ICI, ET CE QUI NE L'EST PAS
 *   • la carte (sections, plats, prix) telle qu'elle a été relevée sur le site du
 *     restaurant, avec la même mention que la page menu : partielle, non fournie par
 *     l'établissement, datée ;
 *   • AUCUNE note, AUCUN avis, et donc aucun `aggregateRating` dans le JSON-LD —
 *     déclarer une note inexistante est une fraude aux données structurées, et la
 *     page serait démentie par ce que le visiteur voit.
 * Même page pour tout le monde, robots compris : pas de contenu dédié aux crawlers.
 */
import { Suspense } from 'react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import CtaBanner from '@/components/CtaBanner';
import RelatedFilters from '@/components/RelatedFilters';
import LegalSheet from '@/components/LegalSheet';
import CookieConsent from '@/components/CookieConsent';
import BetaModal from '@/components/BetaModal';
import { citySlug, restaurantSlug } from '@/lib/slug';
import type { MenuTree } from '@/lib/menu';
import { compterPlats } from '@/lib/menuOnly';
import { jsonLdHtml } from '@/lib/jsonLd';
import MenuReleve, { sectionsJsonLd, titreCarte } from './MenuReleve';

const SITE = 'https://dishrank.fr';

export interface MenuOnlyRestaurant {
  id: string;
  name: string;
  address?: string | null;
  phone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  cuisines?: string[] | null;
}

const localePrefix = (locale: string) => (locale === 'fr' ? '' : `/${locale}`);

interface Libelles {
  noRating: string;
  about: (n: string) => string;
  dishes: (n: number) => string;
  body: (n: string, c: string, k: number) => string;
}

const T: Record<string, Libelles> = {
  fr: {
    noRating: 'Aucun plat n’a encore été noté ici. Les notes viennent des membres DishRank, plat par plat.',
    about: (n: string) => `À propos de ${n}`,
    dishes: (n: number) => `${n} plat${n > 1 ? 's' : ''} relevé${n > 1 ? 's' : ''}`,
    body: (n: string, c: string, k: number) =>
      `${n} est répertorié sur DishRank à ${c} avec ${k} plat${k > 1 ? 's' : ''} relevé${k > 1 ? 's' : ''} sur le site du restaurant. ` +
      `Aucun plat n’a encore été noté : sur DishRank, chaque plat est noté individuellement par la communauté, ` +
      `pas le restaurant dans son ensemble. Vous y êtes allé ? Notez ce que vous avez mangé depuis l’application.`,
  },
  en: {
    noRating: 'No dish has been rated here yet. Ratings come from DishRank members, dish by dish.',
    about: (n: string) => `About ${n}`,
    dishes: (n: number) => `${n} dish${n > 1 ? 'es' : ''} collected`,
    body: (n: string, c: string, k: number) =>
      `${n} is listed on DishRank in ${c} with ${k} dish${k > 1 ? 'es' : ''} collected from the restaurant’s own website. ` +
      `No dish has been rated yet: on DishRank every dish is rated individually by the community, not the venue as a whole. ` +
      `Been there? Rate what you ate from the app.`,
  },
  es: {
    noRating: 'Aquí todavía no se ha valorado ningún plato. Las valoraciones vienen de los miembros de DishRank, plato a plato.',
    about: (n: string) => `Sobre ${n}`,
    dishes: (n: number) => `${n} plato${n > 1 ? 's' : ''} recogido${n > 1 ? 's' : ''}`,
    body: (n: string, c: string, k: number) =>
      `${n} está listado en DishRank en ${c} con ${k} plato${k > 1 ? 's' : ''} recogido${k > 1 ? 's' : ''} en el sitio web del restaurante. ` +
      `Todavía no se ha valorado ningún plato: en DishRank cada plato se valora individualmente, no el restaurante en su conjunto. ` +
      `¿Has estado allí? Valora lo que comiste desde la aplicación.`,
  },
  de: {
    noRating: 'Hier wurde noch kein Gericht bewertet. Bewertungen kommen von DishRank-Mitgliedern, Gericht für Gericht.',
    about: (n: string) => `Über ${n}`,
    dishes: (n: number) => `${n} Gericht${n > 1 ? 'e' : ''} erfasst`,
    body: (n: string, c: string, k: number) =>
      `${n} ist auf DishRank in ${c} mit ${k} Gericht${k > 1 ? 'en' : ''} gelistet, erfasst auf der Website des Restaurants. ` +
      `Noch kein Gericht ist bewertet: Auf DishRank wird jedes Gericht einzeln bewertet, nicht das Restaurant als Ganzes. ` +
      `Schon dort gewesen? Bewerte in der App, was du gegessen hast.`,
  },
  it: {
    noRating: 'Qui nessun piatto è ancora stato valutato. Le valutazioni arrivano dai membri DishRank, piatto per piatto.',
    about: (n: string) => `Informazioni su ${n}`,
    dishes: (n: number) => `${n} piatt${n > 1 ? 'i' : 'o'} raccolt${n > 1 ? 'i' : 'o'}`,
    body: (n: string, c: string, k: number) =>
      `${n} è presente su DishRank a ${c} con ${k} piatt${k > 1 ? 'i' : 'o'} raccolt${k > 1 ? 'i' : 'o'} dal sito del ristorante. ` +
      `Nessun piatto è ancora stato valutato: su DishRank ogni piatto è valutato singolarmente, non il locale nel suo insieme. ` +
      `Ci sei stato? Valuta ciò che hai mangiato dall'app.`,
  },
};

export default async function MenuOnlyPage({
  locale,
  cityName,
  restaurant,
  menus,
  allCities,
  searchPage,
}: {
  locale: string;
  cityName: string;
  restaurant: MenuOnlyRestaurant;
  menus: MenuTree[];
  allCities: string[];
  searchPage: string;
}) {
  setRequestLocale(locale);
  const t = T[locale] ?? T.en;
  const tMeta = await getTranslations({ locale, namespace: 'meta' });

  const nbPlats = compterPlats(menus);
  const releve = menus[0]?.captured_at ?? null;
  const canonical = `${SITE}${localePrefix(locale)}/${citySlug(cityName)}/r/${restaurantSlug(restaurant.name)}`;

  // JSON-LD : un Restaurant AVEC sa carte, SANS note ni avis (il n'y en a pas).
  const restaurantJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    '@id': `${canonical}#restaurant`,
    name: restaurant.name,
    url: canonical,
    address: {
      '@type': 'PostalAddress',
      streetAddress: restaurant.address || undefined,
      addressLocality: cityName,
      addressCountry: 'FR',
    },
    geo:
      restaurant.latitude && restaurant.longitude
        ? { '@type': 'GeoCoordinates', latitude: restaurant.latitude, longitude: restaurant.longitude }
        : undefined,
    telephone: restaurant.phone || undefined,
    servesCuisine: restaurant.cuisines?.length ? restaurant.cuisines : undefined,
    menu: canonical,
    hasMenu: {
      '@type': 'Menu',
      name: titreCarte(restaurant.name, locale),
      dateModified: releve || undefined,
      hasMenuSection: sectionsJsonLd(menus),
    },
  };

  const breadcrumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'DishRank', item: `${SITE}${localePrefix(locale)}` },
      { '@type': 'ListItem', position: 2, name: cityName, item: `${SITE}${localePrefix(locale)}/${citySlug(cityName)}` },
      { '@type': 'ListItem', position: 3, name: restaurant.name, item: canonical },
    ],
  };

  return (
    <>
      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: jsonLdHtml(breadcrumbs) }} />
      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: jsonLdHtml(restaurantJsonLd) }} />

      <Nav />
      <main id="main-content">
        <section className="relative pt-24 pb-6 text-center">
          <div className="relative z-10 max-w-[1100px] mx-auto px-4 sm:px-8">
            <nav aria-label="Breadcrumb" className="mb-5 text-xs sm:text-sm text-[var(--text3)]">
              <a href={`${localePrefix(locale) || '/'}`} className="hover:text-[var(--primary)] transition-colors">
                DishRank
              </a>
              <span className="mx-2 opacity-50">›</span>
              <a href={`${localePrefix(locale)}/${citySlug(cityName)}`} className="hover:text-[var(--primary)] transition-colors">
                {cityName}
              </a>
              <span className="mx-2 opacity-50">›</span>
              <span className="text-[var(--text2)]">{restaurant.name}</span>
            </nav>

            <h1
              className="font-bold text-[var(--text)] mb-3"
              style={{ fontSize: 'clamp(2rem, 6vw, 4rem)', lineHeight: 1.04, letterSpacing: '-0.02em' }}
            >
              {restaurant.name}
            </h1>
            <p className="text-sm sm:text-base text-[var(--text2)] mb-2">
              {restaurant.address ? `${restaurant.address} · ` : ''}
              {cityName}
            </p>
            <p className="text-sm text-[var(--text2)]">{t.dishes(nbPlats)}</p>
          </div>
        </section>

        <MenuReleve locale={locale} name={restaurant.name} menus={menus} complement={t.noRating} />

        <CtaBanner />

        <section className="max-w-[820px] mx-auto px-4 sm:px-8 py-10 sm:py-14">
          <h2
            className="font-extrabold text-[var(--text)] mb-4 tracking-tight"
            style={{ fontSize: 'clamp(1.25rem, 3vw, 1.75rem)' }}
          >
            {t.about(restaurant.name)}
          </h2>
          <p className="text-sm sm:text-base text-[var(--text2)] leading-relaxed">
            {t.body(restaurant.name, cityName, nbPlats)}
          </p>
          <p className="sr-only">{tMeta('siteTagline')}</p>
        </section>

        <Suspense fallback={null}>
          <RelatedFilters locale={locale} city={cityName} allCities={allCities} />
        </Suspense>
      </main>

      <Footer />
      <LegalSheet initialPage={searchPage} />
      <CookieConsent />
      <BetaModal />
    </>
  );
}
