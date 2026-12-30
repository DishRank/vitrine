/**
 * Titre et description d'une fiche restaurant (résultats Google, partages).
 *
 * Règle : n'annoncer que ce que la page montre. Pas d'« avis » sans plat noté, pas de
 * « menu » sans carte affichée, pas de « prix » quand la carte n'en donne pas (des cartes
 * relevées n'ont aucun prix). Relevé Search Console du 28/12 : les recherches « menu » et
 * « avis » + nom du restaurant font l'essentiel des affichages, avec des titres qui ne
 * contenaient aucun de ces deux mots.
 *
 * Fonctions pures (aucun accès à la base) : testées dans e2e/restaurantMeta.unit.spec.ts.
 */
import type { MenuTree } from './menu';
import { sectionsCarte } from './menuOnly';
import { citySlug } from './slug';

/** Au-delà, Google coupe le titre : on retire la marque avant de perdre un mot utile. */
const TITRE_MAX = 60;
const DESCRIPTION_MAX = 160;
const MARQUE = ' | DishRank';

const BCP47: Record<string, string> = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', de: 'de-DE', it: 'it-IT' };

/** « Orizzo Lyon » à Lyon : la ville est déjà dans le nom, ne pas la répéter. */
export function nomContientVille(name: string, city: string): boolean {
  return `-${citySlug(name.replace(/[-–—/|]/g, ' '))}-`.includes(`-${citySlug(city)}-`);
}

function avecMarque(titre: string): string {
  return titre.length + MARQUE.length <= TITRE_MAX ? titre + MARQUE : titre;
}

function montant(price: number, currency: string | null, locale: string): string {
  return new Intl.NumberFormat(BCP47[locale] ?? 'fr-FR', {
    style: 'currency',
    currency: currency || 'EUR',
    minimumFractionDigits: Number.isInteger(price) ? 0 : 2,
  }).format(price);
}

function jour(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(BCP47[locale] ?? 'fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Paris',
  });
}

export interface ResumeCarte {
  plats: number;
  /** Au moins un plat sur deux a un prix : le titre peut annoncer « prix ». */
  avecPrix: boolean;
  /** Plats de la carte à citer : autour du prix médian (ni supplément ni plateau), sinon dans l'ordre. */
  exemples: { name: string; price: number | null; currency: string | null }[];
}

export function resumeCarte(menus: MenuTree[]): ResumeCarte {
  const plats = sectionsCarte(menus)
    .flatMap((s) => s.items)
    .map((i) => ({ name: i.name.trim(), price: i.price != null ? Number(i.price) : null, currency: i.currency }));
  const tarifes = plats.filter((p) => p.price != null && p.price > 0).sort((x, y) => x.price! - y.price!);
  const avecPrix = tarifes.length > 0 && tarifes.length * 2 >= plats.length;
  const median = tarifes[Math.floor(tarifes.length / 2)]?.price ?? 0;
  const ecart = (p: { price: number | null }) => Math.abs(p.price! - median);
  return {
    plats: plats.length,
    avecPrix,
    exemples: avecPrix ? tarifes.sort((x, y) => ecart(x) - ecart(y)) : plats,
  };
}

/** D'où vient la carte, dit dans la description comme dans la page. Rien si le restaurant l'a saisie. */
function origine(menus: MenuTree[], locale: string): string {
  const m = menus[0];
  if (!m || m.source === 'owner') return '';
  const date = m.captured_at ? jour(m.captured_at, locale) : null;
  if (locale === 'en') {
    const le = date ? ` on ${date}` : '';
    return m.source === 'photo'
      ? ` Menu photographed at the restaurant${le}.`
      : ` Partial menu, collected from the restaurant's website${le}.`;
  }
  const le = date ? ` le ${date}` : '';
  return m.source === 'photo'
    ? ` Carte photographiée au restaurant${le}.`
    : ` Carte partielle, relevée sur le site du restaurant${le}.`;
}

export type MetaEntree = {
  locale: string;
  name: string;
  city: string;
  /** Plats notés, du mieux noté au moins bien noté (ordre de `fetchDishesForRestaurant`). */
  dishes: { dish_name: string; avg_rating: number; review_count: number }[];
  /** Carte affichée dans la page (vide = pas de carte). */
  menus: MenuTree[];
};

/** Fiches es / de / it : hors index (lib/indexedLocales), textes courts et sans variantes. */
function metaHorsIndex({ locale, name, city, dishes, menus }: MetaEntree): { title: string; description: string } | null {
  const { plats: n, avecPrix } = resumeCarte(menus);
  const notes: Record<string, [string, string]> = {
    es: [`${name} en ${city}: todos los platos valorados`, `Los platos de ${name} en ${city} valorados por la comunidad DishRank: fotos, precios y opiniones.`],
    de: [`${name} in ${city}: alle bewerteten Gerichte`, `Die Gerichte von ${name} in ${city}, bewertet von der DishRank-Community: Fotos, Preise und Bewertungen.`],
    it: [`${name} a ${city}: tutti i piatti valutati`, `I piatti di ${name} a ${city} valutati dalla community DishRank: foto, prezzi e recensioni.`],
  };
  const carte: Record<string, [string, string]> = {
    es: [`Carta${avecPrix ? ' y precios' : ''} de ${name} en ${city}`, `${n} platos recogidos en el sitio de ${name} en ${city}. Carta parcial, ningún plato valorado todavía.`],
    de: [`Speisekarte${avecPrix ? ' und Preise' : ''} von ${name} in ${city}`, `${n} Gerichte, erfasst auf der Website von ${name} in ${city}. Teilweise Speisekarte, noch kein Gericht bewertet.`],
    it: [`Menù${avecPrix ? ' e prezzi' : ''} di ${name} a ${city}`, `${n} piatti raccolti sul sito di ${name} a ${city}. Menù parziale, nessun piatto ancora valutato.`],
  };
  const t = (dishes.length > 0 ? notes : carte)[locale];
  return t ? { title: avecMarque(t[0]), description: t[1] } : null;
}

export function restaurantMeta(entree: MetaEntree): { title: string; description: string } {
  const horsIndex = metaHorsIndex(entree);
  if (horsIndex) return horsIndex;

  const { name, city, dishes, menus } = entree;
  const en = entree.locale === 'en';
  const locale = en ? 'en' : 'fr';
  const carte = resumeCarte(menus);
  const note = dishes.length > 0;
  const lieu = nomContientVille(name, city) ? name : en ? `${name} in ${city}` : `${name} à ${city}`;

  // Titre
  let titre: string;
  if (note && carte.plats > 0) {
    if (en) titre = `${lieu}: menu${carte.avecPrix ? ', prices' : ''} and reviews`;
    else titre = `${lieu} : menu${carte.avecPrix ? ', prix' : ''} et avis`;
  } else if (note) {
    titre = en ? `${lieu}: reviews and ratings, dish by dish` : `${lieu} : avis et notes plat par plat`;
  } else if (en) {
    const ou = nomContientVille(name, city) ? '' : ` in ${city}`;
    titre = `${name} menu${ou}: ${carte.avecPrix ? 'dishes and prices' : 'list of dishes'}`;
  } else {
    titre = `Menu ${lieu} : carte${carte.avecPrix ? ' et prix' : ' des plats'}`;
  }

  // Description d'une fiche notée : les chiffres de la page, puis la carte si elle y est.
  if (note) {
    const k = dishes.length;
    const nbAvis = Math.max(dishes.reduce((s, d) => s + Number(d.review_count), 0), k);
    const top = dishes[0].dish_name.trim();
    const sur5 = `${Number(dishes[0].avg_rating).toFixed(1).replace('.', en ? '.' : ',')}/5`;
    let description: string;
    if (en) {
      const avis = `(${nbAvis} review${nbAvis > 1 ? 's' : ''})`;
      description =
        k > 1
          ? `${lieu}: ${k} dishes rated by the DishRank community ${avis}. Top rated: ${top}, ${sur5}.`
          : `${lieu}: ${top}, rated ${sur5} by the DishRank community ${avis}.`;
      if (carte.plats > 0) description += ` Menu: ${carte.plats} dishes${carte.avecPrix ? ' with prices' : ''}.`;
    } else {
      description =
        k > 1
          ? `${lieu} : ${k} plats notés par la communauté DishRank (${nbAvis} avis). Le mieux noté : ${top}, ${sur5}.`
          : `${lieu} : ${top}, noté ${sur5} par la communauté DishRank (${nbAvis} avis).`;
      if (carte.plats > 0) description += ` Au menu : ${carte.plats} plats${carte.avecPrix ? ' avec leurs prix' : ''}.`;
    }
    return { title: avecMarque(titre), description };
  }

  // Description d'une fiche « carte relevée » : des plats de la carte en exemple, tant que
  // la phrase entière tient dans la longueur affichée par Google.
  const debut = en
    ? `${lieu}: ${carte.plats} dishes${carte.avecPrix ? ' and their prices' : ''}`
    : `${lieu} : ${carte.plats} plats${carte.avecPrix ? ' et leurs prix' : ''}`;
  const fin = `.${origine(menus, locale)}`;
  let exemples = '';
  let cites = 0;
  for (const x of carte.exemples) {
    if (cites === 3) break;
    const lien = cites > 0 ? ', ' : en ? ', including ' : ', dont ';
    const suite = `${exemples}${lien}${x.name}${x.price != null ? ` (${montant(x.price, x.currency, locale)})` : ''}`;
    if ((debut + suite + fin).length > DESCRIPTION_MAX) continue;
    exemples = suite;
    cites += 1;
  }
  return { title: avecMarque(titre), description: debut + exemples + fin };
}
