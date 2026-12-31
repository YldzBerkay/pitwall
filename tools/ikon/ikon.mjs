// The app's icon, drawn from the game itself: a boss with a headset, the team's car, the five start lights.
//   node ikon.mjs                 all files in mobile/assets
//   node ikon.mjs --out DIR       somewhere else, to look at first
//   node ikon.mjs --team kitsune --boss m3      another team, another person (ids: tools/characters/insanlar.mjs)
// Needs: npm install in tools/car/web and tools/characters. The iPhone project keeps its own copy: see README.md.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CAR = path.join(ROOT, 'tools/car/web');
const CAST = path.join(ROOT, 'tools/characters');
const arg = (name, or) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : or; };
const OUT = path.resolve(arg('--out', path.join(ROOT, 'mobile/assets')));
const TEAM = arg('--team', 'albion');
const BOSS = arg('--boss', 'm1');
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-ikon-'));
const png = (file, url) => fs.writeFileSync(path.join(T, file), Buffer.from(url.split(',')[1], 'base64'));

// ── the car, straight from the front ──
{
  const { open } = await import(path.join(CAR, 'shoot.mjs'));
  const { TEAMS, msg } = await import(path.join(CAR, 'teams.mjs'));
  const t = TEAMS.find((x) => x[0] === TEAM);
  const s = await open({ size: [600, 600], dpr: 1 });
  await s.send({ type: 'scene', scene: 'studio' });
  await s.settle();
  await s.send(msg(t, 5, { tyre: 'soft', helmet: { base: t[1], accent: t[2] }, sponsors: {} }));
  await s.settle(200);
  png('car.png', await s.page.evaluate((o) => window.__stage.snapshot(o), { width: 1400, height: 1400, transparent: true, shadow: false, camera: { az: 0, el: 9, fov: 24 } }));
  await s.b.close();
}

// ── the boss ──
{
  const { serve } = await import(path.join(CAST, 'serve.mjs'));
  const { chrome } = await import(path.join(CAST, 'chrome.mjs'));
  const { PEOPLE } = await import(path.join(CAST, 'insanlar.mjs'));
  const { TEAMS } = await import(path.join(CAST, 'takimlar.mjs'));
  const { moveOf } = await import(path.join(CAST, 'cast.mjs'));
  const p = structuredClone(PEOPLE.find((x) => x.id === BOSS));
  p.look.accessories = ['kulaklik', ...p.look.accessories.filter((a) => a !== 'kulaklik')];
  const J = JSON.stringify;
  const s = await serve();
  const c = await chrome(`${s.url}/studio.html`);
  try {
    png('boss.png', await c.run(`(async()=>{await bust(${J(p)},${J(moveOf(p))},[${J(TEAMS[TEAM])}],384,448,4);who.view.x=lastX;who.team({...${J(TEAMS[TEAM])},accent:'#F4F4F2'});who.draw();const u=who.renderer.domElement.toDataURL('image/png');who.view.x=0;return u})()`));
  } finally {
    await c.close();
    s.close();
  }
}

// ── put together ──
const NIGHT = 'background:radial-gradient(circle at 46% 26%,#E0282C,#A11219 34%,#360A11 86%)';
const lamp = (x, y, r) => `<i style="left:${x - r}px;top:${y - r}px;width:${2 * r}px;height:${2 * r}px;border-radius:50%;background:radial-gradient(circle at 42% 34%,#FFA38A,#FF3524 44%,#D0120A);box-shadow:0 0 0 9px rgba(40,4,8,.55),0 0 54px 16px rgba(255,58,36,.7)"></i>`;
const lights = (y = 128, r = 66, gap = 182) => Array.from({ length: 5 }, (_, i) => lamp(512 + (i - 2) * gap, y, r)).join('');
const pic = (file, css) => `<img src="file://${T}/${file}" style="${css}">`;
const car = pic('car.png', 'width:972px;left:210px;top:182px;filter:drop-shadow(0 14px 26px rgba(20,0,4,.5))');
// A thin warm edge parts the dark hair from the night behind it.
const boss = pic('boss.png', 'width:1236px;left:-402px;top:112px;filter:drop-shadow(0 0 4px rgba(255,150,120,.4)) drop-shadow(18px 4px 26px rgba(20,0,4,.6))');
const all = lights() + car + boss;
const scaled = (k, html, dy = 0) => `<div style="position:absolute;inset:0;transform:translateY(${dy}px) scale(${k})">${html}</div>`;

const require = createRequire(path.join(CAR, 'shoot.mjs'));
const { chromium } = require('playwright-core');
const dir = path.join(process.env.HOME, 'Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64');
const app = fs.readdirSync(dir).find((f) => f.endsWith('.app'));
const b = await chromium.launch({ executablePath: path.join(dir, app, 'Contents/MacOS', app.replace('.app', '')), headless: true });
const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
fs.mkdirSync(OUT, { recursive: true });
async function draw(file, html, { back = '', size = 1024, clear = false } = {}) {
  await p.setViewportSize({ width: size, height: size });
  const page = path.join(T, 'page.html');
  fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>*{margin:0}body{width:1024px;height:1024px;position:relative;overflow:hidden;zoom:${size / 1024}}i,img{position:absolute}</style>${back ? `<div style="position:absolute;inset:0;${back}"></div>` : ''}${html}`);
  await p.goto(`file://${page}`, { waitUntil: 'networkidle' });
  await p.screenshot({ path: path.join(OUT, file), omitBackground: clear });
  console.log(file, size);
}
await draw('icon.png', all, { back: NIGHT });
await draw('favicon.png', all, { back: NIGHT, size: 48 });
// Android cuts its own shape out of the middle two thirds; what lies outside is only seen while the icon moves.
// A round cut takes the corners, so the lights stand closer together there.
await draw('android-icon-foreground.png', scaled(0.67, lights(176, 54, 142) + car + boss, 6), { clear: true });
await draw('android-icon-background.png', '', { back: NIGHT, size: 432 });
// One colour, chosen by the phone: only the shapes count.
await draw('android-icon-monochrome.png', scaled(0.6, `<div style="position:absolute;inset:0;filter:brightness(0) invert(1)">${lights(150, 62, 170).replace(/box-shadow:[^"]*/g, '')}${pic('car.png', 'width:1080px;left:-28px;top:120px')}</div>`), { clear: true });
// The first picture while the app opens: the lights and the car, as in the scene that follows.
await draw('splash-icon.png', lights(150, 70, 190) + pic('car.png', 'width:1020px;left:2px;top:150px'), { clear: true });
await b.close();
fs.rmSync(T, { recursive: true, force: true });
