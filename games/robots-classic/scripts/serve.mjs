#!/usr/bin/env node
// Minimal static server for the game (browsers refuse ES
// modules from file://; Vite's dev transform rewrites bare imports, which
// breaks the browser-native importmap this app uses for "three" — so this
// harness is served plain, the same way the source port serves itself).
//   node scripts/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

const here = dirname(fileURLToPath(import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.woff2': 'font/woff2',
};

export function startServer(port = 5295, root = join(here, '..', 'app')) {
  const base = resolve(root);
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x');
      const path = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
      if (path.split(/[/\\]/).includes('..')) throw new Error('bad path');
      let file = join(base, path || 'index.html');
      if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end('not found');
    }
  });
  return new Promise((ok) => server.listen(port, () => ok(server)));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === normalize(process.argv[1])) {
  const port = +(process.argv[2] || process.env.ROBOTS_CLASSIC_PORT || 5295);
  startServer(port).then(() => process.stdout.write(`Pied Type: http://localhost:${port}/\n`));
}
