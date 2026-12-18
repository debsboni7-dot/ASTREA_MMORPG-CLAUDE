// Écran de sélection des personnages. Sélection et « Jouer » sont fonctionnels ; la création et la suppression
// ne sont pas implémentées et restent désactivées avec une explication.
window.ASTREA = window.ASTREA || {};
ASTREA.Select = (function () {
  // Personnages de la maquette : noms et classes PROVISOIRES, à confirmer.
  const DEMO_ROSTER = [
    { name: 'Kael', level: 85, cls: 'Guerrier' }, { name: 'Lyssia', level: 92, cls: 'Mage' },
    { name: 'Zéphyr', level: 88, cls: 'Rôdeuse' }, { name: 'Darian', level: 90, cls: 'Paladin' },
    { name: 'Selya', level: 87, cls: 'Assassin' }
  ];
  let ROSTER = Array.isArray(window.ASTREA_CHARACTER_ROSTER) ? window.ASTREA_CHARACTER_ROSTER : DEMO_ROSTER;
  let chosen = 0, onPlay = null, preview = null;
  const PREVIEW_LEFT = [3.9, 22.9, 42.9, 61.3, 80];
  function profileOf(item) {
    return item && (item.profile || (item.characterId ? item : null));
  }
  function refreshPreview() {
    const canvas = document.getElementById('character-preview-canvas');
    if (!canvas || !ROSTER[chosen]) return;
    canvas.style.left = (PREVIEW_LEFT[chosen] || 3.9) + '%';
    const manifest = window.ASTREA_CHARACTER_APPEARANCE_MANIFEST;
    const profile = profileOf(ROSTER[chosen]);
    const loaded = preview && profile && manifest && preview.setCharacter(profile, manifest);
    canvas.style.display = loaded ? 'block' : 'none';
    const message = document.getElementById('select-msg');
    if (!loaded && message) {
      message.textContent = profile
        ? 'Aperçu 3D indisponible : modèle ou catalogue d’assets manquant.'
        : 'Personnages de démonstration : aucun profil 3D réel n’est encore connecté.';
    }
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
    document.getElementById('btn-play').addEventListener('click', function () { if (onPlay) onPlay(chosen); });
    document.getElementById('btn-back').addEventListener('click', function () { if (ASTREA.Screens.isBusy()) return; ASTREA.Screens.go(document.getElementById('screen-main')); });
    document.getElementById('btn-create').addEventListener('click', function () { flash('select.unavailable'); });
    document.getElementById('btn-delete').addEventListener('click', function () { flash('select.unavailable'); });
  }
  function flash(key) { document.getElementById('select-msg').textContent = ASTREA.I18n.t(key); }
  return {
    init: init,
    chosenIndex: function () { return chosen; },
    roster: function () { return ROSTER.slice(); },
    setRoster: function (items) {
      if (!Array.isArray(items)) throw new TypeError('Character roster must be an array');
      ROSTER = items.slice(0, 5);
      chosen = 0;
      build();
    }
  };
})();
