import type { Dish } from '@/lib/top/duels';
import styles from './top.module.css';

export default function Ranking({ dishes }: { dishes: Dish[] }) {
  return (
    <ol className={styles.ranking}>
      {dishes.map((d, i) => (
        <li key={i} className={i ? undefined : styles.first}>
          <span className={`${styles.display} ${styles.rank}`}>{i + 1}</span>
          <span className={styles.dish}>
            <strong>{d.name}</strong>
            {d.place && <span>{d.place}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
