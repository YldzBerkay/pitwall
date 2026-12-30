// Picks one take of every sound, cuts it, levels it and writes mobile/assets/sfx: node sec.mjs DIR
// The level is the loudness each one should have against the others (LUFS): the start of a race is the loudest thing in the game, a tap the softest.
import { execFileSync, spawnSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const IN = process.argv[2]; const OUT = path.resolve(import.meta.dirname, '../../mobile/assets/sfx'); const RADIO = 'highpass=f=420,lowpass=f=2700,acompressor=threshold=-24dB:ratio=6:attack=3:release=60,volume=6dB,aeval=val(0)*0.94+0.05*(random(0)-0.5)*abs(val(0))*4';
const PICK = { // name: [take, from, length, level, more]
  tik: ['tik_3', 0.02, 0.09, -31], olmaz: ['olmaz_3', 0, 0.4, -24], para: ['para_1', 0, 0.62, -24], imza: ['imza_2', 0, 1.3, -25], boya: ['boya_1', 0, 1.6, -26], levha: ['levha_3', 0, 0.34, -32],
  basla: ['basla_3', 0, 1.1, -18], takildi: ['takildi_4', 0.4, 0.8, -20], bitti: ['bitti_2', 0, 0.95, -20],
  tornavida1: ['tornavida_1', 0.04, 0.6, -31], tornavida2: ['tornavida_2', 0, 0.58, -31], tornavida3: ['tornavida_3', 0, 0.72, -31], anahtar: ['anahtar_1', 0, 0.35, -33], sok1: ['sok_2', 0, 0.6, -28], sok2: ['sok_3', 0, 0.62, -28],
  motor: ['motor_3', 0.75, 2.4, -17], motorkisa: ['motorkisa_2', 0, 1.1, -21],
  gecis1: ['gecis_2', 0, 2.2, -22], gecis2: ['gecis_4', 0, 2.2, -22], gecis3: ['gecis_5', 0, 2.2, -22], gecis4: ['gecis_1', 0, 2.2, -23],
  isik: ['isik_3', 0, 0.3, -23], kalkis: ['kalkis_2', 0.2, 3.7, -14], pit: ['pit_4', 0.3, 3, -18], uyari: ['uyari_1', 0, 0.5, -23], bayrak: ['bayrak_3', 0, 3.4, -19], kaza: ['kaza_3', 0.1, 1.5, -18],
  telsizac: ['telsizac_3', 0, 0.42, -24], telsizkapa: ['telsizkapa_3', 0.33, 0.13, -30],
  miril1: ['mirilk_1', 0.05, 0.95, -27, RADIO], miril2: ['mirilk_2', 0.05, 1, -27, RADIO], miril3: ['mirilk_3', 0.05, 0.95, -27, RADIO], miril4: ['mirilk_4', 0.05, 1, -27, RADIO],
  mirilx1: ['mirile_1', 0.05, 0.95, -27, RADIO], mirilx2: ['mirile_2', 0.05, 0.95, -27, RADIO], mirilx3: ['mirile_3', 0.05, 1, -27, RADIO], mirilx4: ['mirile_4', 0.05, 0.95, -27, RADIO],
  garaj: ['garaj_1', 0, 22, -39, 'loop'], yaris: ['yaris_1', 0, 24, -35, 'loop'], yagmur: ['yagmur_1', 0, 16, -35, 'loop'],
};
const loud = (f) => { const t = spawnSync('ffmpeg', ['-hide_banner', '-i', f, '-af', 'apad=whole_dur=0.8,ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr; const s = t.slice(t.lastIndexOf('Summary')); return [Number(/I:\s+(-?[\d.]+)/.exec(s)?.[1] ?? -30), Number(/Peak:\s+(-?[\d.]+)/.exec(s)?.[1] ?? 0)]; };
fs.mkdirSync(OUT, { recursive: true }); for (const f of fs.readdirSync(OUT)) fs.unlinkSync(path.join(OUT, f)); let sum = 0;
for (const [name, [take, ss, len, level, more]] of Object.entries(PICK)) {
  const raw = path.join(IN, `cut_${name}.wav`); const ends = more === 'loop' ? 0.5 : Math.min(0.12, len * 0.3); const cut = [...(more && more !== 'loop' ? [more] : []), `afade=t=in:d=${more === 'loop' ? 0.5 : 0.004}`, `afade=t=out:st=${len - ends}:d=${ends}`].join(',');
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(ss), '-t', String(len), '-i', path.join(IN, `${take}.mp3`), '-ac', '1', '-af', cut, raw]); const [i] = loud(raw); const gain = Math.min(30, level - i);
  const to = path.join(OUT, `${name}.m4a`); execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', raw, '-af', `volume=${gain.toFixed(1)}dB,alimiter=limit=0.84:level=false`, '-c:a', 'aac', '-b:a', more === 'loop' ? '56k' : '96k', '-ar', '44100', '-movflags', '+faststart', to]);
  const [now, peak] = loud(to); sum += fs.statSync(to).size; console.log(name.padEnd(11), `${i} -> ${now} LUFS (istenen ${level})`, 'tepe', peak, `${(fs.statSync(to).size / 1024).toFixed(0)} KB`);
}
console.log('toplam', (sum / 1024).toFixed(0), 'KB');
