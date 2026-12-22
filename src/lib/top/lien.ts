import { MAX_DISHES, type Dish } from './duels';

/**
 * Un top partagé tient dans le fragment du lien : /top/burger/ami#<top>.
 * Le navigateur n'envoie jamais le fragment au serveur : rien n'est stocké chez
 * nous, ni prénom, ni plats. Contenu écrit par un inconnu : tout est revérifié
 * et raccourci à la lecture (React échappe le texte à l'affichage).
 */
export type SharedTop = { by: string; dishes: Dish[] };

export const MAX_NAME = 40;
export const MAX_BY = 20;

export function cleanText(s: unknown, max: number): string {
  if (typeof s !== 'string') return '';
  const flat = s.replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim();
  return Array.from(flat).slice(0, max).join('').trim();
}

export function encodeTop(top: SharedTop): string {
  const json = JSON.stringify([top.by, ...top.dishes.map((d) => [d.name, d.place])]);
  let bin = '';
  for (const b of new TextEncoder().encode(json)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeTop(raw: string): SharedTop | null {
  const s = raw.replace(/^#/, '');
  if (!s || s.length > 8000 || !/^[\w-]+$/.test(s)) return null;
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    const data: unknown = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    if (!Array.isArray(data)) return null;
    const dishes = data
      .slice(1, 1 + MAX_DISHES)
      .filter((d): d is unknown[] => Array.isArray(d))
      .map((d) => ({ name: cleanText(d[0], MAX_NAME), place: cleanText(d[1], MAX_NAME) }))
      .filter((d) => d.name);
    return dishes.length ? { by: cleanText(data[0], MAX_BY), dishes } : null;
  } catch {
    return null;
  }
}
