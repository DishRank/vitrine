'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { countRight, de, makeQuestions, verdict } from '@/lib/top/devine';
import { MIN_DISHES } from '@/lib/top/duels';
import { decodeTop, type SharedTop } from '@/lib/top/lien';
import { countStep, isUncounted } from '@/lib/top/mesure';
import { COPIED, shareLink } from '@/lib/top/partage';
import { PLATS } from '@/lib/top/plats';
import DuelScreen from '../DuelScreen';
import Ranking from '../Ranking';
import TopGame from '../TopGame';
import styles from '../top.module.css';

type Step = 'intro' | 'play' | 'score' | 'mine';

export default function GuessGame({ plat }: { plat: string }) {
  const p = PLATS[plat];
  const [step, setStep] = useState<Step>('intro');
  const [ready, setReady] = useState(false);
  const [hash, setHash] = useState('');
  const [guesses, setGuesses] = useState<number[]>([]);
  const [message, setMessage] = useState('');
  const titleRef = useRef<HTMLHeadingElement>(null);

  // Le fragment n'est lisible que dans le navigateur.
  useEffect(() => {
    isUncounted();
    const load = () => {
      setHash(window.location.hash.replace(/^#/, ''));
      setGuesses([]);
      setStep('intro');
      setReady(true);
    };
    load();
    window.addEventListener('hashchange', load);
    return () => window.removeEventListener('hashchange', load);
  }, []);

  const friend: SharedTop | null = useMemo(() => {
    const top = decodeTop(hash);
    return top && top.dishes.length >= MIN_DISHES ? top : null;
  }, [hash]);
  const questions = useMemo(() => (friend ? makeQuestions(friend.dishes, hash) : []), [friend, hash]);

  const go = (next: Step) => {
    setMessage('');
    setStep(next);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
  };

  const who = friend?.by || 'ton ami';
  const total = questions.length;

  if (step === 'mine') return <TopGame plat={plat} fromFriend skipIntro />;

  if (step === 'play' && guesses.length < total) {
    const n = guesses.length;
    return (
      <DuelScreen
        id={String(n)}
        question={`${friend?.by || 'Ton ami'} préfère ${p.feminin ? 'laquelle' : 'lequel'}\u00a0?`}
        pair={questions[n].pair}
        value={n + 1}
        total={total}
        progressLabel="Questions"
        titleRef={titleRef}
        onChoose={(side) => {
          const next = [...guesses, side];
          setGuesses(next);
          if (next.length === total) {
            countStep(plat, 'devine-fini');
            go('score');
          }
        }}
        onBack={() => (n ? setGuesses(guesses.slice(0, -1)) : go('intro'))}
      />
    );
  }

  if (step === 'score' && friend) {
    const right = countRight(questions, guesses);
    const wrong = questions.filter((q, i) => q.correct !== guesses[i]);
    const send = async () => {
      const url = `${window.location.origin}/top/${plat}/devine${isUncounted() ? '?famille=1' : ''}#${hash}`;
      const whose = friend.by ? `au top ${p.pluriel} ${de(friend.by)}` : `à ce top ${p.pluriel}`;
      const result = await shareLink(`J’ai eu ${right} sur ${total} ${whose}. Tu fais mieux\u00a0?`, url);
      if (result === 'partage' || result === 'copie') countStep(plat, 'envoi-score');
      if (result === 'copie') setMessage(COPIED);
    };
    return (
      <main className={`${styles.page} ${styles.gold}`}>
        <div className={styles.wrap}>
          <h1 ref={titleRef} tabIndex={-1} className={`${styles.display} ${styles.score}`}>
            {right} sur {total}
          </h1>
          <p className={styles.verdict}>{verdict(right, total, who)}</p>

          <div className={styles.share}>
            <button className={styles.primary} onClick={() => go('mine')}>
              Faire deviner le mien
            </button>
            <button className={styles.secondary} onClick={send}>
              Envoyer mon score
            </button>
            <p className={styles.message} role="status">
              {message}
            </p>
          </div>

          {wrong.length > 0 && (
            <section className={styles.versus} aria-labelledby="erreurs">
              <h2 id="erreurs" className={styles.display}>
                {wrong.length > 1 ? 'Tes erreurs' : 'Ton erreur'}
              </h2>
              <ul className={styles.wrong}>
                {wrong.map((q, i) => (
                  <li key={i}>
                    <strong>{q.pair[q.correct].name}</strong> passe avant {q.pair[1 - q.correct].name}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <h2 className={`${styles.display} ${styles.reveal}`}>
            {friend.by ? `Le vrai top ${de(friend.by)}` : 'Le vrai top'}
          </h2>
          <Ranking dishes={friend.dishes} />
        </div>
      </main>
    );
  }

  return (
    <main className={`${styles.page} ${styles.gold}`}>
      <div className={styles.wrap}>
        <h1 ref={titleRef} tabIndex={-1} className={`${styles.display} ${styles.title}`}>
          {!ready || friend
            ? friend?.by
              ? `Devine le top ${p.pluriel} ${de(friend.by)}`
              : `Devine son top ${p.pluriel}`
            : 'Ce lien est incomplet'}
        </h1>
        {friend && (
          <>
            <p className={styles.lede}>
              {friend.by || 'Ton ami'} a classé {friend.dishes.length} {p.pluriel}. {total} questions pour voir si tu {friend.by ? 'connais' : 'devines'} ses goûts.
            </p>
            <div className={styles.share}>
              <button className={styles.primary} onClick={() => go('play')}>
                C’est parti
              </button>
              <p className={styles.small}>Une minute, sans compte.</p>
            </div>
          </>
        )}
        {ready && !friend && (
          <>
            <p className={styles.lede}>Il manque le top de ton ami. Tu peux quand même faire le tien.</p>
            <div className={styles.share}>
              <button className={styles.primary} onClick={() => go('mine')}>
                Faire le mien
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
