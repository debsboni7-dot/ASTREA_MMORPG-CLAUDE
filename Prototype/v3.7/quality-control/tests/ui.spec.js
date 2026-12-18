// Tests du parcours d'interface : menu principal, sélection, HUD, inventaire, carte et transitions.
const { test, expect } = require('@playwright/test');
const { routeCdn, browserAvailable, collectErrors } = require('./helpers');

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(!browserAvailable(), 'Chromium indisponible (CHROMIUM_PATH introuvable) : test non exécuté');
  testInfo.setTimeout(150000);
  if (testInfo.project.name === 'desktop') await page.setViewportSize({ width: 800, height: 500 });
  await routeCdn(page);
});

async function waitForScreen(page, id) {
  await page.waitForFunction(screenId => {
    const current = ASTREA.Screens.current();
    return current && current.id === screenId && !ASTREA.Screens.isBusy();
  }, id, { timeout: 120000 });
}

async function boot(page) {
  await page.goto('/');
  await page.waitForFunction(() =>
    window.ASTREA &&
    ASTREA.UI && ASTREA.UI.ready() &&
    ASTREA.debug && ASTREA.debug.frames >= 3 &&
    ASTREA.Screens.current() === document.getElementById('screen-main') &&
    !ASTREA.Screens.isBusy(),
    null,
    { timeout: 60000 }
  );
}

async function openSelection(page) {
  await page.locator('#main-play').click();
  await waitForScreen(page, 'screen-select');
}

async function startGame(page) {
  await openSelection(page);
  await page.locator('#cards .card').nth(2).click();
  await page.locator('#screen-select #btn-play').click();
  await waitForScreen(page, 'screen-hud');
  await page.waitForFunction(() => ASTREA.Game.started(), null, { timeout: 10000 });
}

const isActive = (page, id) =>
  page.evaluate(id => document.getElementById(id).classList.contains('active'), id);

test('démarrage : le menu principal est affiché, pas le HUD', async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page);
  expect(await isActive(page, 'screen-main')).toBe(true);
  expect(await isActive(page, 'screen-select')).toBe(false);
  expect(await isActive(page, 'screen-hud')).toBe(false);
  await expect(page.locator('#main-play')).toBeVisible();
  await expect(page.locator('#main-shop')).toBeDisabled();
  expect(await page.evaluate(() => ASTREA.Game.started())).toBe(false);
  expect(errors.filter(e => e.startsWith('pageerror')), 'erreurs bloquantes').toEqual([]);
});

test('sélection : clic sur une carte, puis « Jouer » lance une transition vers le HUD', async ({ page }) => {
  await boot(page);
  await openSelection(page);
  await page.locator('#cards .card').nth(2).click();
  expect(await page.locator('#cards .card.selected').getAttribute('data-index')).toBe('2');

  const transitionStarted = page.waitForFunction(
    () => document.getElementById('fx').classList.contains('on'),
    null,
    { timeout: 5000 }
  );
  await page.locator('#screen-select #btn-play').click();
  await transitionStarted;
  expect(await page.evaluate(() =>
    document.getElementById('screen-select').classList.contains('leaving') ||
    document.getElementById('fx').classList.contains('on')
  )).toBe(true);

  await waitForScreen(page, 'screen-hud');
  expect(await isActive(page, 'screen-select')).toBe(false);
  expect(await page.evaluate(() => document.body.classList.contains('playing'))).toBe(true);
});

test('transitions : style défini et réduction de mouvement respectée', async ({ page }) => {
  await boot(page);
  expect(await page.evaluate(() => {
    const el = document.createElement('div');
    el.className = 'screen leaving';
    document.body.appendChild(el);
    const duration = getComputedStyle(el).transitionDuration;
    el.remove();
    return duration;
  })).not.toBe('0s');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await boot(page);
  await openSelection(page);
  await page.locator('#cards .card').nth(2).click();

  const t0 = Date.now();
  await page.locator('#screen-select #btn-play').click();
  await waitForScreen(page, 'screen-loading');
  expect(Date.now() - t0, 'transition vers le chargement avec réduction de mouvement').toBeLessThan(3000);
  await waitForScreen(page, 'screen-hud');
});

test('HUD : barres, quête vide, 10 raccourcis, message pour un raccourci vide', async ({ page }) => {
  await boot(page);
  await startGame(page);
  expect(await page.locator('#hotbar .slot').count()).toBe(10);
  expect(await page.locator('#quest').textContent()).toBe('Aucune quête active');
  expect(await page.locator('#bar-hp').evaluate(el => el.style.width || getComputedStyle(el).width)).not.toBe('');
  await page.keyboard.press('Digit1');
  await expect(page.locator('#hud-msg')).toContainText('Aucune technique équipée');
});

test('inventaire : I ouvre, onglets changent, Trier désactivé, Échap ferme', async ({ page }) => {
  await boot(page);
  await startGame(page);
  await page.keyboard.press('KeyI');
  await page.waitForFunction(() =>
    document.getElementById('modal-inventory').classList.contains('active') &&
    !ASTREA.Screens.isBusy(),
    null,
    { timeout: 10000 }
  );
  expect(await page.locator('#inv-tabs .tab').count()).toBe(4);
  await page.locator('#inv-tabs .tab').nth(1).click();
  expect(await page.locator('#inv-tabs .tab.active').textContent()).toContain('Consommables');
  await expect(page.locator('#inv-sort')).toBeDisabled();
  expect(await page.locator('#inv-gold').textContent()).toBe('0');
  expect(await page.locator('#inv-grid .cell').count()).toBe(40);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !ASTREA.Screens.modalOpen() && !ASTREA.Screens.isBusy(), null, { timeout: 10000 });
  expect(await isActive(page, 'modal-inventory')).toBe(false);
});

test('carte : M ouvre, choisir une zone la met en évidence, Échap ferme', async ({ page }) => {
  await boot(page);
  await startGame(page);
  await page.keyboard.press('KeyM');
  await page.waitForFunction(() =>
    document.getElementById('modal-map').classList.contains('active') &&
    !ASTREA.Screens.isBusy(),
    null,
    { timeout: 10000 }
  );
  expect(await page.locator('#zone-list .zone').count()).toBe(4);
  await page.locator('#zone-list .zone', { hasText: 'Pont' }).click();
  expect(await page.locator('#zone-info').textContent()).toBe('Pont');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !ASTREA.Screens.modalOpen() && !ASTREA.Screens.isBusy(), null, { timeout: 10000 });
});

test('blocage : un panneau ouvert suspend les déplacements', async ({ page }) => {
  await boot(page);
  await startGame(page);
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

test('création et suppression : fonctions indisponibles clairement signalées', async ({ page }) => {
  await boot(page);
  await openSelection(page);
  await expect(page.locator('#btn-create')).toBeDisabled();
  await expect(page.locator('#btn-delete')).toBeDisabled();
  await expect(page.locator('#btn-create')).toHaveAttribute('title', 'Non disponible dans le prototype');
  await expect(page.locator('#btn-delete')).toHaveAttribute('title', 'Non disponible dans le prototype');
  expect(await isActive(page, 'screen-select')).toBe(true);
});
