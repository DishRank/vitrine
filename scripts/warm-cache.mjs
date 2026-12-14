#!/usr/bin/env node
/**
 * Préchauffe le cache ISR de la production après un déploiement.
 *
 * Chaque déploiement Vercel repart d'un cache ISR vide : la première visite de
 * chaque page la rend (1 à 3 s), les suivantes sont servies par le cache. Googlebot
 * passe rarement deux fois sur la même fiche entre deux déploiements : sans
 * préchauffage, il tomberait presque toujours sur la version lente, et c'est ce
 * temps-là qui règle son rythme d'exploration (1,99 s de moyenne en déc. 2026).
 *
 * Parcourt le sitemap (fr + en) une URL à la fois, sous la limite du proxy
 * (60/min par IP) : pas de passe-droit à ouvrir.
 *
 *   node scripts/warm-cache.mjs [https://dishrank.fr]
 */
const BASE = (process.argv[2] || process.env.SITE_URL || 'https://dishrank.fr').replace(/\/$/, '');
// Requêtes l'une après l'autre, 1 s entre deux : 60/min au plus, la limite du proxy.
const INTERVALLE_MS = 1000;
const DELAI_MS = 30_000;
const UA = 'DishRank-cache-warmer (+https://dishrank.fr)';

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  const t0 = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), DELAI_MS);
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA }, redirect: 'manual', signal: ctrl.signal });
    await res.arrayBuffer();
    return { status: res.status, cache: res.headers.get('x-vercel-cache') || '-', ms: Date.now() - t0 };
  } catch (e) {
    return { status: 0, cache: 'ERR', ms: Date.now() - t0, err: e.name };
  } finally {
    clearTimeout(timer);
  }
}

const sitemap = await (await fetch(`${BASE}/sitemap.xml`, { headers: { 'user-agent': UA } })).text();
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map((m) => m[1].replace('https://dishrank.fr', BASE))
  .filter((u, i, all) => all.indexOf(u) === i);
if (urls.length < 50) {
  console.error(`Sitemap suspect : ${urls.length} URL. Arrêt.`);
  process.exit(1);
}
console.log(`${urls.length} URL à préchauffer sur ${BASE}`);

const bilan = { HIT: 0, MISS: 0, STALE: 0, autre: 0, erreurs: 0 };
let lentes = 0;
for (const [i, url] of urls.entries()) {
  const r = await get(url);
  if (r.status === 0 || r.status >= 500 || r.status === 429) {
    bilan.erreurs++;
    console.log(`✗ ${r.status || r.err} ${url}`);
  } else if (r.cache in bilan) bilan[r.cache]++;
  else bilan.autre++;
  if (r.ms > 2000) lentes++;
  if ((i + 1) % 200 === 0) console.log(`… ${i + 1}/${urls.length}`);
  await pause(INTERVALLE_MS);
}
console.log(`Terminé : ${JSON.stringify(bilan)}, ${lentes} réponses > 2 s`);
if (bilan.erreurs > urls.length * 0.05) process.exit(1);