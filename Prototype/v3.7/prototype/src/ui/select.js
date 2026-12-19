// Sélection des personnages : profils locaux persistants, création, suppression et démarrage.
window.ASTREA = window.ASTREA || {};
ASTREA.Select = (function () {
  const STORAGE_KEY = 'astrea.character-roster.v1';

  function profileOf(item) {
    const profile = item && (item.profile || (item.characterId ? item : null));
    return profile && profile.characterId && profile.appearanceKey ? profile : null;
  }

  function validRoster(items) {
    return items.filter(function (item) { return !!profileOf(item); });
  }

  function readRoster() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (Array.isArray(saved)) return validRoster(saved);
    } catch (error) {
      console.warn('[ASTREA select] Sauvegarde locale illisible', error);
    }
    return validRoster(Array.isArray(window.ASTREA_CHARACTER_ROSTER) ? window.ASTREA_CHARACTER_ROSTER : []);
  }

  let ROSTER = readRoster();
  let chosen = ROSTER.length ? 0 : -1, onPlay = null, preview = null, deletePending = false;

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ROSTER));
      window.ASTREA_CHARACTER_ROSTER = ROSTER.slice();
      return true;
    } catch (error) {
      console.error('[ASTREA select] Sauvegarde impossible', error);
      message('Impossible de sauvegarder sur cet appareil.');
      return false;
    }
  }

  function message(text) {
    const el = document.getElementById('select-msg');
    if (el) el.textContent = text || '';
  }

  function resetDeleteButton() {
    deletePending = false;
    const button = document.getElementById('btn-delete');
    if (button) {
      button.textContent = 'Supprimer';
      button.setAttribute('aria-label', 'Supprimer le personnage sélectionné');
      button.disabled = chosen < 0;
    }
  }

  function refreshPreview() {
    const canvas = document.getElementById('character-preview-canvas');
    const profile = chosen >= 0 ? profileOf(ROSTER[chosen]) : null;
    if (!canvas) return;
    if (!profile) {
      canvas.style.display = 'none';
      return;
    }
    canvas.style.left = '47%';
    const manifest = window.ASTREA_CHARACTER_APPEARANCE_MANIFEST;
    const loaded = preview && manifest && preview.setCharacter(profile, manifest);
    canvas.style.display = loaded ? 'block' : 'none';
    if (profile.race && profile.race !== 'human') {
      message('Modèle humanoïde provisoire pour cette race : son modèle racial dédié sera ajouté ensuite.');
    } else if (!loaded) {
      message('Aperçu 3D indisponible. Le personnage reste sauvegardé.');
    } else {
      message('');
    }
  }

  function build() {
    const cards = document.getElementById('cards');
    cards.innerHTML = '';
    if (!ROSTER.length) {
      const empty = document.createElement('div');
      empty.className = 'select-empty';
      empty.textContent = 'Aucun personnage enregistré. Appuie sur Créer pour commencer.';
      cards.appendChild(empty);
    }
    ROSTER.forEach(function (item, i) {
      const profile = profileOf(item);
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'card' + (i === chosen ? ' selected' : '');
      c.setAttribute('data-index', String(i));
      const name = profile.name || item.name || 'Personnage';
      const level = profile.level || 1;
      const race = profile.race || 'human';
      c.setAttribute('aria-label', name + ', niveau ' + level + ', ' + race);
      c.innerHTML = '<span class="cname"></span><span class="clevel"></span>';
      c.querySelector('.cname').textContent = name;
      c.querySelector('.clevel').textContent = 'Niv. ' + level + ' · ' + race;
      c.addEventListener('click', function () { select(i); });
      cards.appendChild(c);
    });
    const play = document.getElementById('btn-play');
    if (play) play.disabled = false;
    resetDeleteButton();
    refreshPreview();
  }

  function select(i) {
    if (i < 0 || i >= ROSTER.length) return;
    chosen = i;
    resetDeleteButton();
    document.querySelectorAll('#cards .card').forEach(function (c, k) {
      c.classList.toggle('selected', k === i);
    });
    refreshPreview();
  }

  function addCharacter(profile) {
    if (!profileOf(profile)) return false;
    ROSTER.push(profile);
    if (!persist()) {
      ROSTER.pop();
      return false;
    }
    chosen = ROSTER.length - 1;
    build();
    message('Personnage créé et sauvegardé sur cet appareil.');
    return true;
  }

  function deleteSelected() {
    if (chosen < 0 || chosen >= ROSTER.length) {
      message('Sélectionne un personnage à supprimer.');
      return;
    }
    const selected = profileOf(ROSTER[chosen]);
    if (!deletePending) {
      deletePending = true;
      const button = document.getElementById('btn-delete');
      button.textContent = 'Confirmer ?';
      button.setAttribute('aria-label', 'Confirmer la suppression du personnage');
      message('Appuie une seconde fois sur Supprimer pour effacer « ' + (selected.name || 'Personnage') + '».');
      return;
    }
    ROSTER.splice(chosen, 1);
    chosen = ROSTER.length ? Math.min(chosen, ROSTER.length - 1) : -1;
    if (!persist()) return;
    build();
    message('Personnage supprimé.');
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
      if (onPlay && !ASTREA.Screens.isBusy()) onPlay(chosen);
    });
    document.getElementById('btn-back').addEventListener('click', function () {
      if (ASTREA.Screens.isBusy()) return;
      ASTREA.Screens.go(document.getElementById('screen-main'));
    });
    document.getElementById('btn-create').addEventListener('click', function () {
      if (ASTREA.Screens.isBusy()) return;
      message('');
      ASTREA.CharacterEditor.open({ onSave: addCharacter });
    });
    document.getElementById('btn-delete').addEventListener('click', deleteSelected);
  }

  return Object.freeze({
    init: init,
    chosenIndex: function () { return chosen; },
    roster: function () { return ROSTER.slice(); },
    selectedProfile: function () { return chosen >= 0 ? profileOf(ROSTER[chosen]) : null; },
    addCharacter: addCharacter,
    setRoster: function (items) {
      if (!Array.isArray(items)) throw new TypeError('Character roster must be an array');
      ROSTER = validRoster(items);
      chosen = ROSTER.length ? 0 : -1;
      persist();
      build();
    }
  });
})();