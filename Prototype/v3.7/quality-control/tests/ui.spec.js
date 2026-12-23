// Tests de l'interface : sélection, HUD, inventaire, carte, transitions stylées, blocage des commandes.
// Chaque test est à exécuter sur Chromium ; les résultats sont enregistrés par Playwright, pas supposés.
const { test, expect } = require('@playwright/test');
const { routeCdn, browserAvailable, collectErrors } = require('./helpers');

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(!browserAvailable(), 'Chromium indisponible (CHROMIUM_PATH introuvable) : test non exécuté');
  testInfo.setTimeout(150000);
  if (testInfo.project.name === 'desktop') await page.setViewportSize({ width: 800, height: 500 });
  await routeCdn(page);
});

async function boot(page) {
  await page.goto('/');
  await page.waitForFunction(() => window.ASTREA && window.ASTREA.debug, null, { timeout: 60000 });
  await page.waitForFunction(() => ASTREA.debug.frames >= 3, null, { timeout: 60000 });
  await page.locator('#main-play').click();
  await page.waitForFunction(() => document.getElementById('screen-select').classList.contains('active') && !ASTREA.Screens.isBusy(), null, { timeout: 15000 });
}
const isActive = (page, id) => page.evaluate(id => document.getElementById(id).classList.contains('active'), id);
const busy = page => page.evaluate(() => ASTREA.Screens.isBusy());

test('démarrage : l\'écran de sélection est affiché, pas le HUD', async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page);
  expect(await isActive(page, 'screen-select')).toBe(true);
  expect(await isActive(page, 'screen-hud')).toBe(false);
  expect(await page.locator('#cards .card').count()).toBe(0);
  await expect(page.locator('#cards .select-empty')).toContainText('Créer');
  expect(await page.evaluate(() => ASTREA.Game.started())).toBe(false);
  expect(errors.filter(e => e.startsWith('pageerror')), 'erreurs bloquantes').toEqual([]);
});

test('sélection : créer un profil, le choisir, puis « Jouer » lance le HUD', async ({ page }) => {
  await boot(page);
  await page.click('#btn-create');
  await page.waitForFunction(() => document.getElementById('modal-character-editor').classList.contains('active') && !ASTREA.Screens.isBusy(), null, { timeout: 10000 });
  await page.locator('#editor-name').fill('Kael');
  await page.locator('#editor-save').click();
  await page.waitForFunction(() => !document.getElementById('modal-character-editor').classList.contains('active'), null, { timeout: 10000 });
  await page.locator('#cards .card').first().click();
  expect(await page.locator('#cards .card.selected').getAttribute('data-index')).toBe('0');
  await page.click('#btn-play');
  // La transition est visible : balayage lumineux actif et écran de sélection en cours de sortie
  await page.waitForFunction(() => document.getElementById('fx').classList.contains('on'), null, { timeout: 5000 });
  expect(await page.evaluate(() => document.getElementById('screen-select').classList.contains('leaving') || document.getElementById('fx').classList.contains('on'))).toBe(true);
  await page.waitForFunction(() => ASTREA.Game.started() && !ASTREA.Screens.isBusy(), null, { timeout: 15000 });
  expect(await isActive(page, 'screen-hud')).toBe(true);
  expect(await isActive(page, 'screen-select')).toBe(false);
  expect(await page.evaluate(() => document.body.classList.contains('playing'))).toBe(true);
});

test('transitions : style défini (opacité, échelle, flou) et désactivé avec la réduction de mouvement', async ({ page }) => {
  await boot(page);
  // Par défaut la transition de sortie est déclarée dans la feuille de style
  expect(await page.evaluate(() => { const el = document.createElement('div'); el.className = 'screen leaving'; document.body.appendChild(el);
    const s = getComputedStyle(el).transitionDuration; el.remove(); return s; })).not.toBe('0s');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.waitForFunction(() => window.ASTREA && window.ASTREA.debug, null, { timeout: 60000 });
  await page.waitForFunction(() => ASTREA.debug.frames >= 3, null, { timeout: 60000 });
  await page.locator('#main-play').click();
  await page.waitForFunction(() => document.getElementById('screen-select').classList.contains('active') && !ASTREA.Screens.isBusy(), null, { timeout: 15000 });
  const reducedTransition = await page.locator('#screen-select').evaluate(el => getComputedStyle(el).transitionDuration);
  expect(reducedTransition.split(',').every(value => parseFloat(value) === 0),
    'aucune transition CSS lorsque prefers-reduced-motion est actif').toBe(true);
  await page.locator('#btn-back').click();
  await page.waitForFunction(() => document.getElementById('screen-main').classList.contains('active') && !ASTREA.Screens.isBusy(), null, { timeout: 10000 });
});

test('HUD : barres, quête vide, 10 raccourcis, message pour un raccourci vide', async ({ page }) => {
  await boot(page);
  await page.click('#btn-play');
  await page.waitForFunction(() => ASTREA.Game.started() && !ASTREA.Screens.isBusy(), null, { timeout: 15000 });
  expect(await page.locator('#hotbar .slot').count()).toBe(10);
  expect(await page.locator('#quest').textContent()).toBe('Aucune quête active');
  expect(await page.locator('#bar-hp').evaluate(el => el.style.width || getComputedStyle(el).width)).not.toBe('');
  await page.keyboard.press('Digit1');
  await expect(page.locator('#hud-msg')).toContainText('Aucune technique équipée');
});

test('inventaire : I ouvre, catégories changent, tri alphabétique, Échap ferme', async ({ page }) => {
  await boot(page);
  await page.click('#btn-play');
  await page.waitForFunction(() => ASTREA.Game.started() && !ASTREA.Screens.isBusy(), null, { timeout: 15000 });
  await page.keyboard.press('KeyI');
  await page.waitForFunction(() => document.getElementById('modal-inventory').classList.contains('active') && !ASTREA.Screens.isBusy(), null, { timeout: 10000 });
  expect(await page.locator('#inv-tabs .tab').count()).toBe(13);
  await page.locator('#inv-tabs .tab').nth(4).click();
  expect(await page.locator('#inv-tabs .tab.active').textContent()).toContain('Consommables');
  expect(await page.locator('#inv-sort').isEnabled()).toBe(true);
  await page.locator('#inv-sort').click();
  await expect(page.locator('#inv-sort')).toHaveText('Trier Z → A');
  expect(await page.locator('#inv-gold').textContent()).toBe('1200');
  expect(await page.locator('#inv-grid .cell').count()).toBe(40);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !ASTREA.Screens.modalOpen() && !ASTREA.Screens.isBusy(), null, { timeout: 10000 });
  expect(await isActive(page, 'modal-inventory')).toBe(false);
});

test('carte : M ouvre, choisir une zone la met en évidence, Échap ferme', async ({ page }) => {
  await boot(page);
  await page.click('#btn-play');
  await page.waitForFunction(() => ASTREA.Game.started() && !ASTREA.Screens.isBusy(), null, { timeout: 15000 });
  await page.keyboard.press('KeyM');
  await page.waitForFunction(() => document.getElementById('modal-map').classList.contains('active') && !ASTREA.Screens.isBusy(), null, { timeout: 10000 });
  expect(await page.locator('#zone-list .zone').count()).toBe(4);
  await page.locator('#zone-list .zone', { hasText: 'Pont' }).click();
  expect(await page.locator('#zone-info').textContent()).toBe('Pont');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !ASTREA.Screens.modalOpen() && !ASTREA.Screens.isBusy(), null, { timeout: 10000 });
});

test('blocage : un panneau ouvert suspend les déplacements', async ({ page }) => {
  await boot(page);
  await page.click('#btn-play');
  await page.waitForFunction(() => ASTREA.Game.started() && !ASTREA.Screens.isBusy(), null, { timeout: 15000 });
  await page.keyboard.press('KeyI');
  await page.waitForFunction(() => ASTREA.Screens.modalOpen() && !ASTREA.Screens.isBusy(), null, { timeout: 10000 });
  const before = await page.evaluate(() => ({ x: ASTREA.debug.player.position.x, z: ASTREA.debug.player.position.z }));
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(800);
  await page.keyboard.up('KeyW');
  const after = await page.evaluate(() => ({ x: ASTREA.debug.player.position.x, z: ASTREA.debug.player.position.z }));
  expect(Math.hypot(after.x - before.x, after.z - before.z), 'déplacement pendant le panneau').toBeLessThan(0.01);
  await page.keyboard.press('Escape');
});

test('éditeur : ouverture, sauvegarde locale et fermeture', async ({ page }) => {
  await boot(page);
  await page.click('#btn-create');
  await page.waitForFunction(() => document.getElementById('modal-character-editor').classList.contains('active') && !ASTREA.Screens.isBusy(), null, { timeout: 10000 });
  await expect(page.locator('#editor-name')).toBeVisible();
  await page.locator('#editor-name').fill('Astra');
  await page.locator('#editor-save').click();
  await page.waitForFunction(() => !document.getElementById('modal-character-editor').classList.contains('active'), null, { timeout: 10000 });
  await expect(page.locator('#cards .card')).toContainText('Astra');
  expect(await page.evaluate(() => ASTREA.Select.selectedProfile().name)).toBe('Astra');
  expect(await isActive(page, 'screen-select')).toBe(true);
});
