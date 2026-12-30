import { pageview } from '@vercel/analytics';
import { getSupabaseBrowser } from '@/lib/supabaseBrowser';
import { cleAvis, type Avis, type TousAvis } from './carte';

/**
 * Avis de /vege (migration 226), appelés depuis le navigateur : la base limite les
 * envois par adresse réseau, lue dans la requête. Sans la migration ou hors ligne,
 * la liste marche quand même, sans avis.
 */
export type Verdict = 'bon' | 'triste' | 'parti';
const ID = 'dr-vege-id';
const MIENS = 'dr-vege-avis';

function lire<T>(cle: string, defaut: T): T {
  try {
    return JSON.parse(localStorage.getItem(cle) ?? '') as T;
  } catch {
    return defaut;
  }
}
function garder(cle: string, v: unknown) {
  try {
    localStorage.setItem(cle, JSON.stringify(v));
  } catch {
    /* stockage bloqué : l'avis part, il ne sera pas rappelé ici */
  }
}
let id: string | null = null;
function moi(): string {
  id ??= lire<string | null>(ID, null);
  if (!id) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (o) => o.toString(16).padStart(2, '0')).join('');
    garder(ID, id);
  }
  return id;
}

export const mesAvis = () => lire<Record<string, Verdict>>(MIENS, {});

async function rpc(nom: string, params: Record<string, string | null> = {}): Promise<unknown> {
  const base = getSupabaseBrowser();
  if (!base) return undefined;
  const ctrl = new AbortController();
  const minuteur = setTimeout(() => ctrl.abort(), 8000);
  const { data, error } = await base.rpc(nom, params).abortSignal(ctrl.signal);
  clearTimeout(minuteur);
  return error ? undefined : data;
}

export async function lireAvis(): Promise<TousAvis> {
  const data = (await rpc('get_veg_votes')) as ({ r: string; d: string } & Avis)[] | undefined;
  return new Map((Array.isArray(data) ? data : []).map((x) => [cleAvis(x.r, x.d), { bon: x.bon, triste: x.triste, parti: x.parti }]));
}

/** `verdict` null : retire l'avis. Faux si rien n'a été enregistré. */
export async function donnerAvis(resto: string, plat: string, verdict: Verdict | null): Promise<boolean> {
  const ok = (await rpc('vote_veg', { p_restaurant: resto, p_dish: plat, p_verdict: verdict ?? 'rien', p_voter: moi() })) === true;
  if (ok) {
    const miens = mesAvis();
    if (verdict && !Object.keys(miens).length) pageview({ route: '/vege/etape/avis', path: '/vege/etape/avis' });
    if (verdict) miens[cleAvis(resto, plat)] = verdict;
    else delete miens[cleAvis(resto, plat)];
    garder(MIENS, miens);
  }
  return ok;
}

export const proposer = async (lieu: string, plat: string) => (await rpc('suggest_veg', { p_place: lieu, p_dish: plat || null })) === true;
