import { pageview } from '@vercel/analytics';

/**
 * Compteurs du test, sans cookie ni identifiant : des pages virtuelles dans
 * Vercel Web Analytics (les événements personnalisés demandent l'offre Pro).
 *
 *   /top/burger                      arrivées directes
 *   /top/burger/ami                  arrivées par « Montrer mon top »
 *   /top/burger/devine               arrivées par « Faire deviner mon top »
 *   /top/burger/etape/duels          a lancé ses duels
 *   /top/burger/etape/fini           a son top (arrivé seul)
 *   /top/burger/etape/fini-ami       a son top (venu d'un ami)
 *   /top/burger/etape/envoi          a montré son top (lien ou image)
 *   /top/burger/etape/envoi-devine   a envoyé son top à deviner
 *   /top/burger/etape/devine-fini    a deviné le top d'un ami jusqu'au bout
 *   /top/burger/etape/envoi-score    a partagé son score
 *   /top/burger/etape/deuxieme-top   avait déjà fait un autre top
 *   /duel                            arrivées sur le duel du jour
 *   /duel/etape/vote                 a voté
 *   /duel/etape/envoi                a partagé la question
 *
 * Liens de la famille : ajouter ?famille=1. Rien n'est compté sur ce navigateur,
 * et les liens partagés depuis là gardent la marque.
 */
export type Etape = 'duels' | 'fini' | 'fini-ami' | 'envoi' | 'envoi-devine' | 'devine-fini' | 'envoi-score' | 'deuxieme-top';

const KEY = 'dr-top-non-compte';

export function isUncounted(): boolean {
  if (typeof window === 'undefined') return false;
  const fromUrl = new URLSearchParams(window.location.search).has('famille');
  try {
    if (fromUrl) localStorage.setItem(KEY, '1');
    return fromUrl || localStorage.getItem(KEY) === '1';
  } catch {
    return fromUrl;
  }
}

export function countStep(plat: string, etape: Etape): void {
  if (isUncounted()) return;
  pageview({ route: `/top/[plat]/etape/${etape}`, path: `/top/${plat}/etape/${etape}` });
}

export function countDuel(etape: 'vote' | 'envoi'): void {
  if (isUncounted()) return;
  pageview({ route: `/duel/etape/${etape}`, path: `/duel/etape/${etape}` });
}
