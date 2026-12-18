// Configuration Playwright. Le navigateur est fourni par CHROMIUM_PATH (local) ou par `npx playwright install chromium` (CI).
const { defineConfig } = require('@playwright/test');
const path = require('path');

module.exports = defineConfig({
  testDir: path.resolve(__dirname, '../tests'),
  timeout: 180000,   // rendu logiciel lent + parcours d'entrée (menu, sélection, chargement)
  retries: 0,
  workers: 1,
  outputDir: path.resolve(__dirname, '../test-results'),
  reporter: [
    ['list'],
    ['json', { outputFile: path.resolve(__dirname, '../reports/' + (process.env.QC_RESULTS || 'results.json')) }],
  ],
  use: {
    baseURL: 'http://localhost:8123',
    headless: true,
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    },
  },
  webServer: {
    command: 'node scripts/serve.mjs',
    cwd: path.resolve(__dirname, '..'),
    url: 'http://localhost:8123',
    reuseExistingServer: true,
    timeout: 30000,
  },
  projects: [
    { name: 'desktop', grepInvert: /joystick|mobile :/, use: { viewport: { width: 1280, height: 720 } } },
    // Profil mobile émulé : tests du prototype, plus les tests d'intégration propres au tactile et au rendu.
    { name: 'mobile', testMatch: /(prototype|assets)\.spec\.js/, grep: /joystick|mobile :|captures|décor :|chargement|moteur|monde 3D|personnage est|déplacement|caméra|GLB|performance/,
      use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
});
