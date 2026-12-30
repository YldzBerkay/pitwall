// Local server for the tools in this folder: `serve(port)` gives back the address. Parts are looked up in ./parca first, then in the folder KAYNAK points at (only while new parts are made).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = process.env.KAYNAK || ''; const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const three = [path.join(ROOT, 'node_modules/three'), SRC && path.join(SRC, 'web/node_modules/three')].filter(Boolean);
export function find(p) {
  const at = []; const m = /^\/web\/node_modules\/three\/(.*)$/.exec(p); if (m) at.push(...three.map((d) => path.join(d, m[1]))); else if (p.startsWith('/uc/')) at.push(path.join(ROOT, '../car/web/node_modules/three', p.slice(4)), path.join(ROOT, 'node_modules/three', p.slice(4))); else { at.push(path.join(ROOT, p)); if (SRC && p.startsWith('/parca/')) at.push(path.join(SRC, p)); if (p.startsWith('/mobile/')) at.push(path.join(ROOT, '../..', p)); }
  return at.find((f) => fs.existsSync(f) && fs.statSync(f).isFile()) || null;
}
export const serve = (port = 0) => new Promise((yes) => { const s = http.createServer((q, r) => { const f = find(path.posix.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname))); if (!f) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r); }); s.listen(port, '127.0.0.1', () => yes({ url: `http://127.0.0.1:${s.address().port}`, close: () => s.close() })); });
if (process.argv[1] === fileURLToPath(import.meta.url)) serve(+process.argv[2] || 4519).then((s) => console.log(s.url));
