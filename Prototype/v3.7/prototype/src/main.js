// Point d'entrée : initialisation, boucle de jeu et adaptation simple de la qualité.
(function () {
  const canvas = document.getElementById('game');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true }); }
  catch (e) { if (window.ASTREA_DIAG) ASTREA_DIAG.report('WebGL indisponible sur cet appareil/navigateur : ' + (e && e.message || e)); throw e; }
  let pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);   // plafond 1,5 : moins de pixels à remplir sur téléphone
  renderer.setPixelRatio(pixelRatio);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 500);

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  renderer.outputEncoding = THREE.sRGBEncoding;   // couleurs correctes des textures glTF

  const tpCam = new ASTREA.ThirdPersonCamera(camera);
  ASTREA.Interaction.init();
  let world = null, player = null, multiplayerView = null, ready = false;
  const NO_INPUT = { moveX: 0, moveZ: 0, run: false, interact: false };

  function start(propsOk) {
    try {
      ASTREA.World.setPads((propsOk ? ASTREA.Props.pads() : []).concat(ASTREA.Scenery.pads()));
      world = ASTREA.World.create(scene);
      player = new ASTREA.Player(scene, world);
      multiplayerView = new ASTREA.MultiplayerView(scene);
      player.attachCamera(tpCam);
      // Le modèle est chargé après le choix du profil : ne pas imposer le modèle féminin par défaut.
      // Sans personnage sélectionné, le mannequin temporaire reste visible dans le prototype.
      if (propsOk) ASTREA.Props.build(scene);
      ASTREA.Scenery.build(scene, world, renderer);
      ASTREA.EnvironmentDetail.build(scene, world);
      ASTREA.Options.attach({renderer:renderer,camera:tpCam,scenery:ASTREA.Scenery});
      // Accès lecture seule pour les tests automatisés (quality-control).
      ASTREA.debug = { renderer: renderer, scene: scene, camera: camera, world: world, player: player, tpCam: tpCam,
                       props: ASTREA.Props, interaction: ASTREA.Interaction, propsOk: propsOk, multiplayerView: multiplayerView };
      ready = true;
    } catch (e) {
      // Une erreur 3D ne doit jamais empêcher d'afficher le menu : on la montre à l'écran.
      console.error(e);
      if (window.ASTREA_DIAG) ASTREA_DIAG.report('Initialisation 3D : ' + (e && e.message || e));
    }
    ASTREA.UI.init(player, scene);
  }

  // Les décors sont chargés avant la création du terrain (plateformes sous les bâtiments).
  // Si le chargement échoue, le jeu démarre quand même, sans décor.
  ASTREA.Props.preload().then(function () { start(true); }, function (e) { console.warn('Décor indisponible :', e && e.message || e); start(false); });

  // Si les images sont lentes, on réduit la résolution de rendu (jamais sous 0.75).
  let frames = 0, acc = 0, last = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (ready) {
      ASTREA.Input.update();
      // Pendant le menu ou un panneau ouvert, les commandes de jeu sont suspendues ; les animations continuent.
      const blocked = ASTREA.Game.blocking();
      const cmd = blocked ? NO_INPUT : ASTREA.Input.state;
      if (blocked) { ASTREA.Input.state.interact = false; }
      const look = ASTREA.Input.consumeLook(), zoom = ASTREA.Input.consumeZoom();
      player.update(dt, cmd);
      if (ASTREA.MultiplayerSession) ASTREA.MultiplayerSession.update(dt, cmd, tpCam.yaw);
      if (multiplayerView) multiplayerView.update(dt);
      ASTREA.Interaction.update(dt, player, cmd);
      tpCam.update(dt, blocked ? { dx: 0, dy: 0 } : look, blocked ? 0 : zoom, player.position);
      ASTREA.Scenery.update(dt, camera, player);
      if (ASTREA.Game.started()) {
        ASTREA.Hud.update(dt, player);
        if (ASTREA.Screens.modalOpen() === document.getElementById('modal-map')) ASTREA.WorldMap.refresh();
      }
      ASTREA.debug.frames = (ASTREA.debug.frames || 0) + 1;
    }
    renderer.render(scene, camera);

    acc += dt; frames++;
    if (acc > 2) {
      const fps = frames / acc;
      const fpsEl = document.getElementById('astrea-fps');
      if (fpsEl && ASTREA.Options && ASTREA.Options.get().showFps) fpsEl.textContent = Math.round(fps) + ' FPS';
      if (fps < 30 && pixelRatio > 0.75) {
        pixelRatio = Math.max(0.75, pixelRatio - 0.25);
        renderer.setPixelRatio(pixelRatio);
      } else if (fps < 30 && ASTREA.Scenery) {
        ASTREA.Scenery.setShadows(false);     // dernier recours : plus d'ombres portées sur un appareil très lent
      }
      frames = 0; acc = 0;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
