'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_STORE_URL, PLAY_STORE_URL } from '@/lib/downloadLinks';
import { estHier, lireDuel, nbVotes, question, verdict, voter, type Choix, type Duel, type Lecture } from '@/lib/top/duelDuJour';
import { countDuel, isUncounted } from '@/lib/top/mesure';
import { COPIED, shareLink } from '@/lib/top/partage';
import styles from '../top/[plat]/top.module.css';
import duelStyles from './duel.module.css';

const COTES: Choix[] = ['a', 'b'];

const PANNES = {
  aucun: { titre: 'Pas de duel aujourd’hui', texte: 'En attendant le prochain, fais ton top.' },
  indisponible: { titre: 'Le duel ne répond pas', texte: 'Réessaie dans un instant.' },
  'hors-ligne': { titre: 'Tu es hors ligne', texte: 'Le duel s’affichera au retour du réseau.' },
};

export default function DuelDuJour() {
  const [etat, setEtat] = useState<Lecture | 'chargement'>('chargement');
  const [envoi, setEnvoi] = useState<Choix | null>(null);
  const [message, setMessage] = useState('');
  const titleRef = useRef<HTMLHeadingElement>(null);
  /** Numéro de la dernière lecture : une réponse dépassée est ignorée. */
  const lecture = useRef(0);

  const charger = useCallback(async () => {
    const n = ++lecture.current;
    const lu = await lireDuel();
    if (n !== lecture.current) return;
    // Un duel déjà affiché reste à l'écran si une relecture échoue.
    setEtat((avant) => (typeof avant === 'object' && (lu === 'indisponible' || lu === 'hors-ligne') ? avant : lu));
  }, []);

  // Relu au retour sur l'onglet (il est peut-être resté ouvert depuis hier) et
  // au retour du réseau.
  useEffect(() => {
    isUncounted(); // mémorise ?famille=1 avant le premier envoi
    const relire = () => {
      if (document.visibilityState === 'visible') void charger();
    };
    relire();
    document.addEventListener('visibilitychange', relire);
    window.addEventListener('online', relire);
    return () => {
      document.removeEventListener('visibilitychange', relire);
      window.removeEventListener('online', relire);
    };
  }, [charger]);

  const montrerTitre = () => {
    window.scrollTo(0, 0);
    requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
  };

  const choisir = async (duel: Duel, choix: Choix) => {
    if (envoi) return;
    setMessage('');
    setEnvoi(choix);
    const vote = await voter(duel.id, choix);
    if (vote?.ok) {
      lecture.current++; // une lecture partie avant le vote ne doit pas l'effacer
      setEtat({ ...duel, my_choice: choix, votes: vote.votes, pct_a: vote.pct_a ?? null });
      countDuel('vote');
      montrerTitre();
    } else if (!vote) {
      setMessage(navigator.onLine ? 'Ton vote n’est pas parti. Réessaie.' : 'Pas de réseau : ton vote n’est pas parti.');
    } else if (vote.raison === 'limite') {
      setMessage('Trop de votes depuis ce réseau aujourd’hui.');
    } else {
      await charger();
      setMessage(vote.raison === 'ferme' ? 'Ce duel est terminé. Voici celui du jour.' : 'Tu avais déjà voté.');
      montrerTitre();
    }
    setEnvoi(null);
  };

  const partager = async (duel: Duel) => {
    const url = `${window.location.origin}/duel${isUncounted() ? '?famille=1' : ''}`;
    const result = await shareLink(question(duel), url);
    if (result === 'partage' || result === 'copie') countDuel('envoi');
    if (result === 'copie') setMessage(COPIED);
  };

  const live = (
    <p className={styles.message} role="status">
      {message}
    </p>
  );

  if (etat === 'chargement' || (typeof etat === 'object' && !etat.my_choice)) {
    const duel = typeof etat === 'object' ? etat : null;
    return (
      <main className={`${styles.page} ${styles.dark}`}>
        <div className={styles.duelWrap}>
          <div className={duelStyles.head}>
            <span>Le duel du jour</span>
            {duel && duel.votes > 0 && <span className={styles.count}>{nbVotes(duel.votes)}</span>}
          </div>
          <h1 ref={titleRef} tabIndex={-1} className={`${styles.display} ${styles.question}`}>
            Tu préfères quoi ?
          </h1>
          <div className={styles.duel} key={duel?.id} aria-busy={!duel || !!envoi}>
            {COTES.map((c, i) => (
              <button
                key={c}
                className={`${styles.side} ${i ? styles.sideB : styles.sideA} ${envoi && envoi !== c ? duelStyles.faded : ''}`}
                disabled={!duel}
                aria-label={duel ? undefined : 'Chargement'}
                onClick={() => duel && choisir(duel, c)}
              >
                <span className={`${styles.display} ${styles.sideName}`}>{duel?.[c]}</span>
              </button>
            ))}
            <span className={`${styles.display} ${styles.or}`} aria-hidden="true">
              ou
            </span>
          </div>
          {live}
          {!duel && <div className={duelStyles.place} />}
          {duel?.veille && <Resultat duel={duel} />}
        </div>
      </main>
    );
  }

  if (typeof etat === 'string') {
    const { titre, texte } = PANNES[etat];
    return (
      <main className={`${styles.page} ${styles.gold}`}>
        <div className={styles.wrap}>
          <h1 className={`${styles.display} ${styles.title}`}>{titre}</h1>
          <p className={styles.lede}>{texte}</p>
          <div className={styles.share}>
            {etat !== 'aucun' && (
              <button
                className={styles.primary}
                onClick={() => {
                  setEtat('chargement');
                  void charger();
                }}
              >
                Réessayer
              </button>
            )}
            <a className={`${etat === 'aucun' ? styles.primary : styles.secondary} ${duelStyles.button}`} href="/top/burger">
              Fais ton top burgers
            </a>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className={`${styles.page} ${styles.gold}`}>
      <div className={styles.wrap}>
        <h1 ref={titleRef} tabIndex={-1} className={`${styles.display} ${styles.title}`}>
          {question(etat)}
        </h1>
        <ul className={duelStyles.choices}>
          {COTES.map((c) => (
            <li key={c} className={etat.my_choice === c ? duelStyles.mine : undefined}>
              {etat.pct_a !== null && (
                <span className={duelStyles.fill} style={{ width: `${c === 'a' ? etat.pct_a : 100 - etat.pct_a}%` }} />
              )}
              <strong>{etat[c]}</strong>
              {etat.my_choice === c && <span className={duelStyles.tag}>Ton vote</span>}
              {etat.pct_a !== null && (
                <b className={styles.display}>{c === 'a' ? etat.pct_a : 100 - etat.pct_a} %</b>
              )}
            </li>
          ))}
        </ul>
        <p className={styles.verdict}>
          {`${verdict(etat)} ${nbVotes(etat.votes)}, ouvert jusqu’à minuit.`.trim()}
        </p>
        <div className={styles.share}>
          <button className={styles.primary} onClick={() => partager(etat)}>
            Poser la question à un ami
          </button>
          {live}
        </div>
        {etat.veille && <Resultat duel={etat} />}
        <nav className={styles.others} aria-label="Autres jeux">
          <a href="/top/burger">Fais ton top burgers</a>
        </nav>
        <footer className={styles.foot}>
          <p>DishRank note les plats, pas les restos.</p>
          <p>
            <a href={APP_STORE_URL}>App Store</a> <a href={PLAY_STORE_URL}>Google Play</a>
          </p>
        </footer>
      </div>
    </main>
  );
}

/** Le dernier duel terminé, s'il a eu des votes. */
function Resultat({ duel }: { duel: Duel }) {
  const v = duel.veille!;
  if (v.pct_a === null) return null;
  return (
    <section className={duelStyles.result} aria-labelledby="veille">
      <h2 id="veille">
        {estHier(duel, v) ? 'Hier' : 'Dernier duel'} : {question(v)}
      </h2>
      <ul>
        {([[v.a, v.pct_a], [v.b, 100 - v.pct_a]] as const).map(([plat, pct]) => (
          <li key={plat}>
            <span>{plat}</span>
            <strong className={styles.display}>{pct} %</strong>
            <span className={duelStyles.bar} style={{ width: `${pct}%` }} />
          </li>
        ))}
      </ul>
      <p>{nbVotes(v.votes)}</p>
    </section>
  );
}
