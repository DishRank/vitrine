import { expect, test, type Page, type Route } from '@playwright/test';
import { watchPageErrors } from './helpers/pageErrors';

/**
 * /duel : le duel du jour. Les deux fonctions de la base (migrations 221, 223) sont
 * jouées ici, par interception réseau : rien ne part vers une vraie base, et le
 * site n'embarque aucune donnée de démonstration.
 */
type Choix = 'a' | 'b';
const VEILLE = { id: 'd-1', day: '2027-01-05', a: 'Pâtes carbonara', b: 'Pâtes bolognaise', votes: 57, pct_a: 61 as number | null };
const DUEL = {
  id: 'd-2',
  day: '2027-01-06',
  a: 'Frangipane',
  b: 'Brioche des rois',
  my_choice: null as Choix | null,
  votes: 6,
  pct_a: null as number | null,
  veille: VEILLE as typeof VEILLE | null,
};
type Duel = typeof DUEL;

/** Fausse base : `duel` et `panne` se changent en cours de test. */
async function fakeBase(page: Page, duel: Duel | null = DUEL) {
  const base = {
    duel: duel && { ...duel },
    panne: false,
    refus: null as null | 'deja_vote' | 'ferme' | 'limite',
    lectures: [] as Array<string | null>,
    votes: [] as Array<{ p_duel: string; p_choice: Choix; p_voter: string }>,
  };
  const answer = (route: Route, body: unknown) =>
    route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  await page.route(/\/rest\/v1\//, (route) => route.abort());
  await page.route(/\/rest\/v1\/rpc\/get_duel_du_jour$/, (route) => {
    if (base.panne) return route.abort();
    base.lectures.push(route.request().postDataJSON().p_voter);
    return answer(route, base.duel);
  });
  await page.route(/\/rest\/v1\/rpc\/vote_duel_du_jour$/, (route) => {
    if (base.panne) return route.abort();
    const vote = route.request().postDataJSON();
    base.votes.push(vote);
    const { duel: d } = base;
    if (base.refus || !d) return answer(route, { ok: false, raison: base.refus, votes: d?.votes ?? 0 });
    d.my_choice = vote.p_choice;
    d.votes += 1;
    d.pct_a = 43;
    return answer(route, { ok: true, raison: null, votes: d.votes, pct_a: d.pct_a });
  });
  return base;
}

const before = (page: Page) => page.getByRole('heading', { name: 'Tu préfères quoi ?' });
const after = (page: Page) => page.getByRole('heading', { level: 1, name: 'Frangipane ou brioche des rois ?' });
const side = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

let errors: string[];
test.beforeEach(({ page }) => {
  errors = watchPageErrors(page);
});
test.afterEach(() => {
  expect(errors, 'erreurs dans la page').toEqual([]);
});

test('voter d’un tap, voir la part de chacun et le résultat d’hier, retrouver son vote', async ({ page }) => {
  const base = await fakeBase(page);
  await page.goto('/duel');
  await expect(before(page)).toBeVisible();
  await expect(side(page, 'Frangipane')).toBeInViewport({ ratio: 1 });
  await expect(side(page, 'Brioche des rois')).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('heading', { name: 'Hier : Pâtes carbonara ou pâtes bolognaise ?' })).toBeVisible();
  await expect(page.getByText('61 %')).toBeVisible();
  await expect(page.getByText('39 %')).toBeVisible();
  // La part du jour ne se voit pas avant d'avoir voté.
  await expect(page.getByText('43 %')).toHaveCount(0);
  // Aucun identifiant tant qu'on n'a pas voté.
  expect(base.lectures.every((v) => v === null)).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('dr-duel-votant'))).toBeNull();

  await side(page, 'Brioche des rois').click();
  await expect(after(page)).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Ton vote' })).toContainText('Brioche des rois');
  await expect(page.getByRole('listitem').filter({ hasText: 'Ton vote' })).toContainText('57 %');
  await expect(page.getByRole('listitem').filter({ hasText: 'Frangipane' })).toContainText('43 %');
  await expect(page.getByText('Comme la majorité. 7 votes, ouvert jusqu’à minuit.')).toBeVisible();
  expect(base.votes).toEqual([{ p_duel: 'd-2', p_choice: 'b', p_voter: expect.stringMatching(/^[0-9a-f]{32}$/) }]);

  await page.reload();
  await expect(after(page)).toBeVisible();
  expect(base.lectures.at(-1)).toBe(base.votes[0].p_voter);
});

test('minoritaire, et un dernier duel qui ne date pas d’hier', async ({ page }) => {
  await fakeBase(page, { ...DUEL, my_choice: 'a', votes: 30, pct_a: 20, veille: { ...VEILLE, day: '2027-01-04' } });
  await page.goto('/duel');
  await expect(page.getByText('À contre-courant. 30 votes, ouvert jusqu’à minuit.')).toBeVisible();
  await expect(page.getByRole('heading', { name: /^Dernier duel : Pâtes carbonara/ })).toBeVisible();
});

test('personne n’a voté la veille : pas de résultat affiché', async ({ page }) => {
  await fakeBase(page, { ...DUEL, veille: { ...VEILLE, votes: 0, pct_a: null } });
  await page.goto('/duel');
  await expect(side(page, 'Frangipane')).toBeEnabled();
  await expect(page.locator('main')).not.toContainText('Pâtes');
});

test('premier duel, aucun vote', async ({ page }) => {
  await fakeBase(page, { ...DUEL, votes: 0, veille: null });
  await page.goto('/duel');
  await expect(side(page, 'Frangipane')).toBeEnabled();
  await expect(page.getByText(/vote/)).toHaveCount(0);
  await side(page, 'Frangipane').click();
  await expect(page.getByText('Tu ouvres le bal. 1 vote, ouvert jusqu’à minuit.')).toBeVisible();
});

test('vote refusé : déjà voté, réseau plein, duel terminé', async ({ page }) => {
  const base = await fakeBase(page);
  await page.goto('/duel');
  base.refus = 'limite';
  await side(page, 'Frangipane').click();
  await expect(page.getByRole('status')).toContainText('Trop de votes depuis ce réseau');
  await expect(before(page)).toBeVisible();

  // Minuit est passé pendant que la page était ouverte.
  base.refus = 'ferme';
  base.duel = { ...DUEL, id: 'd-3', day: '2027-01-07', a: 'Soupe à l’oignon', b: 'Velouté de potiron', votes: 0 };
  await side(page, 'Frangipane').click();
  await expect(side(page, 'Velouté de potiron')).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Ce duel est terminé. Voici celui du jour.');

  base.refus = 'deja_vote';
  base.duel = { ...DUEL, my_choice: 'a' };
  await side(page, 'Velouté de potiron').click();
  await expect(after(page)).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Tu avais déjà voté.');
});

test('pas de duel aujourd’hui', async ({ page }) => {
  await fakeBase(page, null);
  await page.goto('/duel');
  await expect(page.getByRole('heading', { name: 'Pas de duel aujourd’hui' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Fais ton top burgers' })).toHaveAttribute('href', '/top/burger');
});

test('base en panne puis de retour', async ({ page }) => {
  const base = await fakeBase(page);
  base.panne = true;
  await page.goto('/duel');
  await expect(page.getByRole('heading', { name: 'Le duel ne répond pas' })).toBeVisible();
  base.panne = false;
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(side(page, 'Frangipane')).toBeEnabled();
});

test('hors ligne : le vote n’est pas perdu en silence, le duel revient avec le réseau', async ({ page, context }) => {
  const base = await fakeBase(page);
  await page.goto('/duel');
  await expect(side(page, 'Frangipane')).toBeEnabled();
  base.panne = true;
  await context.setOffline(true);
  await side(page, 'Frangipane').click();
  await expect(page.getByRole('status')).toHaveText('Pas de réseau : ton vote n’est pas parti.');
  await expect(side(page, 'Frangipane')).toBeEnabled();
  base.panne = false;
  base.duel!.votes = 12;
  await context.setOffline(false);
  await expect(page.getByText('12 votes')).toBeVisible();
});

test('partage : la question, et un lien sans date', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      value: async (data: ShareData) => void Object.assign(window, { shared: data }),
      configurable: true,
    });
  });
  await fakeBase(page, { ...DUEL, my_choice: 'a' });
  await page.goto('/duel?famille=1');
  await page.getByRole('button', { name: 'Poser la question à un ami' }).click();
  const shared = await page.evaluate(() => (window as unknown as { shared: ShareData }).shared);
  expect(shared.text).toBe('Frangipane ou brioche des rois\u00a0?');
  expect(new URL(shared.url!).pathname + new URL(shared.url!).search).toBe('/duel?famille=1');
});

test('balises : hors index, aperçu générique, CSP sans nonce', async ({ page, request }) => {
  await fakeBase(page);
  const res = await page.goto('/duel');
  expect(res?.status()).toBe(200);
  const csp = res!.headers()['content-security-policy'];
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).not.toContain('nonce-');
  await expect(page).toHaveTitle('Le duel du jour');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'Le duel du jour');
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', 'https://dishrank.fr/duel');
  const image = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(image).toBe('https://dishrank.fr/img/duel-og.png');
  expect((await request.get(new URL(image!).pathname)).headers()['content-type']).toBe('image/png');
});
