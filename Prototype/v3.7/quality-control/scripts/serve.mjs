// Serveur statique minimal pour le prototype (sans dépendance externe).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const prototypeRoot = path.resolve(here, '../../prototype');
const repositoryRoot = path.resolve(here, '../../../../');
const port = Number(process.env.PORT || 8123);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary', '.md': 'text/markdown', '.png': 'image/png', '.json': 'application/json' };

http.createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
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
}).listen(port, () => console.log('Prototype servi sur http://localhost:' + port));
