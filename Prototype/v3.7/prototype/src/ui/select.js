// Écran de sélection des personnages. Sélection et « Jouer » sont fonctionnels ; la création et la suppression
// ne sont pas implémentées et restent désactivées avec une explication.
window.ASTREA = window.ASTREA || {};
ASTREA.Select = (function () {
  // Aucun personnage fictif : seuls les profils réellement fournis par le serveur sont affichés.
  let ROSTER = Array.isArray(window.ASTREA_CHARACTER_ROSTER) ? window.ASTREA_CHARACTER_ROSTER.filter(Boolean) : [];
  let chosen = 0, onPlay = null, preview = null, playPending = false, backPending = false;
  function profileOf(item) {
    return item && (item.profile || (item.characterId ? item : null));
  }
  function refreshPreview() {
    const canvas = document.getElementById('character-preview-canvas');
    if (!canvas || !preview) return;
    const manifest = window.ASTREA_CHARACTER_APPEARANCE_MANIFEST;
    const profile = profileOf(ROSTER[chosen]);
    const loaded = profile && manifest && preview.setCharacter(profile, manifest);
    if (!loaded) preview.setModel('assets/models/femme_meshy.glb', 'assets/models/femme_idle.glb');
    canvas.style.display = 'block';
    const message = document.getElementById('select-msg');
    if (message) message.textContent = ROSTER.length ? '' : 'Personnage féminin · aperçu 3D';
  }

  function build() {
    const cards = document.getElementById('cards');
    cards.innerHTML = '';
    ROSTER.forEach(function (key, i) {
      const c = document.createElement('button');
      c.className = 'card' + (i === chosen ? ' selected' : '');
      c.setAttribute('data-index', String(i));
      const item = ROSTER[i];
      const name = item.name || 'Personnage';
      const level = item.level || 1;
      const cls = item.cls || item.race || 'Aventurier';
      c.setAttribute('aria-label', name + ', niveau ' + level + ', ' + cls);
      c.innerHTML = '<span class="cname"></span><span class="clevel"></span>';
      c.querySelector('.cname').textContent = name;
      c.querySelector('.clevel').textContent = 'Niv. ' + level + ' · ' + cls;
      c.addEventListener('click', function () { select(i); });
      cards.appendChild(c);
    });
    refreshPreview();
  }
  function select(i) {
    chosen = i;
    document.querySelectorAll('#cards .card').forEach(function (c, k) { c.classList.toggle('selected', k === i); });
    refreshPreview();
  }
  function init(playCallback) {
    onPlay = playCallback;
    const canvas = document.getElementById('character-preview-canvas');
    if (canvas && ASTREA.CharacterPreview) {
      try { preview = ASTREA.CharacterPreview(canvas); }
      catch (error) { console.warn('[ASTREA selection] Aperçu 3D indisponible', error); }
    }
    build();
    document.getElementById('btn-play').addEventListener('click', function () {
      if (!onPlay || playPending) return;
      // Demander le paysage dans le geste tactile initial : certains navigateurs refusent
      // orientation.lock() après l'attente de fin de transition.
      if (ASTREA.UI && ASTREA.UI.requestLandscape) ASTREA.UI.requestLandscape();
      playPending = true;
      ASTREA.Screens.whenIdle(function () {
        try { onPlay(chosen); } finally { playPending = false; }
      });
    });
    document.getElementById('btn-back').addEventListener('click', function () {
      if (backPending) return;
      backPending = true;
      ASTREA.Screens.whenIdle(function () {
        ASTREA.Screens.go(document.getElementById('screen-main'));
        backPending = false;
      });
    });
    document.getElementById('btn-create').addEventListener('click', function () { flash('select.unavailable'); });
    document.getElementById('btn-delete').addEventListener('click', function () { flash('select.unavailable'); });
  }
  function flash(key) { document.getElementById('select-msg').textContent = ASTREA.I18n.t(key); }
  return {
    init: init,
    chosenIndex: function () { return chosen; },
    roster: function () { return ROSTER.slice(); },
    previewReady: function () { return !!(preview && preview.modelReady && preview.idleReady); },
    setRoster: function (items) {
      if (!Array.isArray(items)) throw new TypeError('Character roster must be an array');
      ROSTER = items.filter(Boolean).slice(0, 5);
      chosen = 0;
      build();
    }
  };
})();
