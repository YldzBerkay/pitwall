// The app's icon, filmed from the game itself: the boss with a headset, our car on a wet night track, the five start lights.
//   node ikon.mjs                 all files in mobile/assets (a few minutes)
//   node ikon.mjs --out DIR       somewhere else, to look at first
//   node ikon.mjs --draft         small and grainy, in under a minute
//   node ikon.mjs --layers DIR    keeps the layers in DIR and uses those already there: only the putting together is new
// Needs Blender, tools/car/out/car_raw.glb, and npm install in tools/car/web and tools/characters.
// The iPhone project keeps its own copy: see README.md.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const CAR = path.join(ROOT, 'tools/car/web');
const CAST = path.join(ROOT, 'tools/characters');
const BLENDER = process.env.BLENDER || '/Applications/Blender.app/Contents/MacOS/Blender';
const arg = (name, or) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : or; };
const OUT = path.resolve(arg('--out', path.join(ROOT, 'mobile/assets')));
const DRAFT = process.argv.includes('--draft');
const KEEP = arg('--layers');
const T = KEEP ? path.resolve(KEEP) : fs.mkdtempSync(path.join(os.tmpdir(), 'pw-ikon-'));
fs.mkdirSync(T, { recursive: true });
const has = (file) => fs.existsSync(path.join(T, file));
const png = (file, url) => fs.writeFileSync(path.join(T, file), Buffer.from(url.split(',')[1], 'base64'));

// The owner's own look (black hair parted to the side, brown eyes), in a black and red team jacket.
const BOSS = { id: 'ikon', angle: 18, look: { body: 'erkek', skin: 'skin_03', eye: 'kahve', hair: 'yan_ayrik', hairColor: 'siyah', face: 'taban', figure: 'atletik', outfit: 'ceket', variant: 'takim', accessories: ['kulaklik'] } };
const JACKET = { primary: '#C4161C', secondary: '#15171D', accent: '#F4F4F2' };

/** The track, the lights and the car, in Blender. */
const film = (what, samples) => new Promise((ok, no) => {
  if (has(`${what}.png`)) return ok();
  const p = spawn(BLENDER, ['-b', '--factory-startup', '-P', path.join(HERE, 'sahne.py'), '--', T, '--only', what, '--samples', String(samples), '--size', DRAFT ? '640' : '1100'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  p.stdout.on('data', (d) => { log += d; });
  p.stderr.on('data', (d) => { log += d; });
  p.on('error', no);
  p.on('close', () => (has(`${what}.png`) ? ok() : no(new Error(`Blender ${what}: ${log.slice(-1500)}`))));
});

/** The boss, lit like the scene: red from the start lights on one side, blue from the stands on the other. */
async function boss() {
  if (has('boss.png')) return;
  const { serve } = await import(path.join(CAST, 'serve.mjs'));
  const { chrome } = await import(path.join(CAST, 'chrome.mjs'));
  const { pose } = await import(path.join(CAST, 'pozlar.mjs'));
  const move = pose('dik', { yaw: 14, pitch: 1, roll: -3, look: [0.02, 0], face: { smile: 0.055, brow: -0.013 } });
  const J = JSON.stringify;
  const s = await serve();
  const c = await chrome(`${s.url}/studio.html`);
  try {
    png('boss.png', await c.run(`(async()=>{
      await bust(${J(BOSS)},${J(move)},[${J(JACKET)}],384,448,4); who.view.x=lastX; who.team(${J(JACKET)});
      const lit=[]; who.scene.traverse((x)=>{if(x.isLight)lit.push(x)}); who.scene.environmentIntensity*=0.46; lit.forEach((l)=>{l.intensity*=0.70});
      const put=(colour,power,at)=>{const l=new THREE.DirectionalLight(colour,power);l.position.set(...at);l.target.position.set(0,1.45,0);who.scene.add(l,l.target)};
      put('#2FA8FF',11,[2.6,2.0,-2.4]); put('#FF2A1E',13,[-2.8,1.9,-2.0]); put('#FF5A3C',4.5,[-0.4,4.2,-1.2]); put('#FFE9D8',1.2,[0.9,1.9,3.2]);
      who.draw(); return who.renderer.domElement.toDataURL('image/png')})()`));
  } finally {
    await c.close();
    s.close();
  }
}

/** The car straight from the front, for the opening picture and the one-colour icon. */
async function plain() {
  if (has('car.png')) return;
  const { open } = await import(path.join(CAR, 'shoot.mjs'));
  const { TEAMS, msg } = await import(path.join(CAR, 'teams.mjs'));
  const t = TEAMS.find((x) => x[0] === 'albion');
  const s = await open({ size: [600, 600], dpr: 1 });
  await s.send({ type: 'scene', scene: 'studio' });
  await s.settle();
  await s.send(msg(t, 5, { tyre: 'soft', helmet: { base: t[1], accent: t[2] }, sponsors: {} }));
  await s.settle(200);
  png('car.png', await s.page.evaluate((o) => window.__stage.snapshot(o), { width: 1400, height: 1400, transparent: true, shadow: false, camera: { az: 0, el: 9, fov: 24 } }));
  await s.b.close();
}

// The graphics card takes one film at a time; the two pictures from the browser run beside it.
await Promise.all([
  film('back', DRAFT ? 40 : 160).then(() => film('front', DRAFT ? 8 : 32)).then(() => film('wide', DRAFT ? 24 : 96)),
  boss().then(plain),
]);

// ── put together ──
const data = Object.fromEntries(['back', 'front', 'wide', 'boss', 'car'].map((n) => [n, `data:image/png;base64,${fs.readFileSync(path.join(T, `${n}.png`)).toString('base64')}`]));
const FULL = 'left:0;top:0;width:1024px;height:1024px';
const FONT = fs.readFileSync(path.join(ROOT, 'mobile/assets/fonts/Shoulders-Black.ttf')).toString('base64');
const pic = (name, css) => `<img src="${data[name]}" style="${css}">`;
// Bright spots bleed into the air around them.
const shine = (name, k = 0.75) => pic(name, FULL) + pic(name, `${FULL};filter:contrast(1.9) brightness(.9) blur(24px);mix-blend-mode:screen;opacity:${k}`);
const halo = '<i style="left:140px;top:-60px;width:860px;height:760px;background:radial-gradient(closest-side,rgba(255,92,30,.60),rgba(255,50,20,.22) 55%,transparent);mix-blend-mode:screen"></i>';
const person = `<div style="position:absolute;inset:0;filter:drop-shadow(0 0 3px rgba(255,120,90,.5)) drop-shadow(0 10px 30px rgba(6,2,12,.65))">${pic('boss', 'width:1090px;left:-20px;top:-150px;-webkit-mask-image:linear-gradient(#000 66%,transparent 84%)')}</div>`;
// The car once more, cut out by its outline: it drives in front of the person.
const cut = `<div style="position:absolute;inset:0;-webkit-mask:url(${data.front}) 0 0/1024px 1024px no-repeat;filter:saturate(1.08) contrast(1.08)">${shine('back', 0.28)}</div>`;
const shade = '<i style="inset:0;background:radial-gradient(circle at 50% 46%,transparent 58%,rgba(8,2,16,.55) 100%)"></i>';
// The name, white with a dark edge: it has to read at the size of a fingertip.
const word = (css) => `<b style="position:absolute;left:0;right:0;text-align:center;transform:skewX(-10deg);font:262px/1 Shoulders;letter-spacing:4px;${css}"><u style="-webkit-text-stroke:30px #14060A;filter:drop-shadow(0 12px 18px rgba(0,0,0,.7))">RPM</u><u style="background:linear-gradient(#FFF 52%,#FFC9B8);-webkit-background-clip:text;color:transparent">RPM</u></b>`;
const front = person + cut;
const all = shine('back') + halo + front + shade + word('top:738px');
const lamp = (x, y, r) => `<i style="left:${x - r}px;top:${y - r}px;width:${2 * r}px;height:${2 * r}px;border-radius:50%;background:radial-gradient(circle at 42% 34%,#FFA38A,#FF3524 44%,#D0120A);box-shadow:0 0 0 9px rgba(40,4,8,.55),0 0 54px 16px rgba(255,58,36,.7)"></i>`;
const lights = (y, r, gap) => Array.from({ length: 5 }, (_, i) => lamp(512 + (i - 2) * gap, y, r)).join('');
const scaled = (k, html, dy = 0) => `<div style="position:absolute;inset:0;transform:translateY(${dy}px) scale(${k})">${html}</div>`;

const require = createRequire(path.join(CAR, 'shoot.mjs'));
const { chromium } = require('playwright-core');
const dir = path.join(process.env.HOME, 'Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64');
const app = fs.readdirSync(dir).find((f) => f.endsWith('.app'));
const b = await chromium.launch({ executablePath: path.join(dir, app, 'Contents/MacOS', app.replace('.app', '')), headless: true });
const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
fs.mkdirSync(OUT, { recursive: true });
async function draw(file, html, { size = 1024, clear = false } = {}) {
  await p.setViewportSize({ width: size, height: size });
  const page = path.join(T, 'page.html');
  fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Shoulders;src:url(data:font/ttf;base64,${FONT})}*{margin:0}u{position:absolute;left:0;right:0;text-decoration:none}body{width:1024px;height:1024px;position:relative;overflow:hidden;zoom:${size / 1024}}i,img{position:absolute}</style>${html}`);
  await p.goto(`file://${page}`, { waitUntil: 'networkidle' });
  await p.screenshot({ path: path.join(OUT, file), omitBackground: clear });
  console.log(file, size);
}
await draw('icon.png', all);
await draw('favicon.png', all, { size: 48 });
// Android cuts its own shape out of the middle two thirds; what lies outside is only seen while the icon moves.
await draw('android-icon-foreground.png', scaled(0.67, front + word('top:716px;font-size:236px')), { clear: true });
await draw('android-icon-background.png', shine('wide') + scaled(0.67, halo));
// One colour, chosen by the phone: only the shapes count.
await draw('android-icon-monochrome.png', scaled(0.6, `<div style="position:absolute;inset:0;filter:brightness(0) invert(1)">${lights(150, 62, 170).replace(/box-shadow:[^"]*/g, '')}${pic('car', 'width:1080px;left:-28px;top:120px')}</div>`), { clear: true });
// The first picture while the app opens: the lights and the car, as in the scene that follows.
await draw('splash-icon.png', lights(150, 70, 190) + pic('car', 'width:1020px;left:2px;top:150px'), { clear: true });
await b.close();
if (!KEEP) fs.rmSync(T, { recursive: true, force: true });
