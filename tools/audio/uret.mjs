// The sounds of the game, asked for in words: node uret.mjs [ids] [--takes N] [--out DIR]
// ElevenLabs sound effects (key: ELEVENLABS_API_KEY). Every sound comes in a few takes; sec.mjs picks, trims and levels them into mobile/assets/sfx.
import fs from 'node:fs'; import path from 'node:path';
const KEY = process.env.ELEVENLABS_API_KEY; if (!KEY) throw new Error('ELEVENLABS_API_KEY yok');
const args = process.argv.slice(2); const val = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const OUT = val('--out', '/tmp/pitwall-ses'); fs.mkdirSync(OUT, { recursive: true });
const DRY = 'Dry, close, clean recording, no music, no voices.';
/** id: [words, seconds, takes, loop] */
export const SOUNDS = {
  garaj: ['Quiet motor racing garage room tone: soft ventilation hum, far away hand tools now and then, a distant air compressor. Calm, steady, no music, no voices, no loud hits.', 22, 2, true],
  tornavida: [`Mechanic turns a ratchet wrench: five quick metallic clicks. ${DRY}`, 0.8, 3],
  anahtar: [`A steel spanner is put down on a metal tool tray, one light clink. ${DRY}`, 0.6, 3],
  sok: [`Short impact wrench burst tightening one bolt, half a second, then stops. ${DRY}`, 0.8, 3],
  basla: [`Pneumatic air gun spins up and gives two short bursts, then a car jack hisses down. Energetic start of work in a racing pit. ${DRY}`, 1.4, 4],
  takildi: [`A carbon fibre car part slides in and locks with a solid satisfying metal latch, then one bright bell-like ping. ${DRY}`, 1.2, 4],
  bitti: [`Tool dropped on a cart, then a warm short two-note success chime on a marimba. ${DRY}`, 1.2, 3],
  tik: [`One soft small mechanical button click, very short. ${DRY}`, 0.5, 4],
  olmaz: [`Two low dull thuds, polite error sound of a machine that refuses. ${DRY}`, 0.6, 3],
  para: [`A few heavy coins slide and settle on a wooden table, short. ${DRY}`, 0.8, 3],
  imza: [`Fountain pen writes a quick signature on thick paper, then a rubber stamp hits the desk. ${DRY}`, 1.4, 3],
  boya: [`Airbrush spray gun paints a car panel, two smooth passes of hissing paint. ${DRY}`, 1.6, 2],
  levha: [`Split-flap display board flips three letters, quick plastic clacks. ${DRY}`, 0.6, 3],
  motor: ['Modern Formula racing car V6 turbo hybrid engine fires up inside a garage: starter whine, engine catches, one sharp rev with turbo whistle, then settles. Powerful, close, no music, no voices.', 3.2, 4],
  motorkisa: ['Formula racing car V6 turbo engine, one quick throttle blip in a garage, sharp and short, no music, no voices.', 1.2, 3],
  gecis: ['A single modern Formula racing car with V6 turbo hybrid engine passes the microphone at 300 km/h on a straight, strong doppler, high whine, fades away. No crowd, no commentary, no music.', 2.2, 5],
  isik: [`One dull electronic relay thunk with a short low beep, a starting light switches on. ${DRY}`, 0.5, 3],
  kalkis: ['Race start: twenty Formula racing cars launch together from the grid, engines scream from held revs to full throttle, roar moves away. No commentary, no music.', 4, 4],
  yaris: ['Distant background of a motor race from the pit wall: far away Formula cars circulating, soft crowd murmur, light wind. Steady, no commentary, no music, no loud pass.', 24, 2, true],
  pit: ['Formula racing pit stop heard close: car brakes and stops, four wheel guns buzz together for a moment, stop, buzz again, jack drops, car launches away with wheelspin. Two and a half seconds. No voices, no music.', 3.5, 5],
  uyari: [`Two short mid-pitched warning tones from a race control console, neutral. ${DRY}`, 0.6, 2],
  telsizac: ['Handheld two-way radio opens: button click, short burst of static, one short roger beep. No voice, no music.', 0.6, 3],
  telsizkapa: ['Two-way radio closes: a very short squelch of static that cuts off. No voice, no music.', 0.5, 3],
  bayrak: ['End of a motor race: big crowd cheers and claps, one air horn, joyful. No commentary, no music.', 3.5, 3],
  kaza: ['Racing car slides on asphalt with tyre screech and hits a barrier, carbon fibre breaks, short. No voices, no music.', 1.8, 3],
  yagmur: ['Steady rain on asphalt and on a tent roof, soft, even. No thunder, no voices, no music.', 16, 1, true],
};
const only = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1] ?? '').startsWith('--')); const list = Object.entries(SOUNDS).filter(([k]) => !only.length || only.includes(k));
if (process.argv[1].endsWith('uret.mjs')) {
  const jobs = list.flatMap(([id, [text, seconds, takes, loop]]) => Array.from({ length: Number(val('--takes', takes)) }, (_, i) => ({ id, i, text, seconds, loop })));
  let used = 0; const one = async (j) => {
    const f = path.join(OUT, `${j.id}_${j.i + 1}.mp3`); if (fs.existsSync(f)) return;
    for (let t = 0; t < 4; t++) {
      const r = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', { method: 'POST', headers: { 'xi-api-key': KEY, 'content-type': 'application/json' }, body: JSON.stringify({ text: j.text, duration_seconds: j.seconds, prompt_influence: j.loop ? 0.45 : 0.55, model_id: process.env.MODEL ?? 'eleven_text_to_sound_v3', ...(j.loop ? { loop: true } : {}) }) });
      if (r.ok) { fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); used += j.seconds; console.log(path.basename(f)); return; }
      const why = (await r.text()).slice(0, 200); if (r.status !== 429 && r.status < 500) { console.log(j.id, r.status, why); return; } await new Promise((x) => setTimeout(x, 2500 * (t + 1)));
    }
  };
  const q = jobs.slice(); await Promise.all(Array.from({ length: 4 }, async () => { while (q.length) await one(q.shift()); })); console.log('saniye', used.toFixed(1));
}
