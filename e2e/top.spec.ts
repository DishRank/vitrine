import { expect, test, type Page } from '@playwright/test';
import { watchPageErrors } from './helpers/pageErrors';
import { encodeTop } from '../src/lib/top/lien';

/** /top/<plat> : choisir, départager, partager ; puis le lien ouvert par un ami. */
let errors: string[];
test.beforeEach(({ page }) => {
  errors = watchPageErrors(page);
});
test.afterEach(() => {
  expect(errors, 'erreurs dans la page').toEqual([]);
});

/** Répond aux duels selon un ordre de préférence. */
async function play(page: Page, order: string[]) {
  const result = page.getByRole('heading', { name: 'Mon top burgers' });
  for (let i = 0; i < 30 && !(await result.isVisible()); i++) {
    const sides = page.locator('button', { has: page.locator('[class*=sideName]') });
    const names = await sides.locator('[class*=sideName]').allTextContents();
    if (names.length < 2) continue;
    await sides.nth(order.indexOf(names[0]) < order.indexOf(names[1]) ? 0 : 1).click();
  }
  await expect(result).toBeVisible();
}
const ranking = (page: Page) => page.locator('ol strong').allTextContents();

test('faire son top, le retrouver, y ajouter un burger', async ({ page }) => {
  await page.goto('/top/burger');
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', /noindex/);
  const launch = page.getByRole('button', { name: 'Encore 3 à choisir' });
  await expect(launch).toBeDisabled();
  await expect(launch).toBeInViewport();
  await page.getByLabel('Un autre burger').fill('Smash');
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await page.getByRole('button', { name: /Big Mac/ }).click();
  await page.getByRole('button', { name: /Whopper/ }).click();
  await page.getByRole('button', { name: 'Départager mes 3 burgers' }).click();
  await play(page, ['Smash', 'Whopper', 'Big Mac']);
  expect(await ranking(page)).toEqual(['Smash', 'Whopper', 'Big Mac']);

  await expect(page.getByRole('link', { name: 'Voter au duel du jour' })).toHaveAttribute('href', '/duel');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Mon top burgers' })).toBeVisible();
  await page.getByLabel('Le burger').fill('Giant');
  await page.getByRole('button', { name: 'Trouver sa place' }).click();
  await expect(page.getByRole('heading', { name: 'Il se place où ?' })).toBeVisible();
  await play(page, ['Smash', 'Giant', 'Whopper', 'Big Mac']);
  expect(await ranking(page)).toEqual(['Smash', 'Giant', 'Whopper', 'Big Mac']);

  const download = page.waitForEvent('download');
  await page.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: () => false, configurable: true }));
  await page.getByRole('button', { name: 'Récupérer l’image' }).click();
  expect((await download).suggestedFilename()).toBe('mon-top-burger.png');
});

test('trois burgers : la barre avance à chaque duel, un quatrième est proposé avant de faire deviner', async ({ page }) => {
  await page.goto('/top/burger');
  for (const name of [/Big Mac/, /Whopper/, /Giant/]) await page.getByRole('button', { name }).click();
  await page.getByRole('button', { name: 'Départager mes 3 burgers' }).click();
  const bar = page.getByRole('progressbar');
  let last = 0;
  // Le troisième burger demande deux duels : c'est là que la barre restait en place.
  for (const [i, side] of [0, 0, 0].entries()) {
    await expect(page.getByText(`Duel ${i + 1}`, { exact: true })).toBeVisible();
    const value = Number(await bar.getAttribute('value'));
    expect(value).toBeGreaterThan(last);
    last = value;
    await page.locator('[class*=sideName]').nth(side).click();
  }
  await expect(page.getByRole('heading', { name: 'Mon top burgers' })).toBeVisible();
  await expect(page.getByText('Avec 3 burgers, c’est facile à deviner.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Faire deviner mon top' })).toBeEnabled();
  await page.getByRole('button', { name: 'Ajouter un burger' }).click();
  await expect(page.getByLabel('Le burger')).toBeFocused();
  await expect(page.getByLabel('Le burger')).toBeInViewport();
  await page.keyboard.type('Smash');
  await page.getByRole('button', { name: 'Trouver sa place' }).click();
  await play(page, ['Smash', 'Giant', 'Whopper', 'Big Mac']);
  await expect(page.getByText('facile à deviner')).toHaveCount(0);
});

test('lien d’un ami : son top, le mien, notre désaccord', async ({ page }) => {
  const lea = { by: 'Léa', dishes: [{ name: 'Whopper', place: 'Burger King' }, { name: 'Giant', place: 'Quick' }, { name: 'Big Mac', place: 'McDonald’s' }] };
  await page.goto(`/top/burger/ami#${encodeTop(lea)}`);
  await expect(page.getByRole('heading', { name: 'Le top burgers de Léa' })).toBeVisible();
  await page.getByRole('button', { name: 'Faire le mien' }).click();
  for (const name of [/Whopper/, /Giant/, /Big Mac/]) await page.getByRole('button', { name }).click();
  await page.getByRole('button', { name: 'Départager mes 3 burgers' }).click();
  await play(page, ['Big Mac', 'Giant', 'Whopper']);
  await expect(page.getByRole('heading', { name: 'Léa et toi, pas d’accord sur Big Mac' })).toBeVisible();
  await expect(page.getByRole('row', { name: /Big Mac 1er 3e/ })).toBeVisible();
});

test('lien abîmé : on peut quand même jouer', async ({ page }) => {
  await page.goto('/top/burger/ami#n-importe-quoi');
  await expect(page.getByRole('heading', { name: 'Ce lien est incomplet' })).toBeVisible();
  await page.getByRole('button', { name: 'Faire le mien' }).click();
  await expect(page.getByRole('heading', { name: /ton top burgers/ })).toBeVisible();
});

test('devine mon top : jouer, voir son score, puis faire le sien', async ({ page }) => {
  const order = ['Whopper', 'Giant', 'Big Mac'];
  const lea = { by: 'Inès', dishes: order.map((name) => ({ name, place: '' })) };
  await page.goto(`/top/burger/devine#${encodeTop(lea)}`);
  await expect(page.getByRole('heading', { name: 'Devine le top burgers d’Inès' })).toBeVisible();
  await expect(page.getByText('Whopper')).toHaveCount(0);
  await page.getByRole('button', { name: 'C’est parti' }).click();
  // Deux bonnes réponses, puis une fausse.
  for (let i = 0; i < 3; i++) {
    await expect(page.getByText(`${i + 1} sur 3`)).toBeVisible();
    const names = await page.locator('[class*=sideName]').allTextContents();
    const right = order.indexOf(names[0]) < order.indexOf(names[1]) ? 0 : 1;
    await page.locator('[class*=sideName]').nth(i < 2 ? right : 1 - right).click();
  }
  await expect(page.getByRole('heading', { name: '2 sur 3' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ton erreur' })).toBeVisible();
  expect(await page.locator('ol strong').allTextContents()).toEqual(order);
  await page.getByRole('button', { name: 'Faire deviner le mien' }).click();
  await expect(page.getByRole('heading', { name: /ton top burgers/ })).toBeVisible();
  for (const name of order) await page.getByRole('button', { name: new RegExp(name) }).click();
  await page.getByRole('button', { name: 'Départager mes 3 burgers' }).click();
  await play(page, order);
  await expect(page.getByRole('heading', { name: 'Inès et toi, d’accord sur tout' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Faire deviner mon top' })).toBeVisible();
});

test('plat inconnu : 404', async ({ page }) => {
  expect((await page.goto('/top/soupe'))?.status()).toBe(404);
});
