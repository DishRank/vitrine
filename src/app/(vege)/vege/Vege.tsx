'use client';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  chercher, chercherVege, cleAvis, DEPART, enEuros, enKm, moisReleve, RESTOS, ZONES,
  type Avis, type Filtres, type Genre, type Plat, type TousAvis, type Trouve,
} from '@/lib/vege/carte';
import { donnerAvis, lireAvis, mesAvis, proposer, type Verdict } from '@/lib/vege/avis';
import s from './vege.module.css';

const GENRES: [Genre, string][] = [
  ['plat', 'Plats'], ['sandwich', 'Burgers, sandwichs'], ['pizza', 'Pizzas'], ['salade', 'Salades'], ['petit', 'À grignoter'],
];
const PRIX = [12, 15, 20];
const PAGE = 20;
const TOTAL = chercher(RESTOS, DEPART, new Map()).length;

const plan = (r: { nom: string; adr: string }) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.nom} ${r.adr}`)}`;

export default function Vege() {
  const [f, setF] = useState<Filtres>(DEPART);
  const [avis, setAvis] = useState<TousAvis>(new Map());
  // L'ordre de la liste suit les avis reçus au chargement : elle ne bouge pas quand on juge.
  const [recus, setRecus] = useState<TousAvis>(new Map());
  const [miens, setMiens] = useState<Record<string, Verdict>>({});
  const [combien, setCombien] = useState(PAGE);
  const [partage, setPartage] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [cherche, setCherche] = useState(false);
  const [entiers, setEntiers] = useState(false);

  useEffect(() => {
    // Lu après l'affichage : la page est la même pour tous côté serveur.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMiens(mesAvis());
    const params = new URLSearchParams(window.location.search);
    setPartage(params.get('r'));
    // Liens de l'accueil : la page s'ouvre déjà filtrée.
    const voir = params.get('voir');
    if (voir === 'vegan') setF((x) => ({ ...x, vegan: true }));
    if (voir === 'burgers') setF((x) => ({ ...x, genres: ['sandwich'] }));
    if (voir === 'restos') setEntiers(true);
    void lireAvis().then((lus) => {
      setRecus(lus);
      setAvis(lus);
    });
  }, []);

  const texte = useDeferredValue(f.texte);
  const trouves = useMemo(() => chercher(RESTOS, { ...f, texte }, recus), [f, texte, recus]);
  const vege = useMemo(() => chercherVege({ ...f, texte }), [f, texte]);
  const cible = entiers || !!(f.zone || f.ici || texte.trim());
  const envoye = useMemo<Trouve | null>(() => {
    const resto = partage ? RESTOS.find((r) => r.id === partage) : null;
    return resto ? { resto, plats: resto.plats.filter((p) => p.niveau > 0 || resto.plats.every((x) => !x.niveau)), autres: 0, km: null } : null;
  }, [partage]);

  const changer = (x: Partial<Filtres>) => {
    setF((avant) => ({ ...avant, ...x }));
    setCombien(PAGE);
    setMessage('');
  };
  const autour = () => {
    if (f.ici) return changer({ ici: null });
    if (!navigator.geolocation) return setMessage('Ton navigateur ne donne pas ta position. Choisis un quartier.');
    setCherche(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setCherche(false);
        changer({ ici: { lat: p.coords.latitude, lng: p.coords.longitude }, zone: '' });
      },
      () => {
        setCherche(false);
        setMessage('Position refusée. Choisis un quartier.');
      },
      { timeout: 10000, maximumAge: 300000 }
    );
  };

  const juger = async (resto: string, plat: Plat, verdict: Verdict) => {
    const cle = cleAvis(resto, plat.cle);
    const avant = miens[cle];
    const nouveau = avant === verdict ? null : verdict;
    setMessage('');
    if (!(await donnerAvis(resto, plat.cle, nouveau))) {
      setMessage('Ton avis n’est pas parti. Réessaie.');
      return;
    }
    setMiens(mesAvis());
    setAvis((tous) => {
      const a: Avis = { ...(tous.get(cle) ?? { bon: 0, triste: 0, parti: 0 }) };
      if (avant) a[avant] = Math.max(0, a[avant] - 1);
      if (nouveau) a[nouveau] += 1;
      return new Map(tous).set(cle, a);
    });
  };

  const envoyer = async (t: Trouve) => {
    const p = t.plats[0];
    const url = `${window.location.origin}/vege?r=${t.resto.id}`;
    const text = `On va chez ${t.resto.nom} ? En végé, il y a : ${p.nom}${p.prix ? ` (${enEuros(p.prix)})` : ''}.`;
    try {
      if (navigator.share) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setMessage('Lien copié.');
      }
    } catch {
      /* partage annulé */
    }
  };

  const fiche = (t: Trouve) => (
    <Fiche key={t.resto.id} t={t} avis={avis} miens={miens} juger={juger} envoyer={envoyer} />
  );

  return (
    <main className={s.page}>
      <header className={s.head}>
        <h1>Végé à Lyon, sans salade triste</h1>
        <p>
          De vrais plats végé dans {TOTAL} restos, surtout là où tes amis mangent de la viande. Tu en as goûté un ? Dis s’il
          vaut le coup.
        </p>
      </header>

      {envoye ? (
        <section className={s.envoye} aria-label="Le resto qu’on t’a envoyé">
          <h2>On t’a envoyé ce resto</h2>
          <ul className={s.liste}>{fiche(envoye)}</ul>
        </section>
      ) : null}

      <section className={s.filtres} aria-label="Filtres">
        <div className={s.duo}>
          <button className={s.ici} aria-pressed={!!f.ici} onClick={autour}>
            {cherche ? 'Je te cherche…' : 'Autour de moi'}
          </button>
          <select aria-label="Quartier" value={f.zone} onChange={(e) => changer({ zone: e.target.value, ici: null })}>
            <option value="">Quartier</option>
            {ZONES.map((z) => (
              <option key={z} value={z}>{z === 'Autour' ? 'Autour de Lyon' : z}</option>
            ))}
          </select>
        </div>
        <input
          type="search" value={f.texte} onChange={(e) => changer({ texte: e.target.value })}
          placeholder="Un resto, un plat, une rue" aria-label="Chercher un resto, un plat ou une rue"
        />
        <div className={s.puces}>
          {GENRES.map(([g, nom]) => (
            <button
              key={g} aria-pressed={f.genres.includes(g)}
              onClick={() => changer({ genres: f.genres.includes(g) ? f.genres.filter((x) => x !== g) : [...f.genres, g] })}
            >
              {nom}
            </button>
          ))}
          <button aria-pressed={f.vegan} onClick={() => changer({ vegan: !f.vegan })}>Vegan</button>
          {PRIX.map((p) => (
            <button key={p} aria-pressed={f.prixMax === p} onClick={() => changer({ prixMax: f.prixMax === p ? null : p })}>
              {p} € max
            </button>
          ))}
        </div>
        {f.vegan ? null : (
          <label className={s.case}>
            <input type="checkbox" checked={f.aConfirmer} onChange={(e) => changer({ aConfirmer: e.target.checked })} />
            <span>Ajouter les plats sans viande que la carte n’annonce pas végé, à confirmer sur place</span>
          </label>
        )}
      </section>

      {vege.length ? (
        <details className={s.entiers} open={cible} key={String(cible)}>
          <summary>{vege.length > 1 ? `${vege.length} restos végé` : 'Un resto végé'}{f.zone && f.zone !== 'Autour' ? `, ${f.zone}` : ''}</summary>
          <ul>
            {vege.map((r) => (
              <li key={r.id}>
                <a href={plan(r)} target="_blank" rel="noopener noreferrer">{r.nom}{r.vegan ? <em>vegan</em> : null}</a>
                <span>{r.km !== null ? enKm(r.km) : r.zone}</span>
                <small>{r.adr}</small>
              </li>
            ))}
          </ul>
          <p>D’après le guide Visiter Lyon de 2026. Carte et prix pas encore relevés.</p>
        </details>
      ) : null}

      <p className={s.compte} role="status">
        {message || `${trouves.length} resto${trouves.length > 1 ? 's' : ''} avec un plat végé`}
      </p>
      {trouves.length ? (
        <ul className={s.liste}>{trouves.slice(0, combien).map(fiche)}</ul>
      ) : (
        <div className={s.vide}>
          <p>Rien avec ces filtres.</p>
          <button onClick={() => changer({ ...DEPART })}>Tout effacer</button>
        </div>
      )}
      {trouves.length > combien ? (
        <button className={s.plus} onClick={() => setCombien(combien + PAGE)}>Voir {Math.min(PAGE, trouves.length - combien)} restos de plus</button>
      ) : null}

      <Proposer />
      <footer className={s.pied}>
        <p>
          Plats lus sur les cartes des restos, la plupart relevées en septembre 2026. Sous chaque resto, le mois du relevé. Une carte change : si un plat a disparu,
          signale-le. Ce n’est pas un guide pour les allergies, et une présure ou un bouillon ne se voit pas sur une carte :
          demande au resto.
        </p>
        <p>Avis anonymes : sans compte, et ton adresse réseau n’est pas gardée.</p>
        <p>Une page de <a href="https://dishrank.fr">DishRank</a>, qui note les plats, pas les restos. C’est votre resto ? <a href="mailto:contact@dishrank.fr">Écrivez-nous</a>.</p>
      </footer>
    </main>
  );
}

function Fiche({ t, avis, miens, juger, envoyer }: {
  t: Trouve; avis: TousAvis; miens: Record<string, Verdict>;
  juger: (resto: string, plat: Plat, v: Verdict) => void; envoyer: (t: Trouve) => void;
}) {
  const { resto, plats, km } = t;
  const [tout, setTout] = useState(false);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const montres = tout ? plats : plats.slice(0, 3);
  return (
    <li className={s.fiche}>
      <div className={s.titre}>
        <h3>{resto.nom}</h3>
        <span>{km !== null ? enKm(km) : resto.zone === 'Autour' ? '' : resto.zone}</span>
      </div>
      <p className={s.adr}>{resto.adr}</p>
      <ul className={s.plats}>
        {montres.map((p) => {
          const cle = cleAvis(resto.id, p.cle);
          const a = avis.get(cle);
          const mien = miens[cle];
          return (
            <li key={p.cle}>
              <button className={s.plat} aria-expanded={ouvert === p.cle} onClick={() => setOuvert(ouvert === p.cle ? null : p.cle)}>
                <span className={s.nom}>
                  {p.nom}
                  {p.niveau === 2 ? <em>vegan</em> : p.niveau === 0 ? <em className={s.doute}>à confirmer</em> : null}
                </span>
                <span className={s.prix}>{p.prix ? enEuros(p.prix) : ''}</span>
                {p.detail ? <span className={s.detail}>{p.detail}</span> : null}
                <span className={s.total}>{resume(a) ?? 'Tu l’as goûté ?'}</span>
              </button>
              {ouvert === p.cle ? (
                <div className={s.verdicts} role="group" aria-label={`Ton avis sur ${p.nom}`}>
                  {([['bon', 'Vraie assiette'], ['triste', 'Triste'], ['parti', 'Plus à la carte']] as const).map(([v, nom]) => (
                    <button key={v} aria-pressed={mien === v} onClick={() => juger(resto.id, p, v)}>{nom}</button>
                  ))}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {plats.length > 3 && !tout ? (
        <button className={s.lien} onClick={() => setTout(true)}>Voir les {plats.length} plats végé</button>
      ) : null}
      <div className={s.actions}>
        <a href={plan(resto)} target="_blank" rel="noopener noreferrer">Y aller</a>
        <button onClick={() => envoyer(t)}>Envoyer au groupe</button>
        <small>{moisReleve(resto.releve)}</small>
      </div>
    </li>
  );
}

/** Des nombres, jamais une note : « 3 vraie assiette, 1 triste ». */
function resume(a: Avis | undefined): string | null {
  if (!a) return null;
  const bouts = [a.bon ? `${a.bon} vraie assiette` : '', a.triste ? `${a.triste} triste` : '', a.parti ? `${a.parti} plus à la carte` : ''].filter(Boolean);
  return bouts.length ? bouts.join(', ') : null;
}

function Proposer() {
  const [lieu, setLieu] = useState('');
  const [plat, setPlat] = useState('');
  const [etat, setEtat] = useState<'' | 'envoi' | 'merci' | 'rate'>('');
  return (
    <form
      className={s.proposer}
      onSubmit={async (e) => {
        e.preventDefault();
        if (lieu.trim().length < 2 || etat === 'envoi') return;
        setEtat('envoi');
        const ok = await proposer(lieu.trim(), plat.trim());
        setEtat(ok ? 'merci' : 'rate');
        if (ok) {
          setLieu('');
          setPlat('');
        }
      }}
    >
      <h2>Il manque une adresse ?</h2>
      <label>Resto<input value={lieu} onChange={(e) => setLieu(e.target.value)} maxLength={80} required /></label>
      <label>Plat végé (facultatif)<input value={plat} onChange={(e) => setPlat(e.target.value)} maxLength={120} /></label>
      <button disabled={etat === 'envoi'}>Proposer</button>
      <p role="status">{etat === 'merci' ? 'Merci. On vérifie, puis on l’ajoute.' : etat === 'rate' ? 'Ça n’est pas parti. Réessaie.' : ''}</p>
    </form>
  );
}
