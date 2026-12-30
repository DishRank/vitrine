/**
 * Classement par duels, par insertion binaire : chaque nouveau plat n'est
 * comparé qu'à ceux déjà classés. 5 plats = 8 duels au plus ; en ajouter un
 * sixième plus tard = 3 duels. Fonctions pures, testées dans top.unit.spec.ts.
 */
export type Dish = { name: string; place: string };

export type Round = {
  /** Déjà classés, du meilleur au moins bon. */
  ranked: Dish[];
  /** À placer ; le premier est en cours. */
  queue: Dish[];
  /** Le plat en cours se place quelque part dans [lo, hi]. */
  lo: number;
  hi: number;
};

export const MIN_DISHES = 3;
export const MAX_DISHES = 10;

export function startRound(dishes: Dish[]): Round {
  return { ranked: dishes.slice(0, 1), queue: dishes.slice(1), lo: 0, hi: Math.min(1, dishes.length) };
}

export function insertRound(ranked: Dish[], dish: Dish): Round {
  return { ranked, queue: [dish], lo: 0, hi: ranked.length };
}

export const isDone = (r: Round) => r.queue.length === 0;

/** Où en est le plat en cours, de 0 à 1 : chaque duel réduit les places possibles. */
export const placing = (r: Round) =>
  isDone(r) ? 0 : 1 - Math.log2(r.hi - r.lo + 1) / Math.log2(r.ranked.length + 1);

/** Les deux plats du duel : le nouveau, puis celui du milieu de l'intervalle. */
export function currentDuel(r: Round): [Dish, Dish] | null {
  return isDone(r) ? null : [r.queue[0], r.ranked[(r.lo + r.hi) >> 1]];
}

/** `newWins` : le plat à placer est préféré. */
export function answer(r: Round, newWins: boolean): Round {
  const mid = (r.lo + r.hi) >> 1;
  const lo = newWins ? r.lo : mid + 1;
  const hi = newWins ? mid : r.hi;
  if (lo < hi) return { ...r, lo, hi };
  const ranked = [...r.ranked.slice(0, lo), r.queue[0], ...r.ranked.slice(lo)];
  return { ranked, queue: r.queue.slice(1), lo: 0, hi: ranked.length };
}

const norm = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Même plat : même nom, et même lieu quand les deux l'ont précisé. */
export function sameDish(a: Dish, b: Dish): boolean {
  if (norm(a.name) !== norm(b.name)) return false;
  const pa = norm(a.place);
  const pb = norm(b.place);
  return !pa || !pb || pa === pb;
}

export type Compared = { dish: Dish; me: number; friend: number };

/**
 * Plats en commun, avec leur rang PARMI les plats en commun : comparer un 4e sur
 * 8 à un 2e sur 3 n'aurait pas de sens.
 */
export function compareTops(mine: Dish[], friend: Dish[]): Compared[] {
  const left = friend.map((dish, i) => ({ dish, i }));
  const pairs: Array<{ dish: Dish; i: number }> = [];
  for (const dish of mine) {
    const k = left.findIndex((f) => sameDish(dish, f.dish));
    if (k >= 0) pairs.push({ dish, i: left.splice(k, 1)[0].i });
  }
  const order = pairs.map((p) => p.i).sort((a, b) => a - b);
  return pairs.map((p, idx) => ({ dish: p.dish, me: idx + 1, friend: order.indexOf(p.i) + 1 }));
}

/** Le plus gros désaccord, ou null si les deux classements sont identiques. */
export function biggestGap(rows: Compared[]): Compared | null {
  let best: Compared | null = null;
  for (const r of rows) {
    const gap = Math.abs(r.me - r.friend);
    if (gap > 0 && (!best || gap > Math.abs(best.me - best.friend))) best = r;
  }
  return best;
}
