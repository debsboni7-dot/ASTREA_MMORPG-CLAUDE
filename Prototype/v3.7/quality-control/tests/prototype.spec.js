// Tests automatisés du prototype ASTREA dans un vrai navigateur Chromium.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');
const { routeCdn, browserAvailable, collectErrors, waitForGame } = require('./helpers');

const SHOTS = path.resolve(__dirname, '../screenshots');
const PERF = path.resolve(__dirname, '../reports/perf.json');
const perf = {};

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(!browserAvailable(), 'Chromium indisponible (CHROMIUM_PATH introuvable) : test non exécuté');
  await routeCdn(page);
  testInfo.errors = collectErrors(page);
});

test.afterAll(() => {
  // Chaque projet (bureau, mobile) tourne dans son propre worker : on fusionne avec le fichier existant.
  fs.mkdirSync(path.dirname(PERF), { recursive: true });
  let existing = {};
  try { existing = JSON.parse(fs.readFileSync(PERF, 'utf8')); } catch (e) { /* premier écrit */ }
  fs.writeFileSync(PERF, JSON.stringify(Object.assign(existing, perf), null, 2));
});

test('chargement sans erreur JavaScript', async ({ page }) => {
  const errors = collectErrors(page);
  await waitForGame(page);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('pont multijoueur chargé et désactivé sans session authentifiée', async ({ page }) => {
  await waitForGame(page);
  await page.waitForFunction(() => window.ASTREA && ASTREA.MultiplayerSession && ASTREA.MultiplayerSession.ready);
  const ready = await page.evaluate(async () => {
    const session = ASTREA.MultiplayerSession;
    if (!session || !session.ready) return { exists: false };
    const factory = await session.ready;
    return {
      exists: true,
      factoryAvailable: typeof factory === 'function',
      configured: session.isConfigured(),
      networkAuthority: ASTREA.debug.player.networkAuthority
    };
  });
  expect(ready.exists).toBe(true);
  expect(ready.factoryAvailable).toBe(true);
  expect(ready.configured).toBe(false);
  expect(ready.networkAuthority).toBe(false);
});

test('le client ne prédit pas la position horizontale en mode autoritaire', async ({ page }) => {
  await waitForGame(page);
  const result = await page.evaluate(() => {
    const player = ASTREA.debug.player;
    const before = { x: player.position.x, z: player.position.z };
    player.setNetworkAuthority(true);
    player.update(0.1, { moveX: 1, moveZ: 0, run: false });
    const predicted = { x: player.position.x, z: player.position.z };
    player.applyAuthoritativeState({ x: 2.5, z: -3.5 });
    const authoritative = { x: player.position.x, z: player.position.z };
    player.setNetworkAuthority(false);
    return { before, predicted, authoritative };
  });
  expect(result.predicted).toEqual(result.before);
  expect(result.authoritative).toEqual({ x: 2.5, z: -3.5 });
});

test('deux clients Chromium partagent les déplacements autoritaires et les départs', async ({ page, browser }) => {
  const sessionFor = async playerId => {
    const response = await fetch('http://localhost:8123/__test__/session?playerId=' + encodeURIComponent(playerId));
    expect(response.status).toBe(200);
    return response.json();
  };
  const firstSession = await sessionFor('qc-player-1');
  const secondSession = await sessionFor('qc-player-2');
  const manifest = {
    appearances: {
      'qc-human': {
        modelUrl: 'assets/models/femme_meshy.glb',
        animations: {
          Idle: 'assets/models/femme_idle.glb',
          Walk: 'assets/models/femme_walk.glb'
        }
      }
    },
    equipment: {}
  };
  const injectPlayer = async (targetPage, session, name, characterId) => {
    await targetPage.addInitScript(({ sessionConfig, playerName, id, appearanceManifest }) => {
      window.ASTREA_MULTIPLAYER_CONFIG = {
        enabled: true,
        baseUrl: sessionConfig.baseUrl,
        sessionToken: sessionConfig.sessionToken,
        localPlayerId: sessionConfig.playerId
      };
      window.ASTREA_CHARACTER_ROSTER = [{
        characterId: id,
        name: playerName,
        level: 1,
        cls: 'Humain',
        race: 'human',
        sex: 'male',
        appearanceKey: 'qc-human',
        equipment: {}
      }];
      window.ASTREA_CHARACTER_APPEARANCE_MANIFEST = appearanceManifest;
    }, { sessionConfig: session, playerName: name, id: characterId, appearanceManifest: manifest });
  };

  const secondContext = await browser.newContext({ baseURL: 'http://localhost:8123', viewport: { width: 1280, height: 720 } });
  const secondPage = await secondContext.newPage();
  const secondErrors = collectErrors(secondPage);
  try {
    await injectPlayer(page, firstSession, 'Test Kael', 'qc-character-1');
    await injectPlayer(secondPage, secondSession, 'Test Lyssia', 'qc-character-2');
    await routeCdn(secondPage);

    await waitForGame(page);
    await waitForGame(secondPage);
    await page.waitForFunction(() => ASTREA.MultiplayerSession.connected);
    await secondPage.waitForFunction(() => ASTREA.MultiplayerSession.connected);

    await page.waitForFunction(() => ASTREA.debug.multiplayerView.remotePlayerCount === 1, null, { timeout: 15000 });
    await secondPage.waitForFunction(() => ASTREA.debug.multiplayerView.remotePlayerCount === 1, null, { timeout: 15000 });

    const firstStartZ = await page.evaluate(() => ASTREA.debug.player.position.z);
    await page.keyboard.down('KeyW');
    await page.waitForFunction(z => ASTREA.debug.player.position.z < z - 0.25, firstStartZ, { timeout: 15000 });
    await page.keyboard.up('KeyW');

    await secondPage.waitForFunction(playerId => {
      const remote = ASTREA.debug.scene.getObjectByName('remote-player:' + playerId);
      return !!remote && remote.position.z < -0.2;
    }, 'qc-player-1', { timeout: 15000 });
    await page.waitForFunction(() =>
      ASTREA.MultiplayerSession.state && ASTREA.MultiplayerSession.state.moving === false,
      null,
      { timeout: 10000 }
    );

    await page.evaluate(() => ASTREA.MultiplayerSession.disconnect());
    await secondPage.waitForFunction(() =>
      ASTREA.debug.scene.getObjectByName('remote-player:qc-player-1') === undefined,
      null,
      { timeout: 15000 }
    );
    expect(secondErrors.filter(error => error.startsWith('pageerror:'))).toEqual([]);
  } finally {
    await secondContext.close();
  }
});

test('moteur 3D initialisé avec WebGL', async ({ page }) => {
  await waitForGame(page);
  const info = await page.evaluate(() => {
    const r = ASTREA.debug.renderer;
    return { gl: !!r.getContext(), three: THREE.REVISION, children: ASTREA.debug.scene.children.length };
  });
  expect(info.gl).toBe(true);
  expect(info.three).toBe('128');
  expect(info.children).toBeGreaterThan(3); // lumières, terrain, joueur
});

test('le monde 3D s\'affiche (capture non uniforme)', async ({ page }, testInfo) => {
  await waitForGame(page);
  await page.waitForTimeout(800);
  const buf = await page.screenshot({ path: path.join(SHOTS, `monde-${testInfo.project.name}.png`) });
  const png = PNG.sync.read(buf);
  const colors = new Set();
  let nonBg = 0;
  const total = png.width * png.height;
  for (let i = 0; i < png.data.length; i += 4 * 16) {
    const r = png.data[i], g = png.data[i + 1], b = png.data[i + 2];
    colors.add((r >> 4) << 8 | (g >> 4) << 4 | (b >> 4));
    if (Math.abs(r - 0x1a) + Math.abs(g - 0x18) + Math.abs(b - 0x30) > 30) nonBg++;
  }
  const sampled = total / 16;
  expect(nonBg / sampled, 'part de pixels différents du fond').toBeGreaterThan(0.2);
  expect(colors.size, 'nombre de teintes distinctes').toBeGreaterThan(20);
});

test('le personnage est présent et visible à l\'écran', async ({ page }) => {
  await waitForGame(page);
  const v = await page.evaluate(() => {
    const d = ASTREA.debug;
    const p = d.player.root.position.clone();
    const ndc = new THREE.Vector3(p.x, p.y + 1, p.z).project(d.camera);
    return { inScene: d.scene.children.includes(d.player.root), x: ndc.x, y: ndc.y, z: ndc.z };
  });
  expect(v.inScene).toBe(true);
  expect(Math.abs(v.x)).toBeLessThan(1);
  expect(Math.abs(v.y)).toBeLessThan(1);
  expect(v.z).toBeLessThan(1);
});

test('déplacement clavier (W) et orientation relative à la caméra', async ({ page }) => {
  await waitForGame(page);
  const before = await page.evaluate(() => ({ x: ASTREA.debug.player.position.x, z: ASTREA.debug.player.position.z }));
  // On maintient W jusqu'à ce que le déplacement soit réellement constaté (rendu logiciel lent : pas de durée fixe).
  await page.keyboard.down('KeyW');
  await page.waitForFunction(b => Math.hypot(ASTREA.debug.player.position.x - b.x, ASTREA.debug.player.position.z - b.z) > 0.3,
    before, { timeout: 30000 }).catch(() => {});
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(100);
  const after = await page.evaluate(() => ({ x: ASTREA.debug.player.position.x, z: ASTREA.debug.player.position.z }));
  const dist = Math.hypot(after.x - before.x, after.z - before.z);
  expect(dist, 'distance parcourue').toBeGreaterThan(0.3);
  // Caméra à yaw 0 : W doit faire avancer vers -Z.
  expect(after.z).toBeLessThan(before.z);
});

test('caméra : rotation par glissement et zoom à la molette', async ({ page }) => {
  await waitForGame(page);
  const canvas = page.locator('#game');
  const box = await canvas.boundingBox();
  const cx = box.x + box.width * 0.7, cy = box.y + box.height * 0.3;
  const yaw0 = await page.evaluate(() => ASTREA.debug.tpCam.yaw);
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 120, cy, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  const yaw1 = await page.evaluate(() => ASTREA.debug.tpCam.yaw);
  expect(Math.abs(yaw1 - yaw0), 'rotation de la caméra').toBeGreaterThan(0.2);

  const d0 = await page.evaluate(() => ASTREA.debug.tpCam.distance);
  await page.mouse.move(cx, cy);
  await page.mouse.wheel(0, 300);
  // Attente basée sur la condition (et non sur une durée fixe) : le rendu logiciel est lent
  await page.waitForFunction(d => ASTREA.debug.tpCam.distance > d, d0, { timeout: 10000 }).catch(() => {});
  const d1 = await page.evaluate(() => ASTREA.debug.tpCam.distance);
  expect(d1, 'distance après molette').toBeGreaterThan(d0);
});

test('caméra suit le personnage et reste au-dessus de lui', async ({ page }) => {
  await waitForGame(page);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1200);
  await page.keyboard.up('KeyD');
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => {
    const d = ASTREA.debug;
    return { cam: d.camera.position.y, player: d.player.position.y, px: d.player.position.x, tx: d.tpCam.target.x };
  });
  expect(r.cam).toBeGreaterThan(r.player);
  expect(Math.abs(r.tx - r.px), 'décalage cible / joueur').toBeLessThan(2);
});

test('joystick tactile déplace le personnage (mobile)', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Test réservé au profil mobile');
  await waitForGame(page);
  const joy = await page.locator('#joy').boundingBox();
  const cx = joy.x + joy.width / 2, cy = joy.y + joy.height / 2;
  const before = await page.evaluate(() => ASTREA.debug.player.position.x);
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 45, cy, { steps: 5 });
  await page.waitForTimeout(1200);
  const mid = await page.evaluate(() => ASTREA.Input.state.joyX);
  await page.mouse.up();
  expect(mid, 'valeur du joystick en X').toBeGreaterThan(0.5);
  const after = await page.evaluate(() => ASTREA.debug.player.position.x);
  expect(Math.abs(after - before), 'déplacement latéral').toBeGreaterThan(0.3);
});

test('GLB du personnage absent : le placeholder reste, sans erreur bloquante', async ({ page }) => {
  // Le modèle existe désormais : on simule son absence pour vérifier le comportement de repli.
  await page.route('**/femme_meshy.glb', route => route.abort());
  const errors = collectErrors(page);
  await waitForGame(page);
  await page.waitForTimeout(500);
  const ok = await page.evaluate(() => {
    const ph = ASTREA.debug.player.placeholder;
    return ph.children.length > 0 && ph.children[0].geometry.type === 'CylinderGeometry';
  });
  expect(ok).toBe(true);
  expect(errors.filter(e => e.includes('pageerror')), 'erreurs bloquantes').toEqual([]);
});

test('rendu amélioré : tone mapping, terrain détaillé et ombres pilotées', async ({ page }) => {
  await waitForGame(page);
  const graphics = await page.evaluate(() => ({
    toneMapping: ASTREA.debug.renderer.toneMapping,
    shadowAutoUpdate: ASTREA.debug.renderer.shadowMap.autoUpdate,
    terrainSegments: ASTREA.debug.world.terrain.geometry.parameters.widthSegments
  }));
  expect(graphics.toneMapping).toBe(THREE.ACESFilmicToneMapping);
  expect(graphics.shadowAutoUpdate).toBe(false);
  expect(graphics.terrainSegments).toBeGreaterThanOrEqual(120);
});

test('performance : FPS mesuré dans cet environnement', async ({ page }, testInfo) => {
  await waitForGame(page);
  const fps = await page.evaluate(() => new Promise(res => {
    let n = 0; const t0 = performance.now();
    function f() { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(n / ((performance.now() - t0) / 1000)); }
    requestAnimationFrame(f);
  }));
  const triangles = await page.evaluate(() => {
    let t = 0; ASTREA.debug.scene.traverse(o => { if (o.isMesh) t += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3; });
    return t;
  });
  perf[testInfo.project.name] = { fps: Math.round(fps), triangles, viewport: testInfo_name(page) };
  expect(triangles).toBeGreaterThan(0);
});

function testInfo_name(page) { return page.viewportSize() ? `${page.viewportSize().width}x${page.viewportSize().height}` : 'inconnu'; }

test('vue multijoueur : charge un avatar distant injecté puis le retire à la déconnexion', async ({ page }) => {
  await waitForGame(page);
  const result = await page.evaluate(async () => {
    const scene = ASTREA.debug.scene;
    const local = { id: 'local-test', x: 0, z: 0, moving: false };
    const other = { id: 'remote-test', x: 2, z: 3, moving: true };
    let state = { players: [local, other] };
    const client = {
      connect: async () => state,
      sync: async () => state,
      getState: () => state,
      leave: async () => {}
    };
    const view = new ASTREA.MultiplayerView(scene, {
      loaderFactory: () => ({
        load: (url, done) => done(url === 'avatar-test.glb'
          ? { scene: new THREE.Group(), animations: [] }
          : { animations: [] })
      })
    });
    await view.connect({
      client,
      localPlayerId: local.id,
      resolveAppearance: player => player.id === other.id ? { modelUrl: 'avatar-test.glb' } : null
    });
    view.update(1 / 60);
    const loaded = view.remotePlayerCount;
    const rendered = scene.getObjectByName('remote-player:' + other.id) !== undefined;
    state = { players: [local] };
    await view.sync();
    const removed = view.remotePlayerCount === 0 && !scene.getObjectByName('remote-player:' + other.id);
    await view.disconnect({ leave: false });
    return { loaded, rendered, removed };
  });
  expect(result.loaded).toBe(1);
  expect(result.rendered).toBe(true);
  expect(result.removed).toBe(true);
});

test('catalogue de personnages : résout la race, le modèle et les équipements depuis des clés autorisées', async ({ page }) => {
  await waitForGame(page);
  const result = await page.evaluate(() => {
    const resolve = ASTREA.CharacterAppearanceCatalog.createResolver({
      appearances: {
        'human-male-01': {
          modelUrl: 'assets/models/human_male.glb',
          animations: { Idle: 'assets/models/human_idle.glb', Walk: 'assets/models/human_walk.glb' }
        }
      },
      equipment: {
        'iron-helm': {
          modelUrl: 'assets/models/iron_helm.glb',
          boneName: 'Head',
          position: [0, 0.1, 0]
        }
      }
    });
    const player = {
      id: 'remote-catalog-test',
      character: {
        characterId: 'char-01', race: 'human', sex: 'male', level: 85,
        appearanceKey: 'human-male-01',
        equipment: { head: 'iron-helm', chest: null }
      }
    };
    const appearance = resolve(player);
    const unknown = resolve({ character: { appearanceKey: 'not-in-catalog', equipment: {} } });
    return {
      modelUrl: appearance.modelUrl,
      idle: appearance.animations.Idle,
      equipmentCount: appearance.equipment.length,
      bone: appearance.equipment[0].boneName,
      unknownIsNull: unknown === null
    };
  });
  expect(result.modelUrl).toBe('assets/models/human_male.glb');
  expect(result.idle).toBe('assets/models/human_idle.glb');
  expect(result.equipmentCount).toBe(1);
  expect(result.bone).toBe('Head');
  expect(result.unknownIsNull).toBe(true);
});


test('aperçu de sélection charge le même GLB et les pièces d’équipement du profil', async ({ page }) => {
  await waitForGame(page);
  const loaded = await page.evaluate(async () => {
    const urls = [];
    const originalLoader = THREE.GLTFLoader;
    THREE.GLTFLoader = function () {
      this.load = (url, done) => {
        urls.push(url);
        const model = new THREE.Group();
        const head = new THREE.Bone();
        head.name = 'Head';
        model.add(head);
        done({ scene: model, animations: [] });
      };
    };
    const canvas = document.createElement('canvas');
    canvas.style.width = '240px';
    canvas.style.height = '420px';
    document.body.appendChild(canvas);
    const preview = ASTREA.CharacterPreview(canvas);
    const profile = {
      characterId: 'preview-01', name: 'Kael', race: 'human', sex: 'male', level: 85,
      appearanceKey: 'human-male-01',
      equipment: { head: 'red-helm', chest: null, legs: null, feet: null, weapon: null, offhand: null }
    };
    const manifest = {
      appearances: { 'human-male-01': { modelUrl: 'assets/models/human_male.glb', animations: {} } },
      equipment: { 'red-helm': { modelUrl: 'assets/models/red_armor_helm.glb', boneName: 'Head' } }
    };
    const accepted = preview.setCharacter(profile, manifest);
    await new Promise(resolve => setTimeout(resolve, 40));
    preview.dispose();
    canvas.remove();
    THREE.GLTFLoader = originalLoader;
    return { accepted, urls };
  });
  expect(loaded.accepted).toBe(true);
  expect(loaded.urls).toContain('assets/models/human_male.glb');
  expect(loaded.urls).toContain('assets/models/red_armor_helm.glb');
});
