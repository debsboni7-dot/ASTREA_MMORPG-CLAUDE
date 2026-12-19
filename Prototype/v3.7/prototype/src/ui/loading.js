// Écran de chargement : progression fondée sur des étapes réelles (décors, personnage, interface).
window.ASTREA = window.ASTREA || {};
ASTREA.Loading = (function () {
  const TIPS = [
    'Les portes et les coffres s\'ouvrent avec la touche E, ou le bouton Interagir sur mobile.',
    'Le menu principal est sur la maquette : les écrans seront remplacés étape par étape.',
    'Astrea, Van, Burg, Night et Noir : cinq continents, cinq ambiances.',
    'Appuyez sur I pour l\'inventaire et sur M pour la carte du monde.'
  ];
  const MIN_MS = 1800, MAX_MS = 60000;
  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let tipTimer = null;

  function set(pct, step) {
    document.getElementById('load-fill').style.width = Math.round(pct) + '%';
    document.getElementById('load-pct').textContent = Math.round(pct) + ' %';
    document.getElementById('load-step').textContent = step;
  }

  // Étapes réelles : décor et terrain prêts (ASTREA.debug), personnage chargé (mixer), interface prête.
  function stepsDone() {
    const d = window.ASTREA && ASTREA.debug;
    return {
      world: !!d,
      character: !!(d && d.player && d.player.modelReady),
      ui: !!(window.ASTREA && ASTREA.UI && ASTREA.UI.ready && ASTREA.UI.ready())
    };
  }

  // Lance la séquence : affiche l'écran, attend les étapes réelles, puis appelle onDone.
  // Vues de référence du jeu (assets/ref), une par tirage. Le voile garde le texte lisible.
  const SCENES = ['assets/ref/ref01.jpg', 'assets/ref/ref02.jpg', 'assets/ref/ref03.jpg', 'assets/ref/ref04.jpg', 'assets/ref/ref05.jpg', 'assets/ref/ref06.jpg', 'assets/ref/ref07.jpg'];
  function pickScene() {
    const n = SCENES[Math.floor(Math.random() * SCENES.length)];
    const img = document.querySelector('#screen-loading img.bg');   // image de fond de l'écran de chargement
    if (img) img.src = n;
  }

  function run(onDone) {
    const screens = ASTREA.Screens;
    let i = 0;
    pickScene();
    document.getElementById('load-tip').textContent = TIPS[0];
    tipTimer = setInterval(function () { i = (i + 1) % TIPS.length; document.getElementById('load-tip').textContent = TIPS[i]; }, 3200);
    const minMs = reduceMotion ? 0 : MIN_MS;
    const t0 = Date.now();
    screens.go(document.getElementById('screen-loading')).then(function () {
      set(5, 'Préparation du monde…');
      const tick = function () {
        const s = stepsDone();
        const n = (s.world ? 1 : 0) + (s.character ? 1 : 0) + (s.ui ? 1 : 0);
        const elapsed = Date.now() - t0;
        const timeFloor = Math.min(95, 100 * elapsed / Math.max(1, minMs));
        const realPct = 5 + 90 * n / 3;
        const pct = Math.max(Math.min(realPct, 95), Math.min(timeFloor, 40));
        const label = !s.world ? 'Chargement du monde…' : !s.character ? 'Chargement du personnage…' : !s.ui ? 'Préparation de l\'interface…' : 'Entrée dans le monde…';
        set(pct, label);
        const ready = s.world && s.character && s.ui;
        if ((ready && elapsed >= minMs) || elapsed >= MAX_MS) {
          set(100, 'Prêt');
          clearInterval(tipTimer);
          setTimeout(function () { onDone(); }, reduceMotion ? 0 : 350);
        } else setTimeout(tick, 120);
      };
      tick();
    });
  }
  return { run: run, stepsDone: stepsDone };
})();
