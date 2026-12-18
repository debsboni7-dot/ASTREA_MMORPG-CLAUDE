// HUD de jeu : barres, minicarte, suivi de quête, barre de techniques.
// Les valeurs proviennent de ASTREA.Stats ; sans système de combat, elles restent à leur valeur de départ.
window.ASTREA = window.ASTREA || {};
ASTREA.Stats = { hp: 100, hpMax: 100, mana: 100, manaMax: 100, end: 100, endMax: 100 };
ASTREA.Quests = { active: null };   // aucun système de quête encore : null = « Aucune quête active »

ASTREA.Hud = (function () {
  const minimap = document.getElementById('minimap');
  const mctx = minimap.getContext('2d');
  let mapT = 0;

  // N'écrit dans le DOM que si la valeur a changé : évite un recalcul de mise en page à chaque image.
  const cache = {};
  function bar(id, value, max) {
    const key = Math.round(value) + '/' + Math.round(max);
    if (cache[id] === key) return;
    cache[id] = key;
    const el = document.getElementById(id);
    el.style.width = Math.max(0, Math.min(100, value / max * 100)) + '%';
    el.parentElement.querySelector('.val').textContent = key.replace('/', ' / ');
  }
  function buildHotbar() {
    const hb = document.getElementById('hotbar');
    hb.innerHTML = '';
    for (let i = 1; i <= 10; i++) {
      const s = document.createElement('button');
      s.className = 'slot'; s.setAttribute('data-key', String(i % 10));
      s.innerHTML = '<span class="k"></span>';
      s.querySelector('.k').textContent = String(i % 10);
      s.addEventListener('click', function () { flash('hud.noskill'); });
      hb.appendChild(s);
    }
  }
  function flash(key) {
    const m = document.getElementById('hud-msg');
    m.textContent = ASTREA.I18n.t(key); m.classList.add('show');
    clearTimeout(flash._t); flash._t = setTimeout(function () { m.classList.remove('show'); }, 1800);
  }
  function updateQuest() {
    const q = document.getElementById('quest');
    q.textContent = ASTREA.Quests.active ? ASTREA.Quests.active.title : ASTREA.I18n.t('hud.noquest');
  }
  // Dessin de la carte : monde, bâtiments, pont, roches, joueur. Les coordonnées viennent de ASTREA.Layout.
  function drawMap(ctx, w, h, playerX, playerZ, range, selected) {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#3f6b35'; ctx.fillRect(0, 0, w, h);
    const sx = function (x) { return (x + range) / (2 * range) * w; };
    const sz = function (z) { return (z + range) / (2 * range) * h; };
    const L = ASTREA.Layout;
    ctx.fillStyle = '#d9c9a0';
    L.houses.forEach(function (b) { ctx.fillRect(sx(b.x) - 4, sz(b.z) - 4, 8, 8); });
    ctx.fillStyle = '#c0c4cc';
    ctx.fillRect(sx(L.bridges[0].x) - 6, sz(L.bridges[0].z) - 2, 12, 4);
    ctx.fillStyle = '#5c5f66';
    L.rocks.forEach(function (r) { ctx.beginPath(); ctx.arc(sx(r.x), sz(r.z), 2, 0, Math.PI * 2); ctx.fill(); });
    if (selected) { ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx(selected.x), sz(selected.z), 9, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#2b2236'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx(playerX), sz(playerZ), 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  // Mise à jour à 10 Hz : suffisant pour une minicarte et des barres, et moins coûteux qu'à chaque image.
  function update(dt, player) {
    mapT -= dt;
    if (mapT > 0) return;
    mapT = 0.1;
    bar('bar-hp', ASTREA.Stats.hp, ASTREA.Stats.hpMax);
    bar('bar-mana', ASTREA.Stats.mana, ASTREA.Stats.manaMax);
    bar('bar-end', ASTREA.Stats.end, ASTREA.Stats.endMax);
    drawMap(mctx, minimap.width, minimap.height, player.position.x, player.position.z, 60, null);
  }
  function init() { buildHotbar(); updateQuest(); }
  return { init: init, update: update, flash: flash, updateQuest: updateQuest, drawMap: drawMap };
})();
