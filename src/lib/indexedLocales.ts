/**
 * Langues proposées à Google (hreflang, sitemap, index). Les versions es/de/it
 * restent servies aux visiteurs qui changent de langue, mais en noindex et hors
 * hreflang : un guide de plats aux noms français traduit en quatre langues
 * multipliait par cinq les URL à explorer, pour un site qu'on explore ~35 pages
 * par jour (Search Console, déc. 2026). L'anglais reste : il reçoit des
 * impressions (« best burger in lyon »).
 */
export const INDEXED_LOCALES = ['fr', 'en'] as const;

export function isIndexedLocale(locale: string): boolean {
  return (INDEXED_LOCALES as readonly string[]).includes(locale);
}
