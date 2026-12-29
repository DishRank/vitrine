/**
 * La carte d'un restaurant (sections, plats, prix) dans sa fiche : seule sur une fiche
 * sans avis (MenuOnlyPage), sous les plats notés sinon (page.tsx).
 *
 * L'origine est dite en tête de chaque carte, avec les mêmes phrases que la page menu
 * (MENU_UI) : relevée sur le site du restaurant ou photographiée par un membre, datée,
 * non fournie par l'établissement. Rien à dire si le restaurant l'a saisie lui-même.
 */
import { MENU_UI, type MenuTree } from '@/lib/menu';
import { sectionsCarte } from '@/lib/menuOnly';

const BCP47: Record<string, string> = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', de: 'de-DE', it: 'it-IT' };

const T: Record<string, { titre: (n: string) => string; prixIndicatifs: string }> = {
  fr: { titre: (n) => `La carte de ${n}`, prixIndicatifs: 'Prix indicatifs, relevés à la date ci-dessus.' },
  en: { titre: (n) => `${n}'s menu`, prixIndicatifs: 'Indicative prices, as collected on the date above.' },
  es: { titre: (n) => `La carta de ${n}`, prixIndicatifs: 'Precios indicativos, recogidos en la fecha indicada arriba.' },
  de: { titre: (n) => `Die Speisekarte von ${n}`, prixIndicatifs: 'Richtpreise, erfasst am oben genannten Datum.' },
  it: { titre: (n) => `Il menù di ${n}`, prixIndicatifs: 'Prezzi indicativi, raccolti alla data indicata sopra.' },
};

/** Prix avec le séparateur décimal de la langue (12,50 € en fr, 12.50 € en en). */
const prix = (p: number | string, locale: string) =>
  Number(p).toFixed(2).replace('.', locale === 'en' ? '.' : ',');

export function titreCarte(name: string, locale: string): string {
  return (T[locale] ?? T.en).titre(name);
}

function origine(menu: MenuTree, locale: string): string | null {
  if (menu.source === 'owner') return null;
  const ui = MENU_UI[locale as keyof typeof MENU_UI] ?? MENU_UI.en;
  const date = menu.captured_at
    ? new Date(menu.captured_at).toLocaleDateString(BCP47[locale] ?? 'en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Europe/Paris',
      })
    : null;
  if (menu.source === 'photo') {
    return date ? ui.sourceBannerPhoto.replace('{{date}}', date) : ui.sourceBannerPhotoNoDate;
  }
  return date ? `${ui.sourceBanner} (${date})` : ui.sourceBanner;
}

/** Sections de la carte pour le JSON-LD `hasMenu` : exactement ce que la page affiche, sans note. */
export function sectionsJsonLd(menus: MenuTree[]) {
  return sectionsCarte(menus).map((s) => ({
    '@type': 'MenuSection',
    name: s.name,
    hasMenuItem: s.items.map((i) => ({
      '@type': 'MenuItem',
      name: i.name,
      description: i.description || undefined,
      offers: i.price
        ? { '@type': 'Offer', price: Number(i.price).toFixed(2), priceCurrency: i.currency || 'EUR' }
        : undefined,
    })),
  }));
}

export default function MenuReleve({
  locale,
  name,
  menus,
  complement,
}: {
  locale: string;
  name: string;
  menus: MenuTree[];
  /** Phrase ajoutée sous l'origine de la première carte (ex. : aucun plat noté). */
  complement?: string;
}) {
  return (
    <section className="max-w-[820px] mx-auto px-4 sm:px-8">
      <h2
        className="font-extrabold text-[var(--text)] mb-4 tracking-tight"
        style={{ fontSize: 'clamp(1.25rem, 3vw, 1.75rem)' }}
      >
        {titreCarte(name, locale)}
      </h2>
      {menus.map((m, index) => {
        const source = origine(m, locale);
        const ajout = index === 0 ? complement : undefined;
        const sections = sectionsCarte([m]);
        return (
          <div key={m.id}>
            {source || ajout ? (
              <div className="mb-8 rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm text-[var(--text2)]">
                {source ? <p>{source}</p> : null}
                {ajout ? <p className="mt-1 opacity-80">{ajout}</p> : null}
              </div>
            ) : null}

            {sections.map((s) => (
              <section key={s.id} className="mb-8">
                <h3 className="font-bold text-[var(--text)] mb-3 text-base sm:text-lg">{s.name}</h3>
                <ul className="divide-y divide-[var(--line)]">
                  {s.items.map((i) => (
                    <li key={i.id} className="flex items-baseline justify-between gap-4 py-2">
                      <span className="text-sm sm:text-base text-[var(--text)]">
                        {i.name}
                        {i.description ? (
                          <span className="block text-xs sm:text-sm text-[var(--text3)]">{i.description}</span>
                        ) : null}
                      </span>
                      {i.price != null ? (
                        <span className="shrink-0 text-sm sm:text-base font-semibold text-[var(--text2)] tabular-nums">
                          {prix(i.price, locale)} {i.currency === 'EUR' || !i.currency ? '€' : i.currency}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            {source && m.captured_at && sections.some((s) => s.items.some((i) => i.price != null)) ? (
              <p className="text-xs text-[var(--text3)] mb-10">{(T[locale] ?? T.en).prixIndicatifs}</p>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}
