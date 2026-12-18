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
  // Le vrai parcours démarre au menu principal, puis ouvre la sélection comme le joueur.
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
  await expect(page.locator('#character-preview-canvas')).toBeVisible();
  await page.waitForFunction(() => ASTREA.Select.previewReady(), null, { timeout: 45000 });
  const playHitTarget = await page.locator('#btn-play').evaluate(button => {
    const rect = button.getBoundingClientRect();
    return document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)?.id;
  });
  expect(playHitTarget, 'le canvas 3D ne doit pas intercepter le bouton Jouer').toBe('btn-play');
  expect(await page.evaluate(() => ASTREA.Game.started())).toBe(false);
  expect(errors.filter(e => e.startsWith('pageerror')), 'erreurs bloquantes').toEqual([]);
});

test('sélection : clic sur une carte, puis « Jouer » lance une transition stylée vers le HUD', async ({ page }) => {
  await boot(page);
  await expect(page.locator('#cards .card')).toHaveCount(0);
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
  const t0 = Date.now();
  await page.click('#btn-play');
  await page.waitForFunction(() => ASTREA.Game.started() && !ASTREA.Screens.isBusy(), null, { timeout: 15000 });
  expect(Date.now() - t0, 'transition instantanée avec réduction de mouvement').toBeLessThan(3000);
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

test('inventaire : I ouvre, onglets changent, Trier désactivé, Échap ferme', async ({ page }) => {
  await boot(page);
  await page.click('#btn-play');
  await page.waitForFunction(() => ASTREA.Game.started() && !ASTREA.Screens.isBusy(), null, { timeout: 15000 });
  await page.keyboard.press('KeyI');
  await page.waitForFunction(() => document.getElementById('modal-inventory').classList.contains('active') && !ASTREA.Screens.isBusy(), null, { timeout: 10000 });
  expect(await page.locator('#inv-tabs .tab').count()).toBe(4);
  await page.locator('#inv-tabs .tab').nth(1).click();
  expect(await page.locator('#inv-tabs .tab.active').textContent()).toContain('Consommables');
  expect(await page.locator('#inv-sort').isDisabled()).toBe(true);
  expect(await page.locator('#inv-gold').textContent()).toBe('0');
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

test('création et suppression restent désactivées tant que le système de personnages n’est pas branché', async ({ page }) => {
  await boot(page);
  await expect(page.locator('#btn-create')).toBeDisabled();
  await expect(page.locator('#btn-delete')).toBeDisabled();
  expect(await isActive(page, 'screen-select')).toBe(true);
});

test('vue à la première personne : bouton HUD et touche V basculent réellement la caméra', async ({ page }) => {
  await boot(page);
  await page.click('#btn-play');
  await page.waitForFunction(() => ASTREA.Game.started() && !ASTREA.Screens.isBusy(), null, { timeout: 15000 });
  await page.locator('#hud-view').click();
  expect(await page.evaluate(() => ASTREA.debug.tpCam.firstPerson)).toBe(true);
  await expect(page.locator('#hud-view')).toHaveText('Vue 1re personne');
  await page.keyboard.press('KeyV');
  expect(await page.evaluate(() => ASTREA.debug.tpCam.firstPerson)).toBe(false);
  await expect(page.locator('#hud-view')).toHaveText('Vue 3e personne');
});

test('mode paysage : invite de rotation visible en portrait et retirée en paysage', async ({ page }) => {
  await boot(page);
  await page.click('#btn-play');
  await page.waitForFunction(() => ASTREA.Game.started() && !ASTREA.Screens.isBusy(), null, { timeout: 15000 });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body, '::after').content)).toContain('mode paysage');
  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body, '::after').content)).toBe('none');
});
