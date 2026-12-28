// Servidor local para testes: npm run servir
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const porta = Number(process.env.PORT) || 8321;
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const arq = normalize(join(raiz, p));
    if (!arq.startsWith(raiz.endsWith(sep) ? raiz : raiz + sep)) throw 0;
    const corpo = await readFile(arq);
    res.writeHead(200, { 'content-type': tipos[extname(arq)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(corpo);
  } catch { res.writeHead(404); res.end('404'); }
}).listen(porta, '127.0.0.1', () => console.log(`http://localhost:${porta}`));
