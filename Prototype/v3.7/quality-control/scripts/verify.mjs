// Lance toute la chaîne de vérification : nettoyage des anciens résultats, contrôles statiques,
// tests navigateur, rapport. Le code de sortie est non nul si une étape échoue.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const reports = path.join(root, 'reports');
fs.mkdirSync(reports, { recursive: true });

// Supprime les résultats d'une exécution précédente pour ne jamais rapporter des données périmées.
for (const f of fs.readdirSync(reports)) {
  if (/^(results.*\.json|perf.*\.json|static-check\.json|rapport\.md)$/.test(f)) fs.rmSync(path.join(reports, f), { force: true });
}

const run = cmd => spawnSync(cmd, { cwd: root, shell: true, stdio: 'inherit' }).status ?? 1;
const staticStatus = run('node scripts/static-check.mjs');
const testStatus = run('npx playwright test -c test-config/playwright.config.js');
const reportStatus = run('node scripts/report.mjs');

console.log(`\nCodes de sortie : statique=${staticStatus} tests=${testStatus} rapport=${reportStatus}`);
process.exit(staticStatus || testStatus || reportStatus ? 1 : 0);
