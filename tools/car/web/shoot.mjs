// Gelistirme: stage.html'i tarayicida acar, mesaj yollar, resim alir.
//   node shoot.mjs is.json   (is: {size:[w,h], dpr, out, steps:[{msg}|{wait}|{shot:'ad.png'}|{eval:'kod'}]})
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright-core';
const D = path.dirname(fileURLToPath(import.meta.url)); const HOME = process.env.HOME;
export async function open({ size = [1200, 750], dpr = 1, page: P = process.env.STAGE_PAGE || path.resolve(D, '../../../mobile/assets/stage/stage.html'), init, args = [] } = {}) {
  const dir = HOME + '/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64'; const app = fs.readdirSync(dir).find((f) => f.endsWith('.app')); const exe = path.join(dir, app, 'Contents/MacOS', app.replace('.app', ''));
  const b = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--headless=new', ...args] });
  const c = await b.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: dpr }); const page = await c.newPage(); const log = []; page.on('console', (m) => log.push(m.type() + ': ' + m.text())); page.on('pageerror', (e) => log.push('PAGEERROR: ' + e.message)); page.on('request', (r) => { if (/^https?:/.test(r.url())) log.push('NETWORK: ' + r.url()); });
  await page.addInitScript(() => { window.__msgs = []; window.__PW_DEBUG = true; window.ReactNativeWebView = { postMessage: (s) => window.__msgs.push(JSON.parse(s)) }; }); if (init) await page.addInitScript(init);
  // uygulamanin yerine: istenen insan dosyalarini diskten verir
  const PEOPLE = path.resolve(D, '../../../mobile/assets/people'); await page.exposeFunction('__give', (n) => { try { return fs.readFileSync(path.join(PEOPLE, path.basename(n))).toString('base64'); } catch { return null; } });
  await page.addInitScript(() => { const o = window.ReactNativeWebView.postMessage; window.ReactNativeWebView.postMessage = (s) => { o(s); const m = JSON.parse(s); if (m.type === 'need' && !window.__deaf) m.names.forEach(async (n) => window.postMessage(JSON.stringify({ type: 'part', name: n, data: await window.__give(n) }), '*')); }; });
  await page.goto('file://' + P); await page.waitForFunction(() => window.__msgs.some((m) => m.type === 'ready' || m.type === 'error'), null, { timeout: 60000 }).catch(() => log.push('READY GELMEDI'));
  return { b, page, log, send: (m) => page.evaluate((m) => window.postMessage(JSON.stringify(m), '*'), m), settle: async (ms = 250) => { await page.waitForTimeout(60); await page.waitForFunction(() => window.__stage.awake <= 0 || window.__stage.paused, null, { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(ms); } };
}
export async function run(job) {
  const s = await open(job); const out = job.out || '.'; fs.mkdirSync(out, { recursive: true });
  for (const st of job.steps) { if (st.msg) { await s.send(st.msg); await s.settle(st.wait || 60); } else if (st.wait) await s.page.waitForTimeout(st.wait); else if (st.eval) console.log(JSON.stringify(await s.page.evaluate(st.eval))); if (st.shot) await s.page.screenshot({ path: path.join(out, st.shot), omitBackground: true }); }
  if (s.log.length) console.log(s.log.slice(0, 14).join('\n')); await s.b.close();
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await run(JSON.parse(fs.readFileSync(process.argv[2], 'utf8')));
