// Vérifications statiques : syntaxe, chemins, versions, usages interdits. Écrit reports/static-check.json.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const proto = path.resolve(here, '../../prototype');
const results = [];
const add = (name, ok, detail) => results.push({ name, ok, detail });

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}

const jsFiles = walk(proto).filter(f => f.endsWith('.js'));
for (const f of jsFiles) {
  try { execFileSync('node', ['--check', f], { stdio: 'pipe' }); add('syntaxe ' + path.relative(proto, f), true); }
  catch (e) { add('syntaxe ' + path.relative(proto, f), false, String(e.stderr || e.message)); }
}

const html = fs.readFileSync(path.join(proto, 'index.html'), 'utf8');
const srcs = [...html.matchAll(/src="([^"]+)"/g)].map(m => m[1]);
for (const s of srcs) {
  if (/^https?:/.test(s)) { add('CDN épinglé ' + s, /r128|three@0\.128\.0/.test(s), 'version Three.js attendue : r128'); }
  else add('chemin ' + s, fs.existsSync(path.join(proto, s)));
}


const repositoryRoot = path.resolve(here, '../../../..');
const pagesWorkflowPath = path.join(repositoryRoot, '.github/workflows/astrea-pages-preview.yml');
const pagesWorkflow = fs.readFileSync(pagesWorkflowPath, 'utf8');
const multiplayerSession = fs.readFileSync(path.join(proto, 'src/gameplay/multiplayer-session.js'), 'utf8');
for (const clientFile of ['http-world-client.js', 'websocket-world-client.js']) {
  const sourceImport = '../../../../../Runtime/src/multiplayer/' + clientFile;
  const artifactImport = '../../Runtime/src/multiplayer/' + clientFile;
  add('GitHub Pages embarque ' + clientFile,
    pagesWorkflow.includes('Runtime/src/multiplayer/' + clientFile) &&
    pagesWorkflow.includes(artifactImport) &&
    multiplayerSession.includes(sourceImport));
}

const allSrc = jsFiles.map(f => fs.readFileSync(f, 'utf8')).join('\n');
add('aucun CapsuleGeometry (absent de r128)', !/THREE\.CapsuleGeometry/.test(allSrc));
add('aucun BufferGeometryUtils ou API post-r128 connue', !/THREE\.BufferGeometryUtils/.test(allSrc));
const storageFiles = jsFiles.filter(f => {
  const source = fs.readFileSync(f, 'utf8');
  return source.includes('localStorage') || source.includes('sessionStorage');
});
const storagePaths = storageFiles.map(f => path.relative(proto, f).split(path.sep).join('/'));
const storageIsScoped = storagePaths.every(p => p === 'src/ui/options.js' || p === 'src/ui/shop.js' || p === 'src/ui/select.js');
const optionsStorageKey = fs.readFileSync(path.join(proto, 'src/ui/options.js'), 'utf8').includes('astrea.prototype.settings.v1');
const economyStorageKey = fs.readFileSync(path.join(proto, 'src/ui/shop.js'), 'utf8').includes('astrea.prototype.economy.v1');
add('stockage local limité aux préférences, à l’économie de démonstration et aux profils locaux', storageIsScoped && !allSrc.includes('sessionStorage') && optionsStorageKey && economyStorageKey, storagePaths.join(', '));
add('aucun secret apparent', !/(api[_-]?key|secret|password|token)\s*[:=]\s*['"][^'"]{8,}/i.test(allSrc));

const report = { date: new Date().toISOString(), total: results.length, failed: results.filter(r => !r.ok).length, results };
fs.mkdirSync(path.resolve(here, '../reports'), { recursive: true });
fs.writeFileSync(path.resolve(here, '../reports/static-check.json'), JSON.stringify(report, null, 2));
for (const r of results) console.log((r.ok ? 'OK    ' : 'ÉCHEC ') + r.name + (r.ok || !r.detail ? '' : ' :: ' + r.detail.trim().split('\n')[0]));
console.log(`\nVérifications statiques : ${results.length - report.failed}/${results.length} réussies`);
process.exitCode = report.failed ? 1 : 0;
