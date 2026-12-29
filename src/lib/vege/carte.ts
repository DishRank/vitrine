import brut from '@/data/vege-lyon.json';
import entiers from '@/data/vege-restos.json';

/** Plats sans viande des cartes relevées à Lyon (scripts/vege). */
export type Genre = 'plat' | 'sandwich' | 'pizza' | 'salade' | 'petit';
/** 2 : annoncé vegan ; 1 : annoncé végé ; 0 : sans viande d'après son nom, à confirmer. */
export type Niveau = 0 | 1 | 2;
export type Plat = { nom: string; prix: number | null; genre: Genre; niveau: Niveau; cle: string; detail?: string };
export type Resto = {
  id: string; nom: string; adr: string; zone: string; lat: number; lng: number;
  /** Mois du relevé, « 2026-09 ». */
  releve: string;
  /** Nombre de plats sur toute la carte. */
  carte: number;
  plats: Plat[];
};

type Ligne = [string, number | null, Genre, Niveau, (string | null)?, string?];
export const RESTOS: Resto[] = (brut as unknown as (Omit<Resto, 'plats'> & { plats: Ligne[] })[]).map((r) => ({
  ...r,
  plats: r.plats.map(([nom, prix, genre, niveau, cle, detail]) => ({ nom, prix, genre, niveau, cle: cle ?? nom, detail })),
}));

/** Restos végé eux-mêmes : on les cherche en premier, même sans carte relevée. */
export type RestoVege = { id: string; nom: string; adr: string; zone: string; lat: number; lng: number; vegan: boolean };
export const RESTOS_VEGE: RestoVege[] = entiers;

export const ZONES = ['Lyon 1', 'Lyon 2', 'Lyon 3', 'Lyon 4', 'Lyon 5', 'Lyon 6', 'Lyon 7', 'Lyon 8', 'Lyon 9', 'Villeurbanne', 'Autour'];

export type Avis = { bon: number; triste: number; parti: number };
export type TousAvis = Map<string, Avis>;
export const cleAvis = (resto: string, plat: string) => `${resto}|${plat}`;

export type Filtres = {
  genres: Genre[];
  vegan: boolean;
  /** Ajoute les plats que la carte n'annonce pas comme végé. */
  aConfirmer: boolean;
  zone: string;
  prixMax: number | null;
  texte: string;
  ici: { lat: number; lng: number } | null;
};
export const DEPART: Filtres = { genres: ['plat', 'sandwich'], vegan: false, aConfirmer: false, zone: '', prixMax: null, texte: '', ici: null };

export type Trouve = { resto: Resto; plats: Plat[]; autres: number; km: number | null };

const plier = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function distance(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = Math.PI / 180;
  const x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r);
  return Math.hypot(x, (b.lat - a.lat) * r) * 6371;
}

/** Signalé absent par deux personnes de plus que celles qui l'ont mangé. */
export const disparu = (a: Avis | undefined) => !!a && a.parti >= 2 && a.parti > a.bon + a.triste;

export function chercher(restos: Resto[], f: Filtres, avis: TousAvis): Trouve[] {
  const mots = plier(f.texte).split(/\s+/).filter(Boolean);
  const trouves: Trouve[] = [];
  for (const resto of restos) {
    if (f.zone && resto.zone !== f.zone) continue;
    const parNom = mots.every((m) => plier(`${resto.nom} ${resto.adr}`).includes(m));
    const bons = resto.plats.filter(
      (p) =>
        f.genres.includes(p.genre) &&
        p.niveau >= (f.vegan ? 2 : f.aConfirmer ? 0 : 1) &&
        (f.prixMax === null || (p.prix !== null && p.prix <= f.prixMax)) &&
        !disparu(avis.get(cleAvis(resto.id, p.cle))) &&
        (parNom || mots.every((m) => plier(`${p.nom} ${p.detail ?? ''} ${resto.nom}`).includes(m)))
    );
    if (bons.length) {
      trouves.push({ resto, plats: bons, autres: resto.plats.length - bons.length, km: f.ici && distance(f.ici, resto) });
    }
  }
  const note = (t: Trouve) =>
    t.plats.reduce((n, p) => {
      const a = avis.get(cleAvis(t.resto.id, p.cle));
      return n + (a ? a.bon - a.triste : 0);
    }, 0);
  return trouves.sort((a, b) =>
    f.ici
      ? a.km! - b.km!
      : note(b) - note(a) || b.plats.filter((p) => p.genre === 'plat').length - a.plats.filter((p) => p.genre === 'plat').length || a.resto.nom.localeCompare(b.resto.nom, 'fr')
  );
}

export function chercherVege(f: Filtres): (RestoVege & { km: number | null })[] {
  const mots = plier(f.texte).split(/\s+/).filter(Boolean);
  return RESTOS_VEGE.filter(
    (r) => (!f.zone || r.zone === f.zone) && (!f.vegan || r.vegan) && mots.every((m) => plier(`${r.nom} ${r.adr}`).includes(m))
  )
    .map((r) => ({ ...r, km: f.ici && distance(f.ici, r) }))
    .sort((a, b) => (f.ici ? a.km! - b.km! : a.nom.localeCompare(b.nom, 'fr')));
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const moisReleve = (r: string) => `${MOIS[Number(r.slice(5, 7)) - 1]} ${r.slice(0, 4)}`;
export const enKm = (km: number) => (km < 1 ? `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m` : `${km.toFixed(1).replace('.', ',')} km`);
export const enEuros = (p: number) => `${p.toFixed(2).replace(/\.00$/, '').replace('.', ',')} €`;
