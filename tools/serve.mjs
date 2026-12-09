// Servidor local simples para testes: node tools/serve.mjs
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const root = resolve('.'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
createServer(async (q, r) => {
  const p = new URL(q.url, 'http://x').pathname, f = resolve(root, '.' + decodeURIComponent(p === '/' ? '/index.html' : p));
  try {
    if (!f.startsWith(root + sep)) throw 0;
    const b = await readFile(f);
    r.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(b);
  } catch { r.writeHead(404).end(); }
}).listen(Number(process.env.PORT) || 5173, 'localhost');
