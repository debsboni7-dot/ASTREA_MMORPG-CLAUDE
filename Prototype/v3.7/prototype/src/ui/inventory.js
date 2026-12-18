// Inventaire : onglets et grille fonctionnels. Le système d'objets n'existe pas encore : les cases sont vides,
// l'or et la capacité affichent leur valeur réelle (0), et les actions sont désactivées.
window.ASTREA = window.ASTREA || {};
ASTREA.Inventory = (function () {
  const TABS = ['inv.equip', 'inv.consum', 'inv.res', 'inv.misc'];
  function init() {
    const tabs = document.getElementById('inv-tabs');
    tabs.innerHTML = '';
    TABS.forEach(function (key, i) {
      const b = document.createElement('button');
      b.className = 'tab' + (i === 0 ? ' active' : '');
      b.setAttribute('data-i18n', key);
      b.addEventListener('click', function () {
        tabs.querySelectorAll('.tab').forEach(function (t, k) { t.classList.toggle('active', k === i); });
      });
      tabs.appendChild(b);
    });
    const grid = document.getElementById('inv-grid'), eq = document.getElementById('inv-equip');
    grid.innerHTML = ''; eq.innerHTML = '';
    for (let i = 0; i < 40; i++) { const s = document.createElement('div'); s.className = 'cell'; grid.appendChild(s); }
    for (let i = 0; i < 8; i++) { const s = document.createElement('div'); s.className = 'cell eqcell'; eq.appendChild(s); }
    document.getElementById('inv-gold').textContent = '0';
    document.getElementById('inv-cap').textContent = '0 / 200';
    ['inv-sort', 'inv-equipbtn'].forEach(function (id) {
      const b = document.getElementById(id);
      b.disabled = true;
      b.addEventListener('click', function () { ASTREA.Hud.flash('inv.unavail'); });
    });
    ASTREA.I18n.apply(document.getElementById('modal-inventory'));
  }
  return { init: init };
})();
