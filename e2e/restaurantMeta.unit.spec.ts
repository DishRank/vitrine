import { expect, test } from '@playwright/test';
import type { MenuItem, MenuTree } from '../src/lib/menu';
import { nomContientVille, restaurantMeta } from '../src/lib/restaurantMeta';

/**
 * Titres et descriptions des fiches restaurant (src/lib/restaurantMeta.ts) : les mots
 * cherchés (« menu », « avis », « prix ») y sont, mais seulement quand la page les
 * montre. Fonctions pures, sans navigateur ni serveur.
 */
const plat = (name: string, price: number | null) => ({ id: name, name, price, currency: 'EUR' }) as MenuItem;

function carte(plats: MenuItem[][], source: MenuTree['source'] = 'scraped'): MenuTree {
  return {
    id: 'm',
    slug: 'carte',
    name: 'Carte',
    i18n: {},
    display_order: 0,
    version: 1,
    source,
    captured_at: source === 'owner' ? null : '2026-09-17T23:00:00+00:00',
    sections: plats.map((items, n) => ({ id: `s${n}`, name: `Section ${n}`, items, children: [] }) as never),
  };
}

const avecPrix = carte([[plat('Gyoza', 7.5), plat('Edamame', 5)], [plat('Ramen', 14)]]);
const sansPrix = carte([[plat('Quenelle', null), plat('Saucisson brioché', null)]]);
const notes = [
  { dish_name: 'Ramen', avg_rating: 4.8, review_count: 3 },
  { dish_name: 'Gyoza', avg_rating: 4, review_count: 1 },
];
/** Espaces insécables d'Intl → espaces simples. */
const meta = (e: Partial<Parameters<typeof restaurantMeta>[0]>) => {
  const m = restaurantMeta({ locale: 'fr', name: 'Orizzo', city: 'Lyon', dishes: [], menus: [], ...e });
  return { title: m.title, description: m.description.replace(/[\u00a0\u202f]/g, ' ') };
};

test('carte relevée avec prix : menu, carte et prix, exemples et date', () => {
  expect(meta({ menus: [avecPrix] })).toEqual({
    title: 'Menu Orizzo à Lyon : carte et prix | DishRank',
    description:
      'Orizzo à Lyon : 3 plats et leurs prix, dont Gyoza (7,50 €), Edamame (5 €). Carte partielle, relevée sur le site du restaurant le 18 septembre 2026.',
  });
  expect(meta({ locale: 'en', menus: [avecPrix] })).toEqual({
    title: 'Orizzo menu in Lyon: dishes and prices | DishRank',
    description:
      "Orizzo in Lyon: 3 dishes and their prices, including Gyoza (€7.50), Edamame (€5). Partial menu, collected from the restaurant's website on 18 September 2026.",
  });
});

test('carte sans prix : le mot « prix » n’apparaît nulle part', () => {
  const fr = meta({ menus: [sansPrix] });
  expect(fr.title).toBe('Menu Orizzo à Lyon : carte des plats | DishRank');
  expect(fr.description).toBe(
    'Orizzo à Lyon : 2 plats, dont Quenelle, Saucisson brioché. Carte partielle, relevée sur le site du restaurant le 18 septembre 2026.'
  );
  expect(`${fr.title} ${fr.description}`).not.toMatch(/prix/i);
  const en = meta({ locale: 'en', menus: [sansPrix] });
  expect(`${en.title} ${en.description}`).not.toMatch(/price/i);
});

test('origine : photo d’un membre, ou rien si le restaurant a saisi sa carte', () => {
  expect(meta({ menus: [carte([[plat('Ramen', 14)]], 'photo')] }).description).toContain(
    'Carte photographiée au restaurant le 18 septembre 2026.'
  );
  expect(meta({ menus: [carte([[plat('Ramen', 14), plat('Gyoza', 7)]], 'owner')] }).description).toBe(
    'Orizzo à Lyon : 2 plats et leurs prix, dont Ramen (14 €), Gyoza (7 €).'
  );
});

test('fiche notée : avis, et menu seulement si la carte est affichée', () => {
  const seule = meta({ dishes: notes });
  expect(seule).toEqual({
    title: 'Orizzo à Lyon : avis et notes plat par plat | DishRank',
    description: 'Orizzo à Lyon : 2 plats notés par la communauté DishRank (4 avis). Le mieux noté : Ramen, 4,8/5.',
  });
  expect(`${seule.title} ${seule.description}`).not.toMatch(/menu|carte/i);
  expect(meta({ dishes: notes, menus: [avecPrix] })).toEqual({
    title: 'Orizzo à Lyon : menu, prix et avis | DishRank',
    description:
      'Orizzo à Lyon : 2 plats notés par la communauté DishRank (4 avis). Le mieux noté : Ramen, 4,8/5. Au menu : 3 plats avec leurs prix.',
  });
  expect(meta({ dishes: notes, menus: [sansPrix] }).title).toBe('Orizzo à Lyon : menu et avis | DishRank');
  expect(meta({ dishes: notes.slice(0, 1) }).description).toBe(
    'Orizzo à Lyon : Ramen, noté 4,8/5 par la communauté DishRank (3 avis).'
  );
});

test('la ville n’est pas répétée quand le nom la contient', () => {
  expect(nomContientVille('Orizzo Lyon', 'Lyon')).toBe(true);
  expect(nomContientVille('Bistrot de Saint Étienne', 'Saint-Étienne')).toBe(true);
  expect(nomContientVille('Le Bouchon Lyonnais', 'Lyon')).toBe(false);
  expect(meta({ name: 'Orizzo Lyon', menus: [avecPrix] }).title).toBe('Menu Orizzo Lyon : carte et prix | DishRank');
  expect(meta({ locale: 'en', name: 'Orizzo Lyon', menus: [avecPrix] }).title).toBe(
    'Orizzo Lyon menu: dishes and prices | DishRank'
  );
});

test('titre long : la marque part avant un mot utile, sans tiret cadratin', () => {
  const long = meta({ name: 'Massimiliano Osteria Italiana Bar', menus: [avecPrix] });
  expect(long.title).toBe('Menu Massimiliano Osteria Italiana Bar à Lyon : carte et prix');
  for (const locale of ['fr', 'en', 'es', 'de', 'it']) {
    for (const dishes of [[], notes]) {
      const m = meta({ locale, dishes, menus: [avecPrix] });
      expect(`${m.title} ${m.description}`).not.toMatch(/—|undefined|NaN/);
    }
  }
});
