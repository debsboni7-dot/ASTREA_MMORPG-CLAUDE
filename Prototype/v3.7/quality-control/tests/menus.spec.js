// Tests du parcours d'entrée : menu principal (maquette), sélection (maquette), chargement, jeu.
const { test, expect } = require('@playwright/test');
const { routeCdn, browserAvailable, collectErrors } = require('./helpers');

test.beforeEach(async ({ page }) => {
  test.skip(!browserAvailable(), 'Chromium indisponible (CHROMIUM_PATH introuvable) : test non exécuté');
  await routeCdn(page);
});

const settled = (page, id) => page.waitForFunction(i => { const e = document.getElementById(i); return e.classList.contains('active') && !e.classList.contains('entering'); }, id, { timeout: 120000 });

test('menu principal : maquette affichée, Boutique désactivée, Jouer ouvre la sélection', async ({ page }) => {
  collectErrors(page);
  await page.goto('/');
  await page.waitForFunction(() => window.ASTREA && ASTREA.debug && ASTREA.debug.frames >= 3, null, { timeout: 60000 });
  await expect(page.locator('#main-shop')).toBeDisabled();
  expect(await page.evaluate(() => ASTREA.Game.started())).toBe(false);
  await page.locator('#main-play').click();
  await settled(page, 'screen-select');
  await expect(page.locator('#cards .card')).toHaveCount(0);
});

test('sélection : aucun faux personnage, modèle féminin 3D affiché, Créer et Supprimer désactivés', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.ASTREA && ASTREA.debug && ASTREA.debug.frames >= 3, null, { timeout: 60000 });
  await page.locator('#main-play').click();
  await settled(page, 'screen-select');
  const names = await page.locator('#cards .cname').allTextContents();
  expect(names).toEqual([]);
  await expect(page.locator('#character-preview-canvas')).toBeVisible();
  await page.waitForFunction(() => ASTREA.Select.previewReady(), null, { timeout: 45000 });
  await expect(page.locator('#select-msg')).toContainText('Personnage féminin');
  await expect(page.locator('#btn-create')).toBeDisabled();
  await expect(page.locator('#btn-delete')).toBeDisabled();
});

test('sélection : Retour revient au menu principal', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.ASTREA && ASTREA.debug && ASTREA.debug.frames >= 3, null, { timeout: 60000 });
  await page.locator('#main-play').click();
  await settled(page, 'screen-select');
  await page.locator('#btn-back').click();
  await settled(page, 'screen-main');
});

test('chargement : l\'écran de chargement s\'affiche puis le jeu démarre', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.ASTREA && ASTREA.debug && ASTREA.debug.frames >= 3, null, { timeout: 60000 });
  await page.locator('#main-play').click();
  await settled(page, 'screen-select');
  await page.locator('#btn-play').click();
  await settled(page, 'screen-loading');
  await expect(page.locator('#load-step')).not.toHaveText('');
  await page.waitForFunction(() => ASTREA.Game.started(), null, { timeout: 150000 });
  expect(await page.evaluate(() => ASTREA.debug.propsOk)).toBe(true);
});
