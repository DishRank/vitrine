import { chercher, DEPART, enEuros, RESTOS, RESTOS_VEGE } from '@/lib/vege/carte';

/**
 * Végé et vegan à Lyon (accueil et page Lyon, FR) — déc. 2026.
 *
 * Quatre portes vers /vege, déjà filtrée, et une ardoise de vrais plats lus sur les
 * cartes. Composant serveur : la liste complète (src/data) ne part pas au navigateur.
 */

/** [resto, nom du plat à la carte]. Un plat retiré de la carte disparaît de l'ardoise. */
const ARDOISE: [string, string][] = [
  ['76eb3735-895e-4981-9c65-3589501071b5', 'Zoulou Végé'],
  ['73b0d1b6-1d59-473a-aa81-9284946990c6', 'Burger végétarien'],
  ['47315484-b6db-4580-82cb-8fb84bc8e009', 'Poké végane tofu'],
  ['84d27d7e-240d-4730-a9b2-aae4ed5bc256', 'Phô chay'],
];

const compter = (x: Partial<typeof DEPART>) => chercher(RESTOS, { ...DEPART, ...x }, new Map()).length;

const PORTES = [
  { href: '/vege', titre: 'Végétarien', n: compter({}) },
  { href: '/vege?voir=vegan', titre: 'Vegan', n: compter({ vegan: true }) },
  { href: '/vege?voir=burgers', titre: 'Burgers', n: compter({ genres: ['sandwich'] }) },
  { href: '/vege?voir=restos', titre: 'Restos végé', n: RESTOS_VEGE.length },
];

export default function VegeBand() {
  const plats = ARDOISE.flatMap(([id, nom]) => {
    const resto = RESTOS.find((r) => r.id === id);
    const plat = resto?.plats.find((p) => p.nom === nom);
    return resto && plat ? [{ resto, plat }] : [];
  });

  return (
    <section aria-labelledby="vege-titre" className="band-basilic mt-14 sm:mt-20">
      <div className="mx-auto grid max-w-[1180px] grid-cols-1 items-center gap-10 px-4 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1fr_0.95fr] lg:gap-16 lg:px-14">
        <div>
          <h2 id="vege-titre" className="display" style={{ fontSize: 'clamp(2.9rem, 5.4vw, 4.4rem)' }}>
            Sans viande, <span className="block">sans salade triste.</span>
          </h2>
          <p className="mt-5 max-w-[31rem] text-[17px] leading-relaxed text-[var(--text2)]">
            Les plats végétariens et vegan des restos de Lyon, avec leur prix. Même là où tes amis prennent un steak.
          </p>
          <ul className="mt-7 grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2">
            {PORTES.map((p) => (
              <li key={p.href}>
                {/* Vrai lien : /vege a sa propre page racine. */}
                <a
                  href={p.href}
                  className="flex h-full min-h-[56px] items-center justify-between gap-3 rounded-xl border border-[var(--border2)] px-4 py-3 text-[16px] font-bold transition-colors hover:bg-[var(--surface-var)]"
                >
                  {p.titre}
                  <span className="shrink-0 text-[14px] font-semibold text-[var(--text2)]">
                    {p.n} resto{p.n > 1 ? 's' : ''}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl bg-[var(--carte)] px-5 py-2 text-[#23160F] sm:px-7 sm:py-3">
          <ul className="divide-y divide-[#23160F]/15">
            {plats.map(({ resto, plat }) => (
              <li key={resto.id}>
                <a href={`/vege?r=${resto.id}`} className="group block py-4">
                  <span className="flex items-baseline justify-between gap-4">
                    <span className="text-[18px] font-bold leading-tight group-hover:underline underline-offset-4">
                      {plat.nom}
                      {plat.niveau === 2 && <span className="ml-2 text-[13px] text-[#2F6B45]">vegan</span>}
                    </span>
                    {plat.prix !== null && <span className="shrink-0 font-bold tabular-nums">{enEuros(plat.prix)}</span>}
                  </span>
                  {plat.detail && <span className="mt-1 block text-[14.5px] leading-snug">{plat.detail}</span>}
                  <span className="mt-1 block text-[14px] text-[#6B5546]">
                    {resto.nom}, {resto.zone}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
