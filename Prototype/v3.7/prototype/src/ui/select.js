// Écran de sélection : seuls les profils réellement enregistrés sont affichés.
window.ASTREA = window.ASTREA || {};
ASTREA.Select = (function () {
  function profileOf(item) {
    const profile = item && (item.profile || (item.characterId ? item : null));
    return profile && profile.characterId && profile.appearanceKey ? profile : null;
  }
  function validRoster(items) {
    return items.filter(function (item) { return !!profileOf(item); }).slice(0, 5);
  }

  let ROSTER = validRoster(Array.isArray(window.ASTREA_CHARACTER_ROSTER) ? window.ASTREA_CHARACTER_ROSTER : []);
  let chosen = ROSTER.length ? 0 : -1, onPlay = null, preview = null;
  const PREVIEW_LEFT = [3.9, 22.9, 42.9, 61.3, 80];

  function message(text) {
    const el = document.getElementById('select-msg');
    if (el) el.textContent = text || '';
  }

  function refreshPreview() {
    const canvas = document.getElementById('character-preview-canvas');
    const item = chosen >= 0 ? ROSTER[chosen] : null;
    const profile = profileOf(item);
    if (!canvas) return;
    if (!profile) {
      canvas.style.display = 'none';
      message('Aucun personnage enregistré. Le modèle 3D du prototype sera utilisé.');
      return;
    }
    canvas.style.left = (PREVIEW_LEFT[chosen] || 3.9) + '%';
    const manifest = window.ASTREA_CHARACTER_APPEARANCE_MANIFEST;
    const loaded = preview && manifest && preview.setCharacter(profile, manifest);
    canvas.style.display = loaded ? 'block' : 'none';
    message(loaded ? '' : 'Aperçu 3D indisponible pour ce personnage.');
  }

  function build() {
    const cards = document.getElementById('cards');
    cards.innerHTML = '';
    if (!ROSTER.length) {
      const empty = document.createElement('div');
      empty.className = 'select-empty';
      empty.textContent = 'Aucun personnage enregistré';
      cards.appendChild(empty);
    }
    ROSTER.forEach(function (item, i) {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'card' + (i === chosen ? ' selected' : '');
      c.setAttribute('data-index', String(i));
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
    if (i < 0 || i >= ROSTER.length) return;
    chosen = i;
    document.querySelectorAll('#cards .card').forEach(function (c, k) {
      c.classList.toggle('selected', k === i);
    });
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
      if (onPlay) onPlay(chosen);
    });
    document.getElementById('btn-back').addEventListener('click', function () {
      if (ASTREA.Screens.isBusy()) return;
      ASTREA.Screens.go(document.getElementById('screen-main'));
    });
    document.getElementById('btn-create').addEventListener('click', function () { message('Création de personnage non disponible dans ce prototype.'); });
    document.getElementById('btn-delete').addEventListener('click', function () { message('Aucun personnage sélectionné.'); });
  }

  return {
    init: init,
    chosenIndex: function () { return chosen; },
    roster: function () { return ROSTER.slice(); },
    setRoster: function (items) {
      if (!Array.isArray(items)) throw new TypeError('Character roster must be an array');
      ROSTER = validRoster(items);
      chosen = ROSTER.length ? 0 : -1;
      build();
    }
  };
})();
