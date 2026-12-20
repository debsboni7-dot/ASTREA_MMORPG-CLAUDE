// Point d'entrée : rendu adaptatif, qualité graphique et boucle de jeu.
(function () {
  const canvas = document.getElementById('game');
  ASTREA.Options.load();
  const quality = ASTREA.Options.get().quality;
  const mobile = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 700;
  const deviceCap = mobile ? 1.2 : 1.5;
  const targetPixelRatio = Math.min(window.devicePixelRatio || 1, ASTREA.Options.pixelRatioCap(), deviceCap);
  let pixelRatio = targetPixelRatio;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false
    });
  } catch (e) {
    if (window.ASTREA_DIAG) ASTREA_DIAG.report('WebGL indisponible sur cet appareil/navigateur : ' + (e && e.message || e));
    throw e;
  }
  renderer.setPixelRatio(pixelRatio);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 500);

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  const tpCam = new ASTREA.ThirdPersonCamera(camera);
  ASTREA.Interaction.init();
  let world = null, player = null, multiplayerView = null, ready = false;
  const NO_INPUT = { moveX: 0, moveZ: 0, run: false, interact: false };

  function start(propsOk) {
    try {
      ASTREA.World.setPads((propsOk ? ASTREA.Props.pads() : []).concat(ASTREA.Scenery.pads()));
      world = ASTREA.World.create(scene, quality);
      player = new ASTREA.Player(scene, world);
      multiplayerView = new ASTREA.MultiplayerView(scene);
      player.attachCamera(tpCam);
      if (propsOk) ASTREA.Props.build(scene);
      ASTREA.Scenery.build(scene, world, renderer, quality);
      ASTREA.Options.attach({renderer:renderer,camera:tpCam,scenery:ASTREA.Scenery});
      ASTREA.debug = {
        renderer: renderer, scene: scene, camera: camera, world: world, player: player, tpCam: tpCam,
        props: ASTREA.Props, interaction: ASTREA.Interaction, propsOk: propsOk, multiplayerView: multiplayerView
      };
      ready = true;
    } catch (e) {
      console.error(e);
      if (window.ASTREA_DIAG) ASTREA_DIAG.report('Initialisation 3D : ' + (e && e.message || e));
    }
    ASTREA.UI.init(player, scene);
  }

  ASTREA.Props.preload().then(function () { start(true); }, function (e) {
    console.warn('Décor indisponible :', e && e.message || e);
    start(false);
  });

  // Mesure sur le temps réel (pas sur le delta plafonné de la simulation).
  let frames = 0, sampleMs = 0, last = performance.now();
  let shadowPending = false, shadowTicks = 0, autoShadowsOff = false;

  function frame(now) {
    const elapsed = Math.max(0, now - last);
    const dt = Math.min(0.05, elapsed / 1000);
    last = now;

    if (ready) {
      ASTREA.Input.update();
      const blocked = ASTREA.Game.blocking();
      const cmd = blocked ? NO_INPUT : ASTREA.Input.state;
      if (blocked) ASTREA.Input.state.interact = false;
      const look = ASTREA.Input.consumeLook(), zoom = ASTREA.Input.consumeZoom();
      player.update(dt, cmd);
      if (ASTREA.MultiplayerSession) ASTREA.MultiplayerSession.update(dt, cmd, tpCam.yaw);
      if (multiplayerView) multiplayerView.update(dt);
      ASTREA.Interaction.update(dt, player, cmd);
      tpCam.update(dt, blocked ? { dx: 0, dy: 0 } : look, blocked ? 0 : zoom, player.position);
      ASTREA.Scenery.update(dt, camera, player);

      if (ASTREA.Scenery.consumeShadowDirty && ASTREA.Scenery.consumeShadowDirty()) shadowPending = true;
      if (renderer.shadowMap.enabled && shadowPending) {
        shadowTicks++;
        if (shadowTicks % ASTREA.Scenery.shadowUpdateInterval() === 0) {
          renderer.shadowMap.needsUpdate = true;
          shadowPending = false;
        }
      } else if (!renderer.shadowMap.enabled) shadowPending = false;

      if (ASTREA.Game.started()) {
        ASTREA.Hud.update(dt, player);
        if (ASTREA.Screens.modalOpen() === document.getElementById('modal-map')) ASTREA.WorldMap.refresh();
      }
      ASTREA.debug.frames = (ASTREA.debug.frames || 0) + 1;
    }

    renderer.render(scene, camera);
    sampleMs += elapsed;
    frames++;

    if (sampleMs >= 2000) {
      const fps = frames * 1000 / sampleMs;
      const fpsEl = document.getElementById('astrea-fps');
      if (fpsEl && ASTREA.Options && ASTREA.Options.get().showFps) fpsEl.textContent = Math.round(fps) + ' FPS';

      const cap = Math.min(window.devicePixelRatio || 1, ASTREA.Options.pixelRatioCap(), deviceCap);
      if (pixelRatio > cap) {
        pixelRatio = cap;
        renderer.setPixelRatio(pixelRatio);
      } else if (fps < 34 && pixelRatio > 0.7) {
        pixelRatio = Math.max(0.7, pixelRatio - 0.1);
        renderer.setPixelRatio(pixelRatio);
      } else if (fps > 55 && pixelRatio < cap) {
        pixelRatio = Math.min(cap, pixelRatio + 0.05);
        renderer.setPixelRatio(pixelRatio);
      }

      const wantsShadows = ASTREA.Options.get().shadows;
      if (fps < 24 && wantsShadows && !autoShadowsOff) {
        ASTREA.Scenery.setShadows(false, ASTREA.Options.get().quality);
        autoShadowsOff = true;
      } else if (fps > 42 && wantsShadows && autoShadowsOff) {
        ASTREA.Scenery.setShadows(true, ASTREA.Options.get().quality);
        autoShadowsOff = false;
      }
      frames = 0;
      sampleMs = 0;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
