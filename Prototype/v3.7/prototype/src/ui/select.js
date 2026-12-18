// Écran de sélection des personnages. Sélection et « Jouer » sont fonctionnels ; la création et la suppression
// ne sont pas implémentées et restent désactivées avec une explication.
window.ASTREA = window.ASTREA || {};
ASTREA.Select = (function () {
  // Personnages de la maquette : noms et classes PROVISOIRES, à confirmer.
  const ROSTER = [
    { name: 'Kael', level: 85, cls: 'Guerrier' }, { name: 'Lyssia', level: 92, cls: 'Mage' },
    { name: 'Zéphyr', level: 88, cls: 'Rôdeuse' }, { name: 'Darian', level: 90, cls: 'Paladin' },
    { name: 'Selya', level: 87, cls: 'Assassin' }
  ];
  let chosen = 0, onPlay = null;

  function build() {
    const cards = document.getElementById('cards');
    cards.innerHTML = '';
    ROSTER.forEach(function (key, i) {
      const c = document.createElement('button');
      c.className = 'card' + (i === chosen ? ' selected' : '');
      c.setAttribute('data-index', String(i));
      c.setAttribute('aria-label', ROSTER[i].name + ', niveau ' + ROSTER[i].level + ', ' + ROSTER[i].cls);
      c.innerHTML = '<span class="cname"></span><span class="clevel"></span>';
      c.querySelector('.cname').textContent = ROSTER[i].name;
      c.querySelector('.clevel').textContent = 'Niv. ' + ROSTER[i].level + ' · ' + ROSTER[i].cls;
      c.addEventListener('click', function () { select(i); });
      cards.appendChild(c);
    });
    document.getElementById('select-msg').textContent = '';
  }
  function select(i) {
    chosen = i;
    document.querySelectorAll('#cards .card').forEach(function (c, k) { c.classList.toggle('selected', k === i); });
  }
  function init(playCallback) {
    onPlay = playCallback;
    build();
    document.getElementById('btn-play').addEventListener('click', function () { if (onPlay) onPlay(chosen); });
    document.getElementById('btn-back').addEventListener('click', function () { if (ASTREA.Screens.isBusy()) return; ASTREA.Screens.go(document.getElementById('screen-main')); });
    document.getElementById('btn-create').addEventListener('click', function () { flash('select.unavailable'); });
    document.getElementById('btn-delete').addEventListener('click', function () { flash('select.unavailable'); });
  }
  function flash(key) { document.getElementById('select-msg').textContent = ASTREA.I18n.t(key); }
  return { init: init, chosenIndex: function () { return chosen; }, roster: ROSTER };
})();
