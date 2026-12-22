import { expect, test } from '@playwright/test';
import { answer, biggestGap, compareTops, currentDuel, insertRound, isDone, sameDish, startRound, type Dish } from '../src/lib/top/duels';
import { decodeTop, encodeTop } from '../src/lib/top/lien';

/** Duels, comparaison et lien partagé de /top/<plat> : fonctions pures. */
const d = (name: string, place = ''): Dish => ({ name, place });

test('les duels retrouvent l’ordre exact, en 8 questions au plus pour 5 plats', () => {
  const perms = (xs: number[]): number[][] =>
    xs.length < 2 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((r) => [x, ...r]));
  for (const order of perms([1, 2, 3, 4, 5])) {
    let r = startRound(order.map((n) => d(String(n))));
    let asked = 0;
    while (!isDone(r)) {
      const [a, b] = currentDuel(r)!;
      r = answer(r, Number(a.name) < Number(b.name));
      asked++;
    }
    expect(r.ranked.map((x) => x.name)).toEqual(['1', '2', '3', '4', '5']);
    expect(asked).toBeLessThanOrEqual(8);
  }
});

test('un plat ajouté ne rejoue pas tout', () => {
  let r = insertRound([d('1'), d('2'), d('4'), d('5')], d('3'));
  let asked = 0;
  while (!isDone(r)) {
    const [a, b] = currentDuel(r)!;
    r = answer(r, Number(a.name) < Number(b.name));
    asked++;
  }
  expect(r.ranked.map((x) => x.name)).toEqual(['1', '2', '3', '4', '5']);
  expect(asked).toBeLessThanOrEqual(3);
});

test('même plat : accents, casse et ponctuation ignorés, lieu comparé s’il est connu', () => {
  expect(sameDish(d('Big Mac', 'McDonald’s'), d('big-mac', "MC DONALD'S"))).toBe(true);
  expect(sameDish(d('4 Fromages', 'Domino’s'), d('4 fromages'))).toBe(true);
  expect(sameDish(d('Margherita', 'Domino’s'), d('Margherita', 'Pizza Hut'))).toBe(false);
});

test('comparaison : rangs parmi les plats en commun', () => {
  const rows = compareTops([d('a'), d('x'), d('b'), d('c')], [d('c'), d('y'), d('a'), d('b')]);
  expect(rows.map((r) => [r.dish.name, r.me, r.friend])).toEqual([['a', 1, 2], ['b', 2, 3], ['c', 3, 1]]);
  expect(biggestGap(rows)?.dish.name).toBe('c');
  expect(biggestGap(compareTops([d('a'), d('b')], [d('a'), d('b')]))).toBeNull();
});

test('lien : aller-retour, et contenu douteux refusé ou raccourci', () => {
  const top = { by: 'Léa', dishes: [d('Whopper 🍔', 'Burger King'), d('Œuf & frites')] };
  expect(decodeTop(`#${encodeTop(top)}`)).toEqual(top);
  for (const bad of ['', '#', '#%%%', '#abc', `#${encodeTop({ by: 'x', dishes: [] })}`, `#${'a'.repeat(9000)}`]) {
    expect(decodeTop(bad)).toBeNull();
  }
  const long = decodeTop(encodeTop({ by: 'x'.repeat(99), dishes: Array.from({ length: 15 }, () => d('y'.repeat(99))) }))!;
  expect([long.by.length, long.dishes.length, long.dishes[0].name.length]).toEqual([20, 10, 40]);
});
