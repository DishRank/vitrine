import { expect, test, type Page } from '@playwright/test';
import { chercher, chercherVege, DEPART, RESTOS, type TousAvis } from '../src/lib/vege/carte';

/** /vege. La base (migration 226) est jouée ici : rien ne part vers une vraie base. */
async function base(page: Page, ok = true) {
  const envois: Record<string, string>[] = [];
  await page.route(/\/rest\/v1\//, (r) => r.abort());
  await page.route(/\/rest\/v1\/rpc\/(\w+)$/, (route) => {
    const nom = route.request().url().split('/').pop()!;
    const corps = route.request().postDataJSON();
    if (nom !== 'get_veg_votes') envois.push({ nom, ...corps });
    return ok
      ? route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: nom === 'get_veg_votes' ? '[]' : 'true' })
      : route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '{}' });
  });
  return envois;
}

test('données : aucun mot de viande ou de poisson dans un plat non annoncé végé', () => {
  const carne = /poulet|b[oœ]e?uf|porc|jambon|lardon|saumon|thon|crevette|canard|veau|agneau|poulpe|polpo|pollo|anchois|saint-jacques/i;
  const fautes = RESTOS.flatMap((r) => r.plats.filter((p) => p.niveau === 0 && carne.test(p.nom)).map((p) => `${r.nom} : ${p.nom}`));
  expect(fautes).toEqual([]);
  expect(new Set(RESTOS.map((r) => r.id)).size).toBe(RESTOS.length);
});

test('recherche : par défaut, ni pizza, ni salade, ni plat à confirmer', () => {
  const trouves = chercher(RESTOS, DEPART, new Map());
  expect(trouves.length).toBeGreaterThan(150);
  for (const p of trouves.flatMap((t) => t.plats)) {
    expect(['plat', 'sandwich']).toContain(p.genre);
    expect(p.niveau).toBeGreaterThan(0);
  }
  const place = { lat: 45.767, lng: 4.834 };
  const pres = chercher(RESTOS, { ...DEPART, ici: place }, new Map());
  expect(pres[0].km!).toBeLessThan(pres.at(-1)!.km!);
});

test('par défaut, aucun plat sans vrai nom', () => {
  const noms = chercher(RESTOS, DEPART, new Map()).flatMap((t) => t.plats.map((p) => p.nom));
  expect(noms.filter((n) => /^((le|la|les) )?(végé|veggie|vegan|végétale?|végétariens?|végétariennes?)$/i.test(n))).toEqual([]);
});

test('la composition du plat est affichée et se cherche', async ({ page }) => {
  await base(page);
  await page.goto('/vege');
  await page.getByPlaceholder('Un resto, un plat, une rue').fill('bananes plantains');
  await expect(page.getByRole('heading', { level: 3, name: 'Zoulou Food' })).toBeVisible();
  await expect(page.getByText('Galette de pomme de terre, bananes plantains')).toBeVisible();
  expect(RESTOS.flatMap((r) => r.plats).filter((p) => /[#æ]|&$/.test(p.nom))).toEqual([]);
});

test('restos végé : trouvés par leur nom et par quartier', async ({ page }) => {
  expect(chercherVege({ ...DEPART, texte: 'mauvaises herbes' }).map((r) => r.nom)).toEqual(['Les Mauvaises Herbes']);
  await base(page);
  await page.goto('/vege');
  await expect(page.getByRole('link', { name: 'Culina Hortus' })).toBeHidden();
  await page.getByPlaceholder('Un resto, un plat, une rue').fill('culina');
  await expect(page.getByRole('link', { name: 'Culina Hortus' })).toBeVisible();
});

test('un plat signalé absent par deux personnes quitte la liste', () => {
  const [premier] = chercher(RESTOS, DEPART, new Map());
  const cle = `${premier.resto.id}|${premier.plats[0].cle}`;
  const avis: TousAvis = new Map([[cle, { bon: 0, triste: 0, parti: 2 }]]);
  const plats = chercher(RESTOS, DEPART, avis).find((t) => t.resto.id === premier.resto.id)?.plats ?? [];
  expect(plats.map((p) => p.cle)).not.toContain(premier.plats[0].cle);
});

test('chercher, donner son avis, le retrouver au retour', async ({ page }) => {
  const envois = await base(page);
  await page.goto('/vege');
  await page.getByPlaceholder('Un resto, un plat, une rue').fill("l'accent");
  await expect(page.getByRole('status').first()).toHaveText(/^\d+ restos? avec un plat végé$/);
  await page.getByRole('button', { name: /Plat végétarien changeant toutes les semaines/ }).click();
  await page.getByRole('button', { name: 'Vraie assiette' }).click();
  await expect(page.getByText('1 vraie assiette')).toBeVisible();
  expect(envois[0]).toMatchObject({ nom: 'vote_veg', p_verdict: 'bon', p_dish: 'Plat végétarien changeant toutes les semaines' });
  await page.reload();
  await page.getByPlaceholder('Un resto, un plat, une rue').fill("l'accent");
  await page.getByRole('button', { name: /Plat végétarien changeant/ }).click();
  await expect(page.getByRole('button', { name: 'Vraie assiette' })).toHaveAttribute('aria-pressed', 'true');
});

test('juger « Triste » ne déplace pas le resto', async ({ page }) => {
  await base(page);
  await page.goto('/vege');
  const premier = page.getByRole('heading', { level: 3 }).first();
  const nom = await premier.textContent();
  await page.getByRole('button', { name: /Tu l’as goûté/ }).first().click();
  await page.getByRole('button', { name: 'Triste', exact: true }).click();
  await expect(page.getByText('1 triste')).toBeVisible();
  await expect(premier).toHaveText(nom!);
});

test('base absente : la liste marche, l’avis dit qu’il n’est pas parti', async ({ page }) => {
  await base(page, false);
  await page.goto('/vege');
  await page.getByRole('button', { name: /Tu l’as goûté/ }).first().click();
  await page.getByRole('button', { name: 'Triste', exact: true }).click();
  await expect(page.getByText('Ton avis n’est pas parti. Réessaie.')).toBeVisible();
});

test('resto envoyé par un ami : affiché en premier', async ({ page }) => {
  await base(page);
  const { resto } = chercher(RESTOS, DEPART, new Map())[30];
  await page.goto(`/vege?r=${resto.id}`);
  await expect(page.getByRole('region', { name: 'Le resto qu’on t’a envoyé' }).getByRole('heading', { level: 3 })).toHaveText(resto.nom);
});

test('proposer une adresse', async ({ page }) => {
  const envois = await base(page);
  await page.goto('/vege');
  await page.getByLabel('Resto', { exact: true }).fill('Chez Test');
  await page.getByRole('button', { name: 'Proposer' }).click();
  await expect(page.getByText('Merci. On vérifie')).toBeVisible();
  expect(envois[0]).toMatchObject({ nom: 'suggest_veg', p_place: 'Chez Test' });
});

test('accueil : la pastille « Végé à Lyon » mène à la page', async ({ page }) => {
  await base(page);
  await page.goto('/');
  await page.getByRole('link', { name: '🌿 Végé à Lyon' }).click();
  await expect(page).toHaveURL(/\/vege$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Végé à Lyon');
  await page.goto('/en');
  await expect(page.locator('a[href^="/vege"]')).toHaveCount(0);
});

test('accueil : la section végé mène à la page déjà filtrée', async ({ page }) => {
  await base(page);
  await page.goto('/');
  const section = page.getByRole('region', { name: /Sans viande/ });
  await expect(section.getByRole('link', { name: /Zoulou Végé/ })).toHaveAttribute('href', /\/vege\?r=/);
  const vegan = section.getByRole('link', { name: /^Vegan/ });
  const nombre = (await vegan.textContent())!.match(/\d+/)![0];
  await vegan.click();
  await expect(page.getByRole('button', { name: 'Vegan', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('status').first()).toHaveText(new RegExp(`^${nombre} restos? `));
  await page.goto('/vege?voir=restos');
  await expect(page.getByRole('link', { name: 'Culina Hortus' })).toBeVisible();
});
