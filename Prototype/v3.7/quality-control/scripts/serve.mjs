// Serveur local de contrôle qualité : prototype statique + runtime multijoueur isolé de test.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAstreaMultiplayerRuntime } from '../../../../Runtime/src/server/astrea-multiplayer-runtime.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const prototypeRoot = path.resolve(here, '../../prototype');
const repositoryRoot = path.resolve(here, '../../../../');
const port = Number(process.env.PORT || 8123);
const multiplayerPort = Number(process.env.ASTREA_QC_MULTIPLAYER_PORT || 8124);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary', '.md': 'text/markdown', '.png': 'image/png', '.json': 'application/json' };

const testPlayers = [
  { playerId: 'qc-player-1', characterId: 'qc-character-1', name: 'Test Kael' },
  { playerId: 'qc-player-2', characterId: 'qc-character-2', name: 'Test Lyssia' }
];
const multiplayer = createAstreaMultiplayerRuntime({
  tickRateHz: 20,
  allowedOrigins: [`http://localhost:${port}`]
});
for (const item of testPlayers) {
  multiplayer.characterProfiles.registerCharacter(item.playerId, {
    characterId: item.characterId,
    name: item.name,
    race: 'human',
    sex: 'male',
    level: 1,
    appearanceKey: 'qc-human',
    equipment: {}
  });
  multiplayer.characterProfiles.selectCharacter(item.playerId, item.characterId);
}
await multiplayer.start({ host: '127.0.0.1', port: multiplayerPort });

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const urlPath = decodeURIComponent(url.pathname);

  // Identités et sessions réservées au serveur local Playwright. Jamais déployées.
  if (req.method === 'GET' && urlPath === '/__test__/session') {
    const remote = req.socket.remoteAddress || '';
    if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remote)) {
      res.writeHead(403).end();
      return;
    }
    const playerId = url.searchParams.get('playerId');
    if (!testPlayers.some(item => item.playerId === playerId)) {
      res.writeHead(400, { 'content-type': 'application/json' }).end(JSON.stringify({ error: 'unknown_test_player' }));
      return;
    }
    const session = multiplayer.sessions.createFromVerifiedIdentity({ playerId, ttlMs: 10 * 60 * 1000 });
    res.writeHead(200, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff'
    }).end(JSON.stringify({
      baseUrl: `http://127.0.0.1:${multiplayerPort}`,
      sessionToken: session.sessionId,
      playerId
    }));
    return;
  }

  const servingRuntime = urlPath.startsWith('/Runtime/');
  const root = servingRuntime ? repositoryRoot : prototypeRoot;
  const relativePath = urlPath === '/' ? 'index.html' : (urlPath.startsWith('/') ? urlPath.slice(1) : urlPath);
  const file = path.resolve(root, servingRuntime ? relativePath : path.join(root, relativePath));
  if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(port, '127.0.0.1', () => console.log('Prototype + runtime QC servis sur http://localhost:' + port));
