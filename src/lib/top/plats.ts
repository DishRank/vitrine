/**
 * Plats qu'on peut classer sur /top/<slug> (page de test, déc. 2026).
 *
 * `idees` : des plats que beaucoup de gens ont déjà mangés. Elles évitent la
 * page blanche, et donnent des plats en commun à deux amis qui se comparent.
 */
export type Plat = {
  slug: string;
  un: string;
  pluriel: string;
  /** Accords : « lesquels / lesquelles », « le meilleur / la meilleure ». */
  feminin: boolean;
  exemple: string;
  idees: ReadonlyArray<readonly [nom: string, lieu: string]>;
};

export const PLATS: Record<string, Plat> = {
  burger: {
    slug: 'burger',
    un: 'burger',
    pluriel: 'burgers',
    feminin: false,
    exemple: 'Smash double',
    idees: [
      ['Big Mac', 'McDonald’s'],
      ['Royal Cheese', 'McDonald’s'],
      ['Whopper', 'Burger King'],
      ['Steakhouse', 'Burger King'],
      ['Giant', 'Quick'],
      ['Cheeseburger', 'Five Guys'],
      ['Big Fernand', 'Big Fernand'],
      ['Colonel Original', 'KFC'],
    ],
  },
  pizza: {
    slug: 'pizza',
    un: 'pizza',
    pluriel: 'pizzas',
    feminin: true,
    exemple: 'Margherita',
    idees: [
      ['Margherita', 'Domino’s'],
      ['4 fromages', 'Domino’s'],
      ['Regina', 'Del Arte'],
      ['4 fromages', 'Pizza Hut'],
      ['Margherita', 'Pizza Hut'],
      ['Pizza surgelée', 'À la maison'],
    ],
  },
  tacos: {
    slug: 'tacos',
    un: 'tacos',
    pluriel: 'tacos',
    feminin: false,
    exemple: 'Tacos trois viandes',
    idees: [
      ['Tacos', 'O’Tacos'],
      ['Tacos', 'Chamas Tacos'],
      ['Tacos', 'Tacos Avenue'],
    ],
  },
};
