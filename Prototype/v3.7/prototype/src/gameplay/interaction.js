// Interactions : portes et coffres (ouverture et fermeture avec les animations Open / Close des modèles).
window.ASTREA = window.ASTREA || {};

ASTREA.Interaction = (function () {
  const items = [];
  let promptEl = null, btnEl = null, near = null, msg = '', msgT = 0;

  function init() {
    promptEl = document.getElementById('prompt'); btnEl = document.getElementById('btn-act');
  }
  function register(it) { items.push(it); }

  function play(it, open) {
    const clip = THREE.AnimationClip.findByName(it.clips, open ? it.openClip : it.closeClip);
    if (!clip) return;
    it.mixer.stopAllAction();
    const a = it.mixer.clipAction(clip);
    a.reset(); a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; a.play();
  }

  function inside(z, p) { return z && p.x >= z[0] && p.x <= z[2] && p.z >= z[1] && p.z <= z[3]; }

  function toggle(it, player) {
    const p = player.position;
    if (it.open && it.zone && inside(it.zone, p)) { msg = 'Impossible de fermer : quelqu\'un se tient dans l\'ouverture.'; msgT = 1.8; return; }
    it.open = !it.open;
    play(it, it.open);
    if (it.collider) it.collider.enabled = !it.open;
  }

  function label(it) {
    const verb = it.open ? 'Fermer' : 'Ouvrir';
    return '[E] ' + verb + ' ' + it.label;
  }

  function update(dt, player, input) {
    for (let i = 0; i < items.length; i++) items[i].mixer.update(dt);
    const p = player.position;
    let best = null, bd = Infinity;
    for (let i = 0; i < items.length; i++) {
      const it = items[i], d = Math.hypot(p.x - it.x, p.z - it.z);
      if (d <= it.radius && Math.abs(p.y - it.y) < 1.6 && d < bd) { best = it; bd = d; }
    }
    near = best;
    if (msgT > 0) msgT -= dt;
    if (input.interact) { input.interact = false; if (near) toggle(near, player); }
    if (promptEl) {
      const text = msgT > 0 ? msg : (near ? label(near) : '');
      promptEl.textContent = text; promptEl.style.display = text ? 'block' : 'none';
    }
    if (btnEl) btnEl.style.display = near ? 'flex' : 'none';
  }

  return { init: init, register: register, update: update, items: items, nearest: function () { return near; } };
})();
