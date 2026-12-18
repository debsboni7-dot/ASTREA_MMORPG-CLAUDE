// Carte du monde : dessine les emplacements réels (ASTREA.Layout) et la position du joueur.
// Les noms de zones sont des libellés neutres (pas de noms de lieux définitifs).
window.ASTREA = window.ASTREA || {};
ASTREA.WorldMap = (function () {
  const canvas = document.getElementById('worldmap');
  const ctx = canvas.getContext('2d');
  let selected = null, player = null;
  function zones() {
    const L = ASTREA.Layout, list = [];
    L.houses.forEach(function (h, i) { list.push({ label: ASTREA.I18n.t('zone.house' + (i + 1)), x: h.x, z: h.z }); });
    list.push({ label: ASTREA.I18n.t('zone.bridge'), x: L.bridges[0].x, z: L.bridges[0].z });
    list.push({ label: ASTREA.I18n.t('zone.rocks'), x: L.rocks[0].x, z: L.rocks[0].z });
    return list;
  }
  function render() {
    ASTREA.Hud.drawMap(ctx, canvas.width, canvas.height, player ? player.position.x : 0, player ? player.position.z : 0, 60, selected);
  }
  function init() {
    const list = document.getElementById('zone-list');
    list.innerHTML = '';
    zones().forEach(function (z) {
      const b = document.createElement('button');
      b.className = 'zone'; b.textContent = z.label;
      b.addEventListener('click', function () {
        selected = z;
        document.getElementById('zone-info').textContent = z.label;
        list.querySelectorAll('.zone').forEach(function (x) { x.classList.toggle('sel', x === b); });
        render();
      });
      list.appendChild(b);
    });
    document.getElementById('zone-info').textContent = ASTREA.I18n.t('map.none');
  }
  function setPlayer(p) { player = p; }
  function refresh() { render(); }
  return { init: init, setPlayer: setPlayer, refresh: refresh };
})();
