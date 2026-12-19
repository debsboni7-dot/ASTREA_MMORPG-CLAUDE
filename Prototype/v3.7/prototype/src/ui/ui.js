// Pilotage de l'interface : démarrage depuis la sélection, touches I / M / Échap, blocage des commandes de jeu.
window.ASTREA = window.ASTREA || {};
ASTREA.Game = (function () {
  let started = false;
  return {
    started: function () { return started; },
    // Vrai quand les commandes de jeu sont suspendues (menu, panneau ouvert, transition en cours)
    blocking: function () { return !started || !!ASTREA.Screens.modalOpen() || ASTREA.Screens.isBusy(); },
    start: function () { started = true; }
  };
})();

ASTREA.UI = (function () {
  let invEl, mapEl, shopEl, optionsEl, playerRef = null, ready = false;
  function note(t) { const n = document.getElementById('main-note'); if (n) n.textContent = t; }
  function openModal(el, afterOpen) {
    if (!ASTREA.Game.started() || ASTREA.Screens.isBusy()) return;
    if (ASTREA.Screens.modalOpen()) return;
    ASTREA.Screens.showModal(el).then(function () { if (afterOpen) afterOpen(); if (el === shopEl && ASTREA.Shop) ASTREA.Shop.show(); });
  }
  function closeModal() { ASTREA.Screens.hideModal(); }
  function openFromMenu(el) { if (ASTREA.Screens.isBusy() || ASTREA.Screens.modalOpen()) return; ASTREA.Screens.showModal(el).then(function () { if (el === shopEl && ASTREA.Shop) ASTREA.Shop.show(); }); }
  function toggle(el) {
    if (ASTREA.Screens.modalOpen() === el) closeModal();
    else if (!ASTREA.Screens.modalOpen()) openModal(el, function () { if (el === mapEl) ASTREA.WorldMap.refresh(); });
  }
  // Bascule vue 3e / 1re personne (inactif pendant un menu, un panneau ou une transition).
  function toggleView() {
    if (ASTREA.Game.blocking()) return;
    const cam = playerRef && playerRef._cam;
    if (!cam || !cam.toggleView) return;
    ASTREA.Hud.flash(cam.toggleView() ? 'hud.view.fp' : 'hud.view.tp');
  }
  function onKey(e) {
    if (!ASTREA.Game.started()) return;
    if (e.code === 'Escape') { if (ASTREA.Screens.modalOpen()) closeModal(); return; }
    if (e.code === 'KeyI') toggle(invEl);
    if (e.code === 'KeyM') toggle(mapEl);
    if (e.code === 'KeyV' && !e.repeat) toggleView();
    if (/^Digit[0-9]$/.test(e.code) && !ASTREA.Screens.modalOpen()) ASTREA.Hud.flash('hud.noskill');
  }

  function init(player, scene) {
    playerRef = player;
    invEl = document.getElementById('modal-inventory');
    mapEl = document.getElementById('modal-map');
    shopEl = document.getElementById('modal-shop');
    optionsEl = document.getElementById('modal-options');
    ASTREA.I18n.apply(document.body);
    ASTREA.Hud.init();
    ASTREA.Inventory.init();
    ASTREA.Shop.init();
    ASTREA.Options.init();
    ASTREA.WorldMap.init();
    ASTREA.WorldMap.setPlayer(player);
    document.getElementById('hud-inv').addEventListener('click', function () { toggle(invEl); });
    document.getElementById('hud-view').addEventListener('click', toggleView);
    document.getElementById('hud-shop').addEventListener('click', function () { toggle(shopEl); });
    document.getElementById('hud-options').addEventListener('click', function () { toggle(optionsEl); });
    document.getElementById('hud-map').addEventListener('click', function () { toggle(mapEl); });
    document.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', closeModal); });
    window.addEventListener('keydown', onKey);
    ASTREA.Select.init(function (idx) {
      if (ASTREA.Screens.isBusy()) return;
      const selected = ASTREA.Select.roster()[idx];
      const profile = selected && (selected.profile || (selected.characterId ? selected : null));
      const manifest = window.ASTREA_CHARACTER_APPEARANCE_MANIFEST;
      const enterWorld = function () {
        ASTREA.Loading.run(function () {
          ASTREA.Game.start();
          document.body.classList.add('playing');
          ASTREA.Screens.go(document.getElementById('screen-hud'));
        });
      };

      const networkRequested = window.ASTREA_MULTIPLAYER_CONFIG && window.ASTREA_MULTIPLAYER_CONFIG.enabled === true;
      if (networkRequested) {
        const message = document.getElementById('select-msg');
        if (!ASTREA.MultiplayerSession) {
          if (message) message.textContent = 'Initialisation du réseau… réessayez dans un instant.';
          return;
        }
        if (!ASTREA.MultiplayerSession.isConfigured()) {
          if (message) message.textContent = 'Configuration multijoueur invalide.';
          return;
        }
        if (!profile || typeof profile.characterId !== 'string' || !profile.characterId) {
          if (message) message.textContent = 'Connexion impossible : aucun personnage serveur sélectionné.';
          return;
        }
        if (message) message.textContent = 'Connexion au monde ASTREA…';
        ASTREA.MultiplayerSession.connect({
          player: player,
          multiplayerView: ASTREA.debug && ASTREA.debug.multiplayerView,
          selectedCharacterId: profile.characterId
        }).then(function () {
          window.ASTREA_ACTIVE_CHARACTER_PROFILE = profile;
          enterWorld();
        }).catch(function (error) {
          console.error('[ASTREA multiplayer] Connexion au monde impossible', error);
          if (message) message.textContent = 'Connexion impossible : ' + (error && error.message || 'serveur indisponible');
        });
        return;
      }

      // Mode local de prototype uniquement. Aucun joueur distant n'est simulé.
      if (profile && manifest && player && typeof player.loadCharacterProfile === 'function') {
        window.ASTREA_ACTIVE_CHARACTER_PROFILE = profile;
        player.loadCharacterProfile(profile, manifest);
      }
      enterWorld();
    });
    // Menu principal : Jouer ouvre la sélection ; Boutique et Options ouvrent leurs panneaux ; Quitter explique comment fermer le prototype.
    document.getElementById('main-play').addEventListener('click', function () { if (!ASTREA.Screens.isBusy()) ASTREA.Screens.go(document.getElementById('screen-select')); });
    document.getElementById('main-options').addEventListener('click', function () { openFromMenu(optionsEl); });
    document.getElementById('main-shop').addEventListener('click', function () { openFromMenu(shopEl); });
    document.getElementById('main-quit').addEventListener('click', function () { note('Fermez l\'onglet du navigateur pour quitter le prototype.'); });
    ASTREA.Screens.setInitial(document.getElementById('screen-main'));
    ready = true;
  }
  return { init: init, closeModal: closeModal, ready: function () { return ready; } };
})();
