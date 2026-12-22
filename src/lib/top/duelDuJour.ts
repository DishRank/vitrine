import { getSupabaseBrowser } from '@/lib/supabaseBrowser';

/**
 * « Le duel du jour » (/duel) : deux fonctions de la base (migrations 221, 223),
 * partagées avec l'appli.
 *
 * Appelées depuis le navigateur, comme les votes de sortie (lib/outing/client),
 * et non par une route du site : la base limite les votes par adresse réseau,
 * lue dans la requête. Derrière une route, tout le monde voterait depuis
 * l'adresse de notre serveur.
 *
 * La part de chaque plat n'arrive qu'après son propre vote : avant, seulement le
 * nombre de votes.
 */
export type Choix = 'a' | 'b';

type Deux = { id: string; day: string; a: string; b: string; votes: number };
/** `pct_a` : null si personne n'a voté. */
export type Veille = Deux & { pct_a: number | null };
export type Duel = Deux & { my_choice: Choix | null; pct_a: number | null; veille: Veille | null };

export type Lecture = Duel | 'aucun' | 'indisponible' | 'hors-ligne';
export type Vote = { ok: boolean; raison: null | 'deja_vote' | 'ferme' | 'limite'; votes: number; pct_a?: number | null };

const KEY = 'dr-duel-votant';
const DELAI_MS = 8000;
/** Gardé en mémoire si le stockage est bloqué : même identifiant pour la visite. */
let votant: string | null = null;

function votantConnu(): string | null {
  try {
    votant ??= localStorage.getItem(KEY);
  } catch {
    /* stockage bloqué */
  }
  return votant;
}

/** Identifiant tiré au hasard, créé au premier vote seulement. La base n'en garde qu'une empreinte. */
function monVotant(): string {
  const connu = votantConnu();
  if (connu) return connu;
  votant = Array.from(crypto.getRandomValues(new Uint8Array(16)), (o) => o.toString(16).padStart(2, '0')).join('');
  try {
    localStorage.setItem(KEY, votant);
  } catch {
    /* stockage bloqué */
  }
  return votant;
}

/** `undefined` : pas de base configurée, panne, ou pas de réponse à temps. */
async function rpc(nom: string, params: Record<string, string | null>): Promise<unknown> {
  const base = getSupabaseBrowser();
  if (!base) return undefined;
  const ctrl = new AbortController();
  const minuteur = setTimeout(() => ctrl.abort(), DELAI_MS);
  const { data, error } = await base.rpc(nom, params).abortSignal(ctrl.signal);
  clearTimeout(minuteur);
  return error ? undefined : data;
}

export async function lireDuel(): Promise<Lecture> {
  const data = await rpc('get_duel_du_jour', { p_voter: votantConnu() });
  if (data === undefined) return navigator.onLine ? 'indisponible' : 'hors-ligne';
  return (data as Duel | null) ?? 'aucun';
}

/** null : le vote n'est pas arrivé, ou sa réponse s'est perdue (revoter est sans risque). */
export async function voter(duel: string, choix: Choix): Promise<Vote | null> {
  const data = await rpc('vote_duel_du_jour', { p_duel: duel, p_choice: choix, p_voter: monVotant() });
  return (data as Vote | null | undefined) ?? null;
}

/** « Frangipane ou brioche des rois ? » */
export const question = (d: Pick<Deux, 'a' | 'b'>) =>
  `${d.a} ou ${d.b.charAt(0).toLowerCase()}${d.b.slice(1)}\u00a0?`;

/** « Comme la majorité » : ma place parmi les votants. */
export function verdict(d: Pick<Duel, 'my_choice' | 'votes' | 'pct_a'>): string {
  if (d.pct_a === null || !d.my_choice) return '';
  const moi = d.my_choice === 'a' ? d.pct_a : 100 - d.pct_a;
  if (d.votes <= 1) return 'Tu ouvres le bal.';
  if (moi === 50) return 'Égalité parfaite.';
  return moi > 50 ? 'Comme la majorité.' : 'À contre-courant.';
}

export const nbVotes = (n: number) => `${n} vote${n > 1 ? 's' : ''}`;

/** Le dernier duel terminé date-t-il bien d'hier ? (Un jour peut ne pas avoir de duel.) */
export const estHier = (duel: Duel, veille: Veille) => Date.parse(duel.day) - Date.parse(veille.day) === 86_400_000;
