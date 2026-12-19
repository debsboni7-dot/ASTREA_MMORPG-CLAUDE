// Éditeur local de personnages : création et sauvegarde d'un profil masculin ou féminin.
window.ASTREA = window.ASTREA || {};
ASTREA.CharacterEditor = (function () {
  let preview = null, onSave = null, gender = 'male', opened = false;
  const races = [
    ['human', 'Humain'], ['elf', 'Elfe'], ['dwarf', 'Nain'],
    ['demon', 'Démon'], ['angel', 'Ange'], ['orc', 'Orc'], ['dragonoid', 'Dragonoïde']
  ];

  function byId(id) { return document.getElementById(id); }
  function selectedAppearance() { return gender === 'female' ? 'human_female' : 'human_male'; }

  function makePreview() {
    const canvas = byId('editor-preview-canvas');
    if (!canvas || !ASTREA.CharacterPreview) return;
    if (!preview) {
      try { preview = ASTREA.CharacterPreview(canvas); }
      catch (error) { console.warn('[ASTREA editor] Aperçu 3D indisponible', error); return; }
    }
    const race = byId('editor-race').value;
    preview.setCharacter({
      characterId: 'editor-preview',
      appearanceKey: selectedAppearance(),
      gender: gender,
      race: race,
      equipment: {}
    }, window.ASTREA_CHARACTER_APPEARANCE_MANIFEST);
    byId('editor-model-note').textContent = race === 'human'
      ? 'Aperçu du modèle de base.'
      : 'Aperçu humanoïde provisoire : le modèle racial dédié sera ajouté ensuite.';
  }

  function setGender(value) {
    gender = value === 'female' ? 'female' : 'male';
    document.querySelectorAll('[data-editor-gender]').forEach(function (button) {
      const active = button.getAttribute('data-editor-gender') === gender;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    makePreview();
  }

  function close() {
    if (!opened) return;
    opened = false;
    ASTREA.Screens.hideModal();
  }

  function save() {
    const name = byId('editor-name').value.trim().replace(/\s+/g, ' ').slice(0, 20);
    if (!name) {
      byId('editor-message').textContent = 'Entre un nom pour ton personnage.';
      byId('editor-name').focus();
      return;
    }
    const race = byId('editor-race').value;
    const profile = {
      characterId: 'local-' + (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 9)),
      name: name,
      level: 1,
      appearanceKey: selectedAppearance(),
      gender: gender,
      race: race,
      equipment: {},
      createdAt: new Date().toISOString(),
      localOnly: true
    };
    if (typeof onSave === 'function' && onSave(profile)) {
      byId('editor-name').value = '';
      byId('editor-message').textContent = '';
      close();
    } else {
      byId('editor-message').textContent = 'La sauvegarde a échoué. Réessaie.';
    }
  }

  function init() {
    document.querySelectorAll('[data-editor-gender]').forEach(function (button) {
      button.addEventListener('click', function () { setGender(button.getAttribute('data-editor-gender')); });
    });
    byId('editor-race').addEventListener('change', makePreview);
    byId('editor-save').addEventListener('click', save);
    byId('editor-cancel').addEventListener('click', close);
    byId('modal-character-editor').querySelector('[data-close-editor]').addEventListener('click', close);
    byId('editor-name').addEventListener('keydown', function (event) {
      if (event.key === 'Enter') { event.preventDefault(); save(); }
    });
  }

  function open(options) {
    options = options || {};
    if (opened || ASTREA.Screens.isBusy() || ASTREA.Screens.modalOpen()) return false;
    onSave = options.onSave || null;
    gender = 'male';
    byId('editor-name').value = '';
    byId('editor-race').value = 'human';
    byId('editor-message').textContent = '';
    setGender('male');
    opened = true;
    ASTREA.Screens.showModal(byId('modal-character-editor')).then(function () {
      makePreview();
      byId('editor-name').focus();
    }).catch(function (error) {
      opened = false;
      console.error('[ASTREA editor] Ouverture impossible', error);
    });
    return true;
  }

  init();
  return Object.freeze({ open: open, close: close });
})();