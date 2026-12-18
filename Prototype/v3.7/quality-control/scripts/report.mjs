// Génère reports/rapport.md à partir des résultats réellement présents.
// Aucun résultat n'est déduit : sans results.json, les tests navigateur sont déclarés NON EXÉCUTÉS.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const R = path.resolve(here, '../reports');

function readJson(name) {
  const f = path.join(R, name);
  if (!fs.existsSync(f)) return { data: null, state: 'absent' };
  try { return { data: JSON.parse(fs.readFileSync(f, 'utf8')), state: 'présent' }; }
  catch (e) { return { data: null, state: 'illisible' }; }
}

function readAllResults() {
  const files = fs.existsSync(R) ? fs.readdirSync(R).filter(f => /^results(-.+)?\.json$/.test(f)).sort() : [];
  if (!files.length) return { data: null, state: 'absent' };
  const parts = files.map(f => readJson(f));
  if (parts.some(p => !p.data)) return { data: null, state: 'illisible' };
  const merged = { suites: parts.flatMap(p => p.data.suites || []), stats: parts[0].data.stats };
  return { data: merged, state: 'présent (' + files.join(', ') + ')' };
}
const pwRes = readAllResults();
const statRes = readJson('static-check.json');
const perfRes = readJson('perf.json');
const pw = pwRes.data, stat = statRes.data, perf = perfRes.data;

const rows = [];
let passed = 0, failed = 0, skipped = 0;
const failures = [];

function walk(suite) {
  for (const sp of suite.specs || []) {
    for (const t of sp.tests) {
      const res = t.results[t.results.length - 1] || {};
      let label;
      if (t.status === 'skipped') { label = 'NON EXÉCUTÉ'; skipped++; }
      else if (t.status === 'expected' || t.status === 'flaky') { label = 'RÉUSSI'; passed++; }
      else { label = 'ÉCHEC'; failed++; failures.push(`${sp.title} [${t.projectName}] : ${((res.error && res.error.message) || 'erreur inconnue').split('\n')[0]}`); }
      rows.push(`| ${sp.title} | ${t.projectName} | ${label} |`);
    }
  }
  for (const sub of suite.suites || []) walk(sub);
}
if (pw) for (const s of pw.suites || []) walk(s);

const ran = passed + failed + skipped;
const staticFailed = stat ? stat.failed : null;

let statut;
if (failed > 0 || (staticFailed || 0) > 0) statut = 'ÉCHEC';
else if (!pw || ran === 0 || skipped > 0 || !stat) statut = 'PARTIELLEMENT VALIDÉ';
else statut = 'VALIDÉ';

const when = pw && pw.stats && pw.stats.startTime ? pw.stats.startTime : 'inconnue';
const lines = [
  '# Rapport de vérification ASTREA – prototype',
  '',
  `Généré le : ${new Date().toISOString()}`,
  `Début de l'exécution Playwright : ${when}`,
  '',
  `## Statut général : ${statut}`,
  '',
  '- VALIDÉ : tous les tests obligatoires ont réussi et aucun n\'a été sauté.',
  '- PARTIELLEMENT VALIDÉ : certains tests n\'ont pas pu être exécutés, ou des résultats manquent.',
  '- ÉCHEC : au moins un test obligatoire a échoué.',
  '',
  '## Sources de résultats',
  `- reports/static-check.json : ${statRes.state}`,
  `- résultats Playwright détaillés (reports/results*.json) : ${pwRes.state}`,
  `- reports/perf.json : ${perfRes.state}`,
  '',
  '## Vérifications statiques',
  stat ? `${stat.total - stat.failed}/${stat.total} réussies, ${stat.failed} échouée(s).` : `NON EXÉCUTÉES (static-check.json ${statRes.state}).`,
  '',
  '## Tests navigateur (Chromium / Playwright)',
  pw && ran > 0
    ? `Réussis : ${passed} · Échoués : ${failed} · Non exécutés : ${skipped}`
    : `NON EXÉCUTÉS : résultats ${pwRes.state}${pw ? ' mais ne contiennent aucun test' : ''}. Aucun test n'est déclaré réussi.`,
  '',
  '| Test | Profil | Résultat |',
  '|---|---|---|',
  ...(rows.length ? rows : ['| (aucun résultat disponible) | - | NON EXÉCUTÉ |']),
  '',
  '## Échecs',
  failures.length ? failures.map(f => '- ' + f).join('\n') : (pw ? 'Aucun.' : 'Sans objet : aucun résultat.'),
  '',
  '## Performance mesurée (environnement de test uniquement)',
  perf ? Object.entries(perf).map(([k, v]) => `- ${k} (${v.viewport || '?'}) : ${v.fps} FPS, ${v.triangles} triangles`).join('\n') : 'Non mesurée.',
  '',
  '> Rendu logiciel (SwiftShader) sans GPU : ces FPS ne représentent pas un téléphone.',
  '',
  '## Captures d\'écran',
  'Dossier `quality-control/screenshots/`. Générées uniquement quand Chromium a réellement tourné.',
  '',
  '## Limites',
  '- Chromium uniquement. Safari iOS, Firefox et appareils réels non couverts.',
  '- Les collisions ne sont pas implémentées et ne sont pas testées.',
  '- Textures et modèles GLB réels absents : seul le comportement sans GLB est testé.',
];

fs.mkdirSync(R, { recursive: true });
fs.writeFileSync(path.join(R, 'rapport.md'), lines.join('\n') + '\n');
console.log(lines.slice(0, 20).join('\n'));
console.log('\nRapport écrit : quality-control/reports/rapport.md');
process.exitCode = statut === 'ÉCHEC' ? 1 : 0;
