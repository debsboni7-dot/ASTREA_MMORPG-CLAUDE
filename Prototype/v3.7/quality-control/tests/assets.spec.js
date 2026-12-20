// Tests d'intégration des modèles 3D (lot 1) dans le prototype : décor, collisions, animations, portes, coffres, pont.
// Les durées sont exprimées en IMAGES de jeu (pas en millisecondes) : le rendu logiciel de test est lent et irrégulier.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { routeCdn, browserAvailable, collectErrors, waitForGame } = require('./helpers');

const SHOTS = path.resolve(__dirname, '../screenshots');
const PERF = path.resolve(__dirname, '../reports/perf_assets.json');

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(!browserAvailable(), 'Chromium indisponible (CHROMIUM_PATH introuvable) : test non exécuté');
  testInfo.setTimeout(150000);                     // rendu logiciel lent : délai large, sans masquer d'échec
  // Fenêtre réduite sur ordinateur : la logique testée ne dépend pas de la taille et le rendu logiciel va plus vite
  if (testInfo.project.name === 'desktop') await page.setViewportSize({ width: 640, height: 360 });
  await routeCdn(page);
});

async function loadTestCharacter(page) {
  await page.evaluate(() => {
    ASTREA.debug.player.loadCharacterProfile({
      characterId: 'qc-female',
      name: 'Test',
      appearanceKey: 'human_male',
      gender: 'male',
      race: 'human',
      equipment: {}
    }, window.ASTREA_CHARACTER_APPEARANCE_MANIFEST);
  });
  await page.waitForFunction(() => ASTREA.debug.player.modelReady && ASTREA.debug.player.mixer && Object.keys(ASTREA.debug.player.actions).length >= 2, null, { timeout: 60000 });
}


async function loadFemaleTestCharacter(page) {
  await page.evaluate(() => {
    ASTREA.debug.player.loadCharacterProfile({
      characterId: 'qc-female',
      name: 'Test féminin',
      appearanceKey: 'human_female',
      gender: 'female',
      race: 'human',
      equipment: {}
    }, window.ASTREA_CHARACTER_APPEARANCE_MANIFEST);
  });
  await page.waitForFunction(() => ASTREA.debug.player.modelReady && ASTREA.debug.player.mixer && Object.keys(ASTREA.debug.player.actions).length >= 2, null, { timeout: 60000 });
}

const advance = (page, n) => page.evaluate(n => new Promise(res => {
  const target = ASTREA.debug.frames + n;
  (function w() { if (ASTREA.debug.frames >= target) res(); else setTimeout(w, 20); })();
}), n);

async function teleport(page, x, z, y, yaw = 0) {
  await page.evaluate(([x, z, y, yaw]) => {
    const p = ASTREA.debug.player;
    p.position.x = x; p.position.z = z;
    p.position.y = (y === null) ? ASTREA.debug.world.heightAt(x, z) : y;
    p._grounded = true;
    ASTREA.debug.tpCam.yaw = yaw;
  }, [x, z, y, yaw]);
  await advance(page, 3);
}

async function hold(page, keys, frames) {
  for (const k of keys) await page.keyboard.down(k);
  await advance(page, frames);
  for (const k of keys.slice().reverse()) await page.keyboard.up(k);
  await advance(page, 2);
}

const state = page => page.evaluate(() => ({ x: ASTREA.debug.player.position.x, y: ASTREA.debug.player.position.y, z: ASTREA.debug.player.position.z }));
const angleOf = (page, itemIndex, node) => page.evaluate(([i, n]) => {
  const q = ASTREA.Interaction.items[i].root.getObjectByName(n).quaternion;
  return 2 * Math.atan2(Math.sqrt(q.x * q.x + q.y * q.y + q.z * q.z), q.w) * 180 / Math.PI;
}, [itemIndex, node]);

test('décor : modèles chargés, placés et enregistrés', async ({ page }) => {
  const errors = collectErrors(page);
  await waitForGame(page);
  const s = await page.evaluate(() => ({ ok: ASTREA.debug.propsOk, stats: ASTREA.Props.stats(), kinds: ASTREA.Interaction.items.map(i => i.kind).sort() }));
  expect(s.ok).toBe(true);
  expect(s.stats.circles).toBeGreaterThanOrEqual(10);
  expect(s.stats.bridges).toBe(1);
  expect(s.stats.surfaces).toBe(10);
  expect(s.kinds).toEqual(['chest', 'chest', 'door', 'door']);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('personnage : modèle GLB animé (Idle au repos, Walk en marchant)', async ({ page }) => {
  await waitForGame(page);
  await loadTestCharacter(page);
  const info = await page.evaluate(() => { let sk = 0; ASTREA.debug.player.root.traverse(o => { if (o.isSkinnedMesh) sk++; });
    return { sk, clips: Object.keys(ASTREA.debug.player.actions).sort(), anim: ASTREA.debug.player.anim }; });
  expect(info.sk).toBeGreaterThan(0);
  expect(info.clips).toEqual(['Idle', 'Walk']);
  expect(info.anim).toBe('Idle');
  await page.keyboard.down('KeyW'); await advance(page, 6);
  expect(await page.evaluate(() => ASTREA.debug.player.anim)).toBe('Walk');
  await page.keyboard.up('KeyW'); await advance(page, 4);
  expect(await page.evaluate(() => ASTREA.debug.player.anim)).toBe('Idle');
});

test('personnage féminin : modèle GLB corrigé, rig et animations Idle/Walk', async ({ page }) => {
  await waitForGame(page);
  await loadFemaleTestCharacter(page);
  const info = await page.evaluate(() => {
    let sk = 0;
    ASTREA.debug.player.root.traverse(o => { if (o.isSkinnedMesh) sk++; });
    return { sk, clips: Object.keys(ASTREA.debug.player.actions).sort(), anim: ASTREA.debug.player.anim };
  });
  expect(info.sk).toBeGreaterThan(0);
  expect(info.clips).toEqual(['Idle', 'Walk']);
  expect(info.anim).toBe('Idle');
  await page.keyboard.down('KeyW');
  await advance(page, 6);
  expect(await page.evaluate(() => ASTREA.debug.player.anim)).toBe('Walk');
  await page.keyboard.up('KeyW');
  await advance(page, 4);
  expect(await page.evaluate(() => ASTREA.debug.player.anim)).toBe('Idle');
});

test('collision : une roche arrête le personnage', async ({ page }) => {
  await waitForGame(page);
  await teleport(page, 9, -4.5, null);
  await hold(page, ['KeyW'], 40);
  const p = await state(page);
  const d = Math.hypot(p.x - 9, p.z + 9);
  expect(d, 'distance au centre de la roche').toBeGreaterThan(1.3);
  expect(d, 'le personnage a bien touché la roche').toBeLessThan(1.6);
});

test('maison : porte fermée bloque, ouverte laisse passer, plancher et marches', async ({ page }) => {
  await waitForGame(page);
  const door = await page.evaluate(() => { const i = ASTREA.Interaction.items[0]; return { x: i.x, y: i.y, z: i.z, kind: i.kind }; });
  expect(door.kind).toBe('door');
  await teleport(page, door.x, door.z + 3.0, null);
  await hold(page, ['KeyW'], 30);                                   // marche vers la porte fermée
  let p = await state(page);
  expect(p.z, 'bloqué devant la porte fermée').toBeGreaterThan(door.z + 0.2);
  expect(await page.locator('#prompt').textContent()).toContain('Ouvrir la porte');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => { const q = ASTREA.Interaction.items[0].root.getObjectByName('Door_Leaf').quaternion;
    return 2 * Math.atan2(Math.sqrt(q.x * q.x + q.y * q.y + q.z * q.z), q.w) * 180 / Math.PI > 99; }, null, { timeout: 30000 });
  expect(await page.evaluate(() => ({ open: ASTREA.Interaction.items[0].open, solid: ASTREA.Interaction.items[0].collider.enabled })))
    .toEqual({ open: true, solid: false });
  await hold(page, ['KeyW'], 40);                                   // traverse la porte ouverte
  p = await state(page);
  expect(p.z, 'à l\'intérieur de la maison').toBeLessThan(door.z - 1.0);
  expect(Math.abs(p.y - (door.y + 0.04)), 'à la hauteur du plancher').toBeLessThan(0.15);
});

test('porte : fermeture refusée dans l\'ouverture, acceptée ensuite', async ({ page }) => {
  await waitForGame(page);
  const door = await page.evaluate(() => { const i = ASTREA.Interaction.items[0]; return { x: i.x, y: i.y, z: i.z }; });
  await teleport(page, door.x, door.z + 3.0, null);
  await hold(page, ['KeyW'], 30);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => ASTREA.Interaction.items[0].open === true);
  await teleport(page, door.x, door.z - 0.2, door.y + 0.04);        // debout dans l'ouverture
  await page.keyboard.press('KeyE'); await advance(page, 3);
  expect(await page.evaluate(() => ASTREA.Interaction.items[0].open), 'fermeture refusée').toBe(true);
  expect(await page.locator('#prompt').textContent()).toContain('Impossible de fermer');
  await teleport(page, door.x, door.z - 1.6, door.y + 0.04);        // à l'intérieur, hors de l'ouverture
  await page.keyboard.press('KeyE'); await advance(page, 3);
  expect(await page.evaluate(() => ({ open: ASTREA.Interaction.items[0].open, solid: ASTREA.Interaction.items[0].collider.enabled })))
    .toEqual({ open: false, solid: true });
});

test('coffre : ouverture du couvercle', async ({ page }) => {
  await waitForGame(page);
  const c = await page.evaluate(() => { const i = ASTREA.Interaction.items[1]; return { x: i.x, y: i.y, z: i.z, kind: i.kind }; });
  expect(c.kind).toBe('chest');
  await teleport(page, c.x + 0.6, c.z + 1.3, c.y);
  expect(await page.locator('#prompt').textContent()).toContain('Ouvrir le coffre');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => { const q = ASTREA.Interaction.items[1].root.getObjectByName('Chest_Lid').quaternion;
    return 2 * Math.atan2(Math.sqrt(q.x * q.x + q.y * q.y + q.z * q.z), q.w) * 180 / Math.PI > 109.5; }, null, { timeout: 30000 });
  expect(Math.abs(await angleOf(page, 1, 'Chest_Lid') - 110), 'angle final du couvercle').toBeLessThan(1);
  expect(await page.locator('#prompt').textContent()).toContain('Fermer le coffre');
});

test('pont : monter la rampe jusqu\'au tablier, rester dessous en passant sous l\'arche, parapets', async ({ page }) => {
  await waitForGame(page);
  const ground = await page.evaluate(() => ASTREA.debug.world.heightAt(-4, 46));
  await teleport(page, -4, 46, null);                               // sous l'arche
  await advance(page, 6);
  expect((await state(page)).y, 'reste au sol sous l\'arche').toBeLessThan(ground + 1.0);
  await teleport(page, -4, 30, null);
  await hold(page, ['ShiftLeft', 'KeyS'], 30);                      // course vers +Z : rampe puis tablier
  let p = await state(page);
  expect(p.y, 'sur le tablier').toBeGreaterThan(ground + 3.4);
  expect(p.z).toBeGreaterThan(41);
  await hold(page, ['KeyD'], 20);                                   // vers le parapet
  p = await state(page);
  expect(p.x, 'bloqué par le parapet').toBeLessThan(-3.0);
  expect(p.x).toBeGreaterThan(-4.2);
});

test('mobile : le bouton Interagir apparaît près de la porte et l\'ouvre', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Test réservé au profil mobile');
  await waitForGame(page);
  const door = await page.evaluate(() => { const i = ASTREA.Interaction.items[0]; return { x: i.x, z: i.z }; });
  await teleport(page, door.x, door.z + 6, null);
  await advance(page, 3);
  expect(await page.locator('#btn-act').isVisible(), 'bouton caché loin de la porte').toBe(false);
  await teleport(page, door.x, door.z + 1.8, null);
  await advance(page, 3);
  expect(await page.locator('#btn-act').isVisible(), 'bouton visible près de la porte').toBe(true);
  await page.locator('#btn-act').click();
  await page.waitForFunction(() => ASTREA.Interaction.items[0].open === true, null, { timeout: 15000 });
});

test('captures et mesures de rendu du monde avec décor', async ({ page }, testInfo) => {
  await waitForGame(page);
  await loadTestCharacter(page);
  await teleport(page, 20, -6, null, 0); await advance(page, 8);
  await page.screenshot({ path: path.join(SHOTS, `integration-maison-${testInfo.project.name}.png`) });
  await teleport(page, -4, 24, null, Math.PI); await advance(page, 8);
  await page.screenshot({ path: path.join(SHOTS, `integration-pont-${testInfo.project.name}.png`) });
  const r = await page.evaluate(() => ({ calls: ASTREA.debug.renderer.info.render.calls, triangles: ASTREA.debug.renderer.info.render.triangles,
    textures: ASTREA.debug.renderer.info.memory.textures, geometries: ASTREA.debug.renderer.info.memory.geometries }));
  expect(r.calls).toBeGreaterThan(0);
  let existing = {};
  try { existing = JSON.parse(fs.readFileSync(PERF, 'utf8')); } catch (e) { /* premier écrit */ }
  existing[testInfo.project.name] = r;
  fs.writeFileSync(PERF, JSON.stringify(existing, null, 2));
});

test('échelle : personnage à 1,78 m, porte ≈ 2 m, maison entre 3 et 5 fois le personnage', async ({ page }) => {
  await waitForGame(page);
  await loadTestCharacter(page);
  const s = await page.evaluate(() => {
    const d = ASTREA.debug, box = o => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
    const house = d.scene.getObjectByName('House_Medieval_01');
    const door = ASTREA.Interaction.items[0].root;
    const hs = house ? box(house) : null;
    const ds = box(door);
    return { player: box(d.player.root).y, house: hs ? hs.y : null, door: ds.y };
  });
  expect(Math.abs(s.player - 1.78), 'taille du personnage').toBeLessThan(0.05);
  expect(s.house, 'la maison est présente dans la scène').not.toBeNull();
  const ratio = s.house / s.player;
  expect(ratio, 'rapport maison / personnage').toBeGreaterThan(3);
  expect(ratio, 'rapport maison / personnage').toBeLessThan(5);
  expect(s.door, 'hauteur de la porte').toBeGreaterThan(2.0);
});
