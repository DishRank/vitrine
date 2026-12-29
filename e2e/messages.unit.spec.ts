import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

/**
 * Traductions (src/messages) : chaque langue a les mêmes clés et les mêmes variables que
 * le français. Une clé oubliée s'affiche telle quelle sur le site (« restaurant.about »).
 * Les listes (FAQ, atouts) comptent pour une seule clé : leur longueur varie selon la langue.
 */
type Noeud = string | Noeud[] | { [cle: string]: Noeud };

function aplatir(noeud: Noeud, chemin = ''): Record<string, string> {
  if (typeof noeud === 'string') return { [chemin]: noeud };
  if (Array.isArray(noeud)) return { [chemin]: '' };
  return Object.assign({}, ...Object.entries(noeud).map(([k, v]) => aplatir(v, chemin ? `${chemin}.${k}` : k)));
}

const lire = (langue: string) =>
  aplatir(JSON.parse(readFileSync(join(__dirname, `../src/messages/${langue}.json`), 'utf8')));

const variables = (texte: string) => [...new Set([...texte.matchAll(/\{(\w+)[,}]/g)].map((m) => m[1]))].sort();

const fr = lire('fr');

for (const langue of ['en', 'es', 'de', 'it']) {
  test(`${langue} : mêmes clés que le français`, () => {
    expect(Object.keys(lire(langue)).sort()).toEqual(Object.keys(fr).sort());
  });

  test(`${langue} : mêmes variables sur les fiches restaurant`, () => {
    const autre = lire(langue);
    for (const cle of Object.keys(fr).filter((k) => k.startsWith('restaurant.'))) {
      expect(variables(autre[cle]), cle).toEqual(variables(fr[cle]));
    }
  });
}
