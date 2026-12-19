// Gestionnaire d'écrans : transitions stylées (balayage lumineux, fondu, zoom, flou).
// Les durées et la réduction de mouvement (prefers-reduced-motion) sont gérées ici.
window.ASTREA = window.ASTREA || {};
ASTREA.Screens = (function () {
  const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const fx = document.getElementById('fx');
  const T = { swap: 320, total: 640, modalIn: 340, modalOut: 300 };
  let busy = false, activeFull = null, openModal = null;
  const wait = function (ms) { return new Promise(function (r) { setTimeout(r, reduce ? 0 : ms); }); };
  const frame = function () { return new Promise(function (r) { requestAnimationFrame(function () { r(); }); }); };

  // Passage d'un écran plein à un autre : balayage doré, l'ancien s'efface, le nouveau surgit.
  async function go(to) {
    if (busy || to === activeFull) return false;
    busy = true;
    const from = activeFull;
    fx.classList.add('on');
    if (from) from.classList.add('leaving');
    await wait(T.swap);
    if (from) from.classList.remove('active', 'leaving');
    to.classList.add('active', 'entering');
    if (!reduce) { await frame(); await frame(); }
    to.classList.remove('entering');
    activeFull = to;
    await wait(T.total - T.swap);
    fx.classList.remove('on');
    busy = false;
    return true;
  }

  // Panneau modal : apparaît par zoom et flou, se referme dans le sens inverse.
  async function showModal(el) {
    if (busy || openModal) return false;
    busy = true; openModal = el;
    el.classList.add('active', 'entering');
    if (!reduce) { await frame(); await frame(); }
    el.classList.remove('entering');
    await wait(T.modalIn);
    busy = false;
    return true;
  }
  async function hideModal() {
    if (busy || !openModal) return false;
    busy = true;
    const el = openModal;
    el.classList.add('leaving');
    await wait(T.modalOut);
    el.classList.remove('active', 'leaving');
    openModal = null; busy = false;
    return true;
  }

  function whenIdle(callback) {
    if (typeof callback !== 'function') throw new TypeError('whenIdle requires a callback');
    if (busy) { requestAnimationFrame(function () { whenIdle(callback); }); return; }
    callback();
  }

  return {
    go: go, showModal: showModal, hideModal: hideModal, whenIdle: whenIdle,
    isBusy: function () { return busy; },
    modalOpen: function () { return openModal; },
    current: function () { return activeFull; },
    setInitial: function (el) { activeFull = el; el.classList.add('active'); }
  };
})();
