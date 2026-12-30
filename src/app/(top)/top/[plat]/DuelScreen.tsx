import type { RefObject } from 'react';
import type { Dish } from '@/lib/top/duels';
import styles from './top.module.css';

/** Écran plein de deux plats à départager : ses propres duels, ou ceux d'un ami à deviner. */
export default function DuelScreen({
  id,
  question,
  pair,
  value,
  total,
  progressLabel,
  count = `${value} sur ${total}`,
  titleRef,
  onChoose,
  onBack,
  onSkip,
}: {
  /** Change à chaque duel : rejoue l'animation d'entrée. */
  id: string;
  question: string;
  pair: [Dish, Dish];
  value: number;
  total: number;
  progressLabel: string;
  /** À côté de la barre ; par défaut « 2 sur 3 ». */
  count?: string;
  titleRef: RefObject<HTMLHeadingElement | null>;
  onChoose: (side: 0 | 1) => void;
  onBack: () => void;
  onSkip?: () => void;
}) {
  return (
    <main className={`${styles.page} ${styles.dark}`}>
      <div className={styles.duelWrap}>
        <div className={styles.duelHead}>
          <button className={styles.textBtn} onClick={onBack}>
            Retour
          </button>
          <progress className={styles.progress} value={value} max={total} aria-label={progressLabel} />
          <span className={styles.count}>{count}</span>
        </div>
        <h1 ref={titleRef} tabIndex={-1} className={`${styles.display} ${styles.question}`}>
          {question}
        </h1>
        <div className={styles.duel} key={id}>
          {pair.map((d, i) => (
            <button key={i} className={`${styles.side} ${i ? styles.sideB : styles.sideA}`} onClick={() => onChoose(i as 0 | 1)}>
              <span className={`${styles.display} ${styles.sideName}`}>{d.name}</span>
              {d.place && <span className={styles.sidePlace}>{d.place}</span>}
            </button>
          ))}
          <span className={`${styles.display} ${styles.or}`} aria-hidden="true">
            ou
          </span>
        </div>
        {onSkip && (
          <button className={styles.textBtn} onClick={onSkip}>
            Je ne sais plus
          </button>
        )}
      </div>
    </main>
  );
}
