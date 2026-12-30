import { expect, test } from '@playwright/test';
import { answer, biggestGap, compareTops, currentDuel, insertRound, isDone, placing, sameDish, startRound, type Dish } from '../src/lib/top/duels';
import { countRight, de, makeQuestions, tooEasy, verdict } from '../src/lib/top/devine';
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

test('l’avancement monte à chaque duel, même quand le plat n’est pas encore placé', () => {
  for (const order of ['12345', '54321', '31524', '24153']) {
    let r = startRound([...order].map((n) => d(n)));
    let last = 0;
    while (!isDone(r)) {
      const now = r.ranked.length + placing(r);
      expect(now).toBeGreaterThan(last);
      expect(now).toBeLessThan(r.ranked.length + 1);
      last = now;
      const [a, b] = currentDuel(r)!;
      r = answer(r, Number(a.name) < Number(b.name));
    }
    expect(r.ranked.length + placing(r)).toBe(5);
  }
});

test('devine : trop facile à 3 plats, plus à 4', () => {
  expect([3, 4, 10].map(tooEasy)).toEqual([true, false, false]);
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

test('devine : paires uniques, corrigé juste, tirage stable, des deux côtés', () => {
  for (const n of [3, 4, 5, 10]) {
    const dishes = Array.from({ length: n }, (_, i) => d(String(i)));
    const qs = makeQuestions(dishes, 'graine');
    expect(qs).toEqual(makeQuestions(dishes, 'graine'));
    expect(qs).toHaveLength(Math.min(8, (n * (n - 1)) / 2));
    expect(new Set(qs.map((q) => q.pair.map((x) => x.name).sort().join('-'))).size).toBe(qs.length);
    for (const q of qs) expect(Number(q.pair[q.correct].name)).toBeLessThan(Number(q.pair[1 - q.correct].name));
    expect(countRight(qs, qs.map((q) => q.correct))).toBe(qs.length);
    expect(countRight(qs, qs.map((q) => 1 - q.correct))).toBe(0);
  }
  let first = 0;
  let all = 0;
  for (let s = 0; s < 200; s++) for (const q of makeQuestions([d('0'), d('1'), d('2')], `g${s}`)) { all++; first += q.correct === 0 ? 1 : 0; }
  expect(first / all).toBeGreaterThan(0.4);
  expect(first / all).toBeLessThan(0.6);
});

test('devine : la moitié n’est pas un bon score ; élision du prénom', () => {
  expect(verdict(8, 8, 'Léa')).toBe('Tu connais Léa par cœur.');
  expect(verdict(6, 8, 'Léa')).toBe('Tu connais bien Léa.');
  expect(verdict(5, 8, 'Léa')).toBe('Tu connais un peu Léa.');
  expect(verdict(4, 8, 'Léa')).toMatch(/au sort/);
  expect([de('Léa'), de('Inès'), de('Éva')]).toEqual(['de Léa', 'd’Inès', 'd’Éva']);
});
