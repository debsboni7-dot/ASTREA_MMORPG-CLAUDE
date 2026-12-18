// Lecteur du thème officiel ASTREA hébergé sur Suno.
// Le son reste servi par Suno : aucun fichier audio n'est copié dans le dépôt.
(function () {
  'use strict';

  const TRACK_ID = 'c33b8e67-364d-44e3-8de5-910fc4086939';
  const EMBED_URL = 'https://suno.com/embed/' + TRACK_ID;

  function mount() {
    if (document.getElementById('astrea-music')) return;

    const style = document.createElement('style');
    style.textContent = `
      #astrea-music { position:fixed; z-index:40; left:12px; bottom:156px; font-family:system-ui,sans-serif; color:#fff; }
      #astrea-music-toggle { min-width:42px; min-height:42px; border:1px solid rgba(235,220,255,.7); border-radius:50%; background:rgba(19,15,38,.9); color:#fff; font-size:19px; box-shadow:0 0 14px rgba(174,126,255,.35); cursor:pointer; }
      #astrea-music-panel { display:none; width:min( min(340px, calc(100vw - 24px)), 340px); margin-bottom:8px; padding:10px; border:1px solid rgba(215,190,255,.55); border-radius:12px; background:rgba(13,10,28,.96); box-shadow:0 8px 28px rgba(0,0,0,.45); }
      #astrea-music-panel.open { display:block; }
      #astrea-music-title { margin:0 0 8px; font-size:13px; letter-spacing:.08em; color:#eadcff; }
      #astrea-music-frame { display:block; width:100%; height:152px; border:0; border-radius:8px; background:#171323; }
      #astrea-music-hint { margin:7px 0 0; font-size:10px; line-height:1.4; color:#c9bfd8; }
      @media (max-width:520px) { #astrea-music { bottom:154px; left:8px; } #astrea-music-panel { width:min(300px, calc(100vw - 16px)); } }
    `;
    document.head.appendChild(style);

    const root = document.createElement('aside');
    root.id = 'astrea-music';
    root.innerHTML = `
      <div id="astrea-music-panel" aria-hidden="true">
        <p id="astrea-music-title">THÈME OFFICIEL · ASTREA</p>
        <iframe id="astrea-music-frame" title="Thème musical officiel d'ASTREA" src="${EMBED_URL}" loading="lazy" allow="autoplay; encrypted-media; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>
        <p id="astrea-music-hint">Lecture hébergée par Suno. Appuie sur Lecture dans le lecteur pour lancer la musique.</p>
      </div>
      <button id="astrea-music-toggle" type="button" aria-label="Ouvrir le lecteur musical ASTREA" aria-expanded="false" title="Musique ASTREA">♫</button>
    `;
    document.body.appendChild(root);

    const toggle = root.querySelector('#astrea-music-toggle');
    const panel = root.querySelector('#astrea-music-panel');
    toggle.addEventListener('click', function () {
      const open = panel.classList.toggle('open');
      panel.setAttribute('aria-hidden', String(!open));
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Fermer le lecteur musical ASTREA' : 'Ouvrir le lecteur musical ASTREA');
      toggle.textContent = open ? '×' : '♫';
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
