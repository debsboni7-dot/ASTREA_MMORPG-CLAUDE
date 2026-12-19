// Fournit Three.js r128 localement (depuis node_modules) à la place des CDN,
// pour que les tests ne dépendent pas du réseau. Le code du prototype n'est pas modifié.
const path = require('path');
const fs = require('fs');

const THREE_MIN = path.resolve(__dirname, '../node_modules/three/build/three.min.js');
const GLTF = path.resolve(__dirname, '../node_modules/three/examples/js/loaders/GLTFLoader.js');

async function routeCdn(page) {
  await page.route(/cdnjs\.cloudflare\.com\/.*three\.min\.js/, route =>
    route.fulfill({ path: THREE_MIN, contentType: 'text/javascript' }));
  await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/examples\/js\/loaders\/GLTFLoader\.js/, route =>
    route.fulfill({ path: GLTF, contentType: 'text/javascript' }));
}

function browserAvailable() {
  if (process.env.CHROMIUM_PATH) return fs.existsSync(process.env.CHROMIUM_PATH);
  return true; // Playwright utilisera son navigateur installé ; l'échec éventuel sera signalé par le test.
}

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  // Le fichier GLB est optionnel : son absence (404) est attendue tant que le modèle n'est pas livré.
  page.on('console', m => {
    if (m.type() !== 'error') return;
    if (/hero\.glb|femme_meshy\.glb|human_base_male_01\.glb/.test(m.location().url || '')) return;
    errors.push('console: ' + m.text());
  });
  return errors;
}

// Parcours d'entrée réel : menu principal → sélection → chargement → jeu. Attend la fin des transitions.
async function waitForGame(page) {
  await page.goto('/');
  await page.waitForFunction(() => window.ASTREA && window.ASTREA.debug, null, { timeout: 60000 });
  await page.waitForFunction(() => ASTREA.MultiplayerSession && ASTREA.MultiplayerSession.ready, null, { timeout: 30000 });
  await page.evaluate(() => ASTREA.MultiplayerSession.ready);
  if (!(await page.evaluate(() => ASTREA.Game.started()))) {
    // Menu principal -> sélection -> chargement -> jeu, comme le joueur.
    await page.locator('#main-play').click();
    await page.locator('#btn-play').waitFor({ state: 'visible', timeout: 120000 });
    await page.waitForFunction(() => !ASTREA.Screens.isBusy(), null, { timeout: 120000 });
    await page.locator('#btn-play').click();
    await page.waitForFunction(() => ASTREA.Game.started() && !ASTREA.Screens.isBusy(), null, { timeout: 150000 });
  }
  // Quelques images de jeu rendues avant de tester (le rendu logiciel est lent au démarrage).
  await page.waitForFunction(() => ASTREA.debug.frames >= 6, null, { timeout: 60000 });
}

module.exports = { routeCdn, browserAvailable, collectErrors, waitForGame };
