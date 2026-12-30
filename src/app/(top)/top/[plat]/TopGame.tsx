'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { APP_STORE_URL, PLAY_STORE_URL } from '@/lib/downloadLinks';
import {
  answer,
  biggestGap,
  compareTops,
  currentDuel,
  insertRound,
  isDone,
  MAX_DISHES,
  MIN_DISHES,
  placing,
  sameDish,
  startRound,
  type Dish,
  type Round,
} from '@/lib/top/duels';
import { de, tooEasy } from '@/lib/top/devine';
import { drawTopImage } from '@/lib/top/image';
import { cleanText, decodeTop, encodeTop, MAX_BY, MAX_NAME, type SharedTop } from '@/lib/top/lien';
import { countStep, isUncounted } from '@/lib/top/mesure';
import { COPIED, shareLink } from '@/lib/top/partage';
import { PLATS } from '@/lib/top/plats';
import DuelScreen from './DuelScreen';
import Ranking from './Ranking';
import styles from './top.module.css';

type Step = 'friend' | 'pick' | 'duel' | 'top';

const storeKey = (plat: string) => `dr-top:${plat}`;

/** Le top reste sur l'appareil ; navigation privée ou stockage plein : tant pis. */
function readSaved(plat: string): SharedTop | null {
  try {
    return decodeTop(localStorage.getItem(storeKey(plat)) ?? '');
  } catch {
    return null;
  }
}
function save(plat: string, top: SharedTop) {
  try {
    localStorage.setItem(storeKey(plat), encodeTop(top));
  } catch {
    /* rien à faire */
  }
}

const ordinal = (n: number, feminin: boolean) => (n === 1 ? (feminin ? '1re' : '1er') : `${n}e`);

/**
 * `fromFriend` : le top d'un ami est dans le fragment. `skipIntro` : il vient
 * d'être montré (fin de « Devine mon top »), on passe directement au sien.
 */
export default function TopGame({
  plat,
  fromFriend,
  skipIntro = false,
}: {
  plat: string;
  fromFriend: boolean;
  skipIntro?: boolean;
}) {
  const p = PLATS[plat];
  const e = p.feminin ? 'e' : '';
  const [step, setStep] = useState<Step>(fromFriend && !skipIntro ? 'friend' : 'pick');
  const [friend, setFriend] = useState<SharedTop | null>(null);
  const [ready, setReady] = useState(false);
  const [options, setOptions] = useState<Dish[]>(() => p.idees.map(([name, place]) => ({ name, place })));
  const [picked, setPicked] = useState<Dish[]>([]);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [top, setTop] = useState<Dish[]>([]);
  const [by, setBy] = useState('');
  const [message, setMessage] = useState('');
  const titleRef = useRef<HTMLHeadingElement>(null);
  const moreRef = useRef<HTMLFormElement>(null);

  // Lien d'un ami et top déjà fait : lisibles seulement dans le navigateur.
  useEffect(() => {
    isUncounted(); // mémorise ?famille=1 avant le premier envoi
    const load = () => {
      const saved = readSaved(plat);
      if (saved) {
        setTop(saved.dishes);
        setBy(saved.by);
      }
      const shared = fromFriend ? decodeTop(window.location.hash) : null;
      setFriend(shared);
      if (shared) {
        // Les plats de l'ami d'abord : sans plat en commun, rien à comparer.
        setOptions((prev) => [...shared.dishes, ...prev.filter((o) => !shared.dishes.some((d) => sameDish(d, o)))]);
      }
      if (shared && !skipIntro) {
        setStep('friend');
      } else if (saved && (!fromFriend || skipIntro)) {
        setStep('top');
      }
      setReady(true);
    };
    load();
    window.addEventListener('hashchange', load);
    return () => window.removeEventListener('hashchange', load);
  }, [plat, fromFriend, skipIntro]);

  const go = (next: Step) => {
    setMessage('');
    setStep(next);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
  };

  const finish = (dishes: Dish[], first: boolean) => {
    setTop(dishes);
    save(plat, { by, dishes });
    if (first) {
      countStep(plat, friend ? 'fini-ami' : 'fini');
      if (Object.keys(PLATS).some((k) => k !== plat && readSaved(k))) countStep(plat, 'deuxieme-top');
    }
    go('top');
  };

  const launch = () => {
    if (picked.length < MIN_DISHES) return;
    countStep(plat, 'duels');
    setRounds([startRound(picked)]);
    go('duel');
  };

  const round = rounds[rounds.length - 1];
  const duel = round && currentDuel(round);
  // Un plat ajouté à un top existant : `top` est déjà rempli, on ne recompte pas.
  const adding = rounds.length > 0 && rounds[0].ranked.length > 1;

  const choose = (newWins: boolean) => {
    const next = answer(round, newWins);
    if (isDone(next)) finish(next.ranked, !adding);
    else setRounds((prev) => [...prev, next]);
  };

  const undo = () => {
    if (rounds.length > 1) setRounds((prev) => prev.slice(0, -1));
    else go(adding ? 'top' : 'pick');
  };

  const toggle = (dish: Dish) => {
    setMessage('');
    if (picked.includes(dish)) setPicked(picked.filter((d) => d !== dish));
    else if (picked.length >= MAX_DISHES) setMessage(`${MAX_DISHES} au maximum.`);
    else setPicked([...picked, dish]);
  };

  /** Lit le formulaire nom + resto ; null si vide ou déjà dans la liste. */
  const readDish = (ev: FormEvent<HTMLFormElement>, known: Dish[]): Dish | null => {
    ev.preventDefault();
    const form = ev.currentTarget;
    const data = new FormData(form);
    const dish = { name: cleanText(data.get('nom'), MAX_NAME), place: cleanText(data.get('lieu'), MAX_NAME) };
    if (!dish.name) return null;
    if (known.some((d) => sameDish(d, dish))) {
      setMessage(`${dish.name} est déjà dans la liste.`);
      return null;
    }
    form.reset();
    (form.elements.namedItem('nom') as HTMLInputElement | null)?.focus();
    return dish;
  };

  const addOption = (ev: FormEvent<HTMLFormElement>) => {
    if (picked.length >= MAX_DISHES) {
      ev.preventDefault();
      setMessage(`${MAX_DISHES} au maximum.`);
      return;
    }
    const dish = readDish(ev, options);
    if (!dish) return;
    setMessage('');
    setOptions([dish, ...options]);
    setPicked([...picked, dish]);
  };

  const addToTop = (ev: FormEvent<HTMLFormElement>) => {
    const dish = readDish(ev, top);
    if (!dish) return;
    setRounds([insertRound(top, dish)]);
    go('duel');
  };

  const restart = () => {
    setOptions((prev) => [...top, ...prev.filter((o) => !top.some((d) => sameDish(d, o)))]);
    setPicked(top);
    go('pick');
  };

  const send = async (kind: 'ami' | 'devine') => {
    const url = `${window.location.origin}/top/${plat}/${kind}${isUncounted() ? '?famille=1' : ''}#${encodeTop({ by, dishes: top })}`;
    const podium = top.slice(0, 3).map((d, i) => `${i + 1}. ${d.name}`).join(', ');
    const text =
      kind === 'devine'
        ? `Tu crois me connaître\u00a0? Devine mon top ${p.pluriel}\u00a0:`
        : `Mon top ${p.pluriel}\u00a0: ${podium}. Pas d’accord\u00a0? Fais le tien\u00a0:`;
    const result = await shareLink(text, url);
    if (result === 'partage' || result === 'copie') countStep(plat, kind === 'devine' ? 'envoi-devine' : 'envoi');
    if (result === 'copie') setMessage(COPIED);
  };

  const sendImage = async () => {
    const family = getComputedStyle(document.documentElement).getPropertyValue('--font-image') || 'sans-serif';
    const blob = await drawTopImage(`Mon top ${p.pluriel}`, top, family);
    if (!blob) {
      setMessage('Ton navigateur n’a pas pu créer l’image.');
      return;
    }
    const file = new File([blob], `mon-top-${p.slug}.png`, { type: 'image/png' });
    if (/Android|iPhone|iPad/i.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        countStep(plat, 'envoi');
        return;
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
      }
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    countStep(plat, 'envoi');
    setMessage('Image téléchargée.');
  };

  const rows = friend && step === 'top' ? compareTops(top, friend.dishes) : [];
  const gap = biggestGap(rows);
  const who = friend?.by || 'ton ami';
  const missing = MIN_DISHES - picked.length;

  const fields = (label: string, button: string) => (
    <>
      <label className={styles.field}>
        <span>{label}</span>
        <input name="nom" maxLength={MAX_NAME} placeholder={p.exemple} autoComplete="off" enterKeyHint="next" required />
      </label>
      <label className={styles.field}>
        <span>Où (facultatif)</span>
        <input name="lieu" maxLength={MAX_NAME} placeholder="Nom du resto" autoComplete="off" enterKeyHint="done" />
      </label>
      <button className={styles.add}>{button}</button>
    </>
  );

  const live = (
    <p className={styles.message} role="status">
      {message}
    </p>
  );

  if (step === 'duel' && duel) {
    const placed = round.ranked.length;
    const total = placed + round.queue.length;
    return (
      <DuelScreen
        id={`${round.queue.length}-${round.lo}-${round.hi}`}
        question={
          adding
            ? `${p.feminin ? 'Elle' : 'Il'} se place où\u00a0?`
            : `${p.feminin ? 'Laquelle était la meilleure' : 'Lequel était le meilleur'}\u00a0?`
        }
        pair={duel}
        value={placed + placing(round)}
        total={total}
        progressLabel="Avancement"
        count={`Duel ${rounds.length}`}
        titleRef={titleRef}
        onChoose={(side) => choose(side === 0)}
        onBack={undo}
        onSkip={() => choose(false)}
      />
    );
  }

  if (step === 'top' && top.length > 0) {
    return (
      <main className={`${styles.page} ${styles.gold}`}>
        <div className={styles.wrap}>
          <h1 ref={titleRef} tabIndex={-1} className={`${styles.display} ${styles.title}`}>
            Mon top {p.pluriel}
          </h1>
          <Ranking dishes={top} />

          {friend && (
            <section className={styles.versus} aria-labelledby="versus">
              <h2 id="versus" className={styles.display}>
                {rows.length < 2
                  ? `Pas assez de ${p.pluriel} en commun avec ${who}`
                  : gap
                    ? `${friend.by ? `${friend.by} et toi` : 'Ton ami et toi'}, pas d’accord sur ${gap.dish.name}`
                    : `${friend.by ? `${friend.by} et toi` : 'Ton ami et toi'}, d’accord sur tout`}
              </h2>
              {rows.length >= 2 && (
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Vos {rows.length} en commun</th>
                      <th scope="col">Toi</th>
                      <th scope="col">{friend.by || 'Ami'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.me}>
                        <th scope="row">{r.dish.name}</th>
                        <td>{ordinal(r.me, p.feminin)}</td>
                        <td>{ordinal(r.friend, p.feminin)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          )}

          <div className={styles.share}>
            <label className={styles.field}>
              <span>Ton prénom, pour qu’on sache à qui est ce top</span>
              <input
                value={by}
                maxLength={MAX_BY}
                autoComplete="given-name"
                onChange={(ev) => setBy(ev.target.value)}
                onBlur={() => {
                  const name = cleanText(by, MAX_BY);
                  setBy(name);
                  save(plat, { by: name, dishes: top });
                }}
              />
            </label>
            {tooEasy(top.length) && (
              <div className={styles.hint}>
                <p>
                  Avec {top.length} {p.pluriel}, c’est facile à deviner. Un{e} de plus et ça se corse.
                </p>
                <button
                  className={styles.textBtn}
                  onClick={() => (moreRef.current?.elements.namedItem('nom') as HTMLInputElement | null)?.focus()}
                >
                  Ajouter un{e} {p.un}
                </button>
              </div>
            )}
            <button className={styles.primary} onClick={() => send('devine')}>
              Faire deviner mon top
            </button>
            <button className={styles.secondary} onClick={() => send('ami')}>
              Montrer mon top
            </button>
            <button className={`${styles.textBtn} ${styles.center}`} onClick={sendImage}>
              Récupérer l’image
            </button>
            {live}
          </div>

          {top.length < MAX_DISHES && (
            <form ref={moreRef} className={styles.more} onSubmit={addToTop}>
              <h2 className={styles.display}>
                Tu en as mangé un{e} autre ?
              </h2>
              {fields(`${p.feminin ? 'La' : 'Le'} ${p.un}`, 'Trouver sa place')}
            </form>
          )}

          <nav className={styles.others} aria-label="Autres jeux">
            {Object.values(PLATS)
              .filter((o) => o.slug !== plat)
              .map((o) => (
                <a key={o.slug} href={`/top/${o.slug}`}>
                  Faire mon top {o.pluriel}
                </a>
              ))}
            <a href="/duel">Voter au duel du jour</a>
            <button className={styles.textBtn} onClick={restart}>
              Refaire celui-ci
            </button>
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

  if (step === 'friend') {
    return (
      <main className={`${styles.page} ${styles.gold}`}>
        <div className={styles.wrap}>
          <h1 ref={titleRef} tabIndex={-1} className={`${styles.display} ${styles.title}`}>
            {friend?.by ? `Le top ${p.pluriel} ${de(friend.by)}` : friend || !ready ? `Son top ${p.pluriel}` : 'Ce lien est incomplet'}
          </h1>
          {friend ? (
            <Ranking dishes={friend.dishes} />
          ) : (
            ready && <p className={styles.lede}>Le top de ton ami n’est pas dedans. Tu peux quand même faire le tien.</p>
          )}
          <div className={styles.share}>
            <h2 className={styles.display}>{friend ? 'Pas d’accord ?' : 'À toi'}</h2>
            <button className={styles.primary} onClick={() => go(top.length ? 'top' : 'pick')} disabled={!ready}>
              {top.length ? 'Comparer avec le mien' : 'Faire le mien'}
            </button>
            {!top.length && <p className={styles.small}>Deux minutes, sans compte.</p>}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <div className={`${styles.wrap} ${styles.picking}`}>
        <h1 ref={titleRef} tabIndex={-1} className={`${styles.display} ${styles.title}`}>
          C’est quoi, ton top {p.pluriel} ?
        </h1>
        <p className={styles.lede}>
          Choisis au moins {MIN_DISHES} {p.pluriel} que tu as mangé{e}s. On te les fait départager deux par deux. Sans compte.
        </p>
        <h2 className={styles.listTitle}>Tu as déjà mangé…</h2>
        <ul className={styles.options}>
          {options.map((d) => (
            <li key={`${d.name}|${d.place}`}>
              <button aria-pressed={picked.includes(d)} onClick={() => toggle(d)}>
                <strong>{d.name}</strong>
                {d.place && <span>{d.place}</span>}
              </button>
            </li>
          ))}
        </ul>
        <form className={styles.form} onSubmit={addOption}>
          <h2 className={styles.listTitle}>Il en manque ?</h2>
          {fields(`Un${e} autre ${p.un}`, 'Ajouter')}
        </form>
        {live}
      </div>
      <div className={styles.bar}>
        <button className={styles.primary} onClick={launch} disabled={missing > 0}>
          {missing > 0 ? `Encore ${missing} à choisir` : `Départager mes ${picked.length} ${p.pluriel}`}
        </button>
      </div>
    </main>
  );
}
