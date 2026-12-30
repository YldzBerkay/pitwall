// Radio babble: syllables without a meaning, spoken by a stock voice; sec.mjs puts them through the radio. node miril.mjs --out DIR
import fs from 'node:fs'; import path from 'node:path';
const KEY = process.env.ELEVENLABS_API_KEY; const i = process.argv.indexOf('--out'); const OUT = i > 0 ? process.argv[i + 1] : '/tmp/pitwall-ses'; fs.mkdirSync(OUT, { recursive: true });
const SAY = { mirilk: ['21m00Tcm4TlvDq8ikWAM', ['Hamba, veri dolo mi.', 'Tava rilo, besh kona.', 'Oru, mandi vek!', 'Sel badu ferra ti.']], mirile: ['pNInz6obpgDQGcFmaJgB', ['Bado, rem kulo va.', 'Tek mora, dibba no.', 'Varu! hemdo ka.', 'Lom besti garru.']] };
for (const [id, [voice, lines]] of Object.entries(SAY)) for (const [k, text] of lines.entries()) {
  const f = path.join(OUT, `${id}_${k + 1}.mp3`); if (fs.existsSync(f)) continue;
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, { method: 'POST', headers: { 'xi-api-key': KEY, 'content-type': 'application/json' }, body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.35, similarity_boost: 0.6, style: 0.4, speed: 1.15 } }) });
  if (!r.ok) { console.log(id, r.status, (await r.text()).slice(0, 180)); break; } fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); console.log(path.basename(f));
}
