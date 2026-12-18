// Génère UN SEUL fichier HTML autonome (CSS, JS, three.js, images et modèles GLB intégrés).
// Il s'ouvre depuis le stockage d'un téléphone (adresse content:// ou file://), sans serveur ni réseau.
// Usage : node Tools/build-standalone.mjs [dossier_three] [fichier_sortie]
//   dossier_three : dossier du paquet npm « three » en version 0.128.0 (défaut : ./node_modules/three)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const proto = path.resolve(here, '../prototype');
const threeDir = path.resolve(process.argv[2] || 'node_modules/three');
const out = path.resolve(process.argv[3] || path.join(here, '../ASTREA_standalone.html'));
const read = (p) => fs.readFileSync(p, 'utf8');
const safe = (js) => js.replace(/<\/script/gi, '<\\/script');
const b64 = (p) => fs.readFileSync(p).toString('base64');

let html = read(path.join(proto, 'index.html'));

// 1. CSS
html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, h) => '<style>\n' + read(path.join(proto, h)) + '\n</style>');

// 2. Images de l'interface -> data URI
html = html.replace(/src="(assets\/ui\/[^"]+\.jpg)"/g, (_, p) => 'src="data:image/jpeg;base64,' + b64(path.join(proto, p)) + '"');

// 3. Modèles GLB réellement utilisés (table lue par le correctif FileLoader ci-dessous)
const used = new Set();
for (const f of ['src/gameplay/props.js', 'src/main.js']) {
  const src = read(path.join(proto, f));
  for (const m of src.matchAll(/assets\/models\/([a-z0-9_]+)\.glb/g)) used.add(m[1]);
}
const names = [...read(path.join(proto, 'src/gameplay/props.js')).matchAll(/'([a-z]+_[a-z]+_\d\d)'/g)].map((m) => m[1]);
names.forEach((n) => fs.existsSync(path.join(proto, 'assets/models', n + '.glb')) && used.add(n));
const table = {};
for (const n of used) table['assets/models/' + n + '.glb'] = b64(path.join(proto, 'assets/models', n + '.glb'));

const patch = `<script>
/* Fichier autonome : les URL assets/models/*.glb sont servies depuis la table intégrée (Blob), sans accès disque ni réseau. */
window.__ASSETS = ${JSON.stringify(table)};
(function () {
  var cache = {}, orig = THREE.FileLoader.prototype.load;
  THREE.FileLoader.prototype.load = function (url, onLoad, onProgress, onError) {
    var b = window.__ASSETS[url];
    if (b) {
      if (!cache[url]) {
        var bin = atob(b), a = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
        cache[url] = URL.createObjectURL(new Blob([a], { type: 'model/gltf-binary' }));
      }
      url = cache[url];
    }
    return orig.call(this, url, onLoad, onProgress, onError);
  };
})();
</script>`;

// 4. Scripts : three.js + GLTFLoader (versions locales), puis les fichiers du jeu, dans l'ordre de index.html
let patched = false;
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, s) => {
  let code;
  if (/three\.min\.js/.test(s)) code = read(path.join(threeDir, 'build/three.min.js'));
  else if (/GLTFLoader\.js/.test(s)) code = read(path.join(threeDir, 'examples/js/loaders/GLTFLoader.js'));
  else code = read(path.join(proto, s));
  let r = '<script>\n' + safe(code) + '\n</script>';
  if (/GLTFLoader\.js/.test(s)) { r += '\n' + patch; patched = true; }
  return r;
});
if (!patched) throw new Error('GLTFLoader introuvable dans index.html');
if (/src="(?!data:)[^"]*"|href="(?!#)[^"]*"/.test(html.replace(/<script>[\s\S]*?<\/script>/g, ''))) console.warn('Attention : une référence externe subsiste.');

// 5. Vues de référence : après l'insertion des scripts, pour atteindre les chemins cités dans le JS
html = html.replace(/assets\/ref\/(ref\d\d\.jpg)/g, (_, f) => 'data:image/jpeg;base64,' + b64(path.join(proto, 'assets/ref', f)));

fs.writeFileSync(out, html);
console.log('OK', out, (fs.statSync(out).size / 1e6).toFixed(1) + ' Mo,', Object.keys(table).length, 'modèles');
