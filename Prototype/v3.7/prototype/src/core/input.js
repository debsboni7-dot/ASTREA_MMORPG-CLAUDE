// Entrées : clavier, joystick tactile, glissement d'écran (caméra) et molette (zoom).
window.ASTREA = window.ASTREA || {};

ASTREA.Input = (function () {
  const keys = {};
  const state = { moveX: 0, moveZ: 0, joyX: 0, joyY: 0, look: { dx: 0, dy: 0 }, zoom: 0, run: false, interact: false };

  window.addEventListener('keydown', function (e) { keys[e.code] = true; if (e.code === 'KeyE' && !e.repeat) state.interact = true; });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  window.addEventListener('blur', function () {
    for (const k in keys) keys[k] = false;
    state.joyX = 0; state.joyY = 0;
  });

  // Joystick
  const joy = document.getElementById('joy');
  const knob = document.getElementById('knob');
  const JOY_R = 50;
  let joyId = null, joyCx = 0, joyCy = 0;

  joy.addEventListener('pointerdown', function (e) {
    joyId = e.pointerId;
    const r = joy.getBoundingClientRect();
    joyCx = r.left + r.width / 2; joyCy = r.top + r.height / 2;
    joy.setPointerCapture(e.pointerId);
  });
  joy.addEventListener('pointermove', function (e) {
    if (e.pointerId !== joyId) return;
    let dx = e.clientX - joyCx, dy = e.clientY - joyCy;
    const d = Math.hypot(dx, dy), k = d > JOY_R ? JOY_R / d : 1;
    dx *= k; dy *= k;
    knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    state.joyX = dx / JOY_R; state.joyY = dy / JOY_R;
  });
  function joyEnd(e) {
    if (e.pointerId !== joyId) return;
    joyId = null; state.joyX = 0; state.joyY = 0;
    knob.style.transform = 'translate(0px,0px)';
  }
  joy.addEventListener('pointerup', joyEnd);
  joy.addEventListener('pointercancel', joyEnd);

  // Bouton tactile « Interagir » (affiché seulement près d'une porte ou d'un coffre)
  const btnAct = document.getElementById('btn-act');
  if (btnAct) btnAct.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); state.interact = true; });

  // Glissement sur le canevas = rotation de la caméra.
  const canvas = document.getElementById('game');
  let lookId = null, lastX = 0, lastY = 0;
  canvas.addEventListener('pointerdown', function (e) {
    if (lookId === null) {
      lookId = e.pointerId; lastX = e.clientX; lastY = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}   // le relâchement est reçu même hors du canevas
    }
  });
  canvas.addEventListener('pointermove', function (e) {
    if (e.pointerId !== lookId) return;
    state.look.dx += e.clientX - lastX; state.look.dy += e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
  });
  function lookEnd(e) { if (e.pointerId === lookId) lookId = null; }
  canvas.addEventListener('pointerup', lookEnd);
  canvas.addEventListener('pointercancel', lookEnd);
  window.addEventListener('blur', function () { lookId = null; joyId = null; knob.style.transform = 'translate(0px,0px)'; });
  canvas.addEventListener('wheel', function (e) { state.zoom += e.deltaY * 0.01; }, { passive: true });

  function update() {
    // Codes physiques : ZQSD sur AZERTY, WASD sur QWERTY.
    let x = 0, z = 0;
    if (keys.KeyW || keys.ArrowUp) z -= 1;
    if (keys.KeyS || keys.ArrowDown) z += 1;
    if (keys.KeyA || keys.ArrowLeft) x -= 1;
    if (keys.KeyD || keys.ArrowRight) x += 1;
    if (state.joyX || state.joyY) { x = state.joyX; z = state.joyY; }
    const len = Math.hypot(x, z);
    if (len > 1) { x /= len; z /= len; }
    state.moveX = x; state.moveZ = z;
    state.run = !!(keys.ShiftLeft || keys.ShiftRight);
  }

  function consumeLook() {
    const r = { dx: state.look.dx, dy: state.look.dy };
    state.look.dx = 0; state.look.dy = 0;
    return r;
  }

  function consumeZoom() { const z = state.zoom; state.zoom = 0; return z; }

  return { state: state, update: update, consumeLook: consumeLook, consumeZoom: consumeZoom };
})();
