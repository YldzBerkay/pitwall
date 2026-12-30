// A hidden Chrome that runs a page of this folder: const c = await chrome(url); await c.run('js'); c.close()
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const APP = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export async function chrome(url, { width = 1200, height = 1000, quiet = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'karakter-')); const port = 9400 + Math.floor(Math.random() * 1500);
  const p = spawn(APP, ['--headless=new', `--user-data-dir=${dir}`, `--remote-debugging-port=${port}`, '--no-first-run', '--disable-extensions', '--disable-sync', '--use-angle=metal', '--hide-scrollbars', `--window-size=${width},${height}`, 'about:blank'], { stdio: 'ignore' });
  let tab; for (let i = 0; i < 200 && !tab; i++) { await wait(200); tab = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page' && t.url === 'about:blank')).catch(() => null); } if (!tab) throw new Error('Chrome did not start');
  const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; }); let id = 0; const open = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (open.has(d.id)) { open.get(d.id)(d); open.delete(d.id); } else if (quiet) return; else if (d.method === 'Runtime.exceptionThrown') console.log('PAGE ERROR', d.params.exceptionDetails.exception?.description?.slice(0, 500)); else if (d.method === 'Runtime.consoleAPICalled' && d.params.type !== 'log') console.log(d.params.type, String(d.params.args.map((a) => a.value ?? a.description)).slice(0, 600)); };
  const send = (method, params = {}) => new Promise((r) => { open.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const run = async (js) => { const r = await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description?.slice(0, 900) || 'page'); return r.result?.result?.value; };
  await send('Runtime.enable'); await send('Page.enable'); await send('Page.navigate', { url }); for (let i = 0; i < 300; i++) { await wait(100); if (await run('window.ready===true').catch(() => false)) break; if (i === 299) throw new Error('the page did not get ready'); }
  const close = async () => { ws.close(); p.kill(); await wait(300); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); };
  return { run, send, close, shot: async (clip) => Buffer.from((await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { scale: 1, ...clip } } : {}) })).result.data, 'base64') };
}
