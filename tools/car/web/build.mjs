// car_raw.glb -> sikistir -> esbuild -> tek dosya stage.html
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild'; import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, quantize, reorder, meshopt } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
const D = path.dirname(fileURLToPath(import.meta.url)); const OUT = process.env.STAGE_OUT || path.resolve(D, '../../../mobile/assets/stage'); const RAW = path.resolve(D, '../out');
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
async function pack(name, drop = []) {
  const src = path.join(RAW, name + '_raw.glb'); if (!fs.existsSync(src)) return ''; const doc = await io.read(src);
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const mat = p.getMaterial()?.getName(); if (mat !== 'Decal' && !drop.includes('keepuv')) for (const s of ['TEXCOORD_0', 'TEXCOORD_1']) if (p.getAttribute(s)) p.setAttribute(s, null); }
  await doc.transform(dedup({ keepUniqueNames: true }), weld(), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 9, quantizeTexcoord: 10, quantizeColor: 8, cleanup: false }));
  const bin = await io.writeBinary(doc); fs.mkdirSync(OUT, { recursive: true }); if (name === 'car') put(path.join(OUT, name + '.glb'), bin); console.log(name + '.glb', (bin.length / 1024).toFixed(0), 'KB'); return Buffer.from(bin).toString('base64');
}
// uygulama dosyayi canli okuyabilir: once gecici ada yaz, sonra tek hamlede degistir
function put(f, d) { const t = `${f}.${process.pid}.tmp`; fs.writeFileSync(t, d); fs.renameSync(t, f); }
const bins = { car: await pack('car'), garage: await pack('garage', ['keepuv']) };
const plug = { name: 'pw', setup(b) {
  b.onResolve({ filter: /^pitwall:/ }, (a) => ({ path: a.path.slice(8), namespace: 'pw' })); b.onLoad({ filter: /.*/, namespace: 'pw' }, (a) => {
    return { contents: bins[a.path] || '', loader: 'text' }; }); } };
const r = await esbuild.build({ entryPoints: [path.join(D, 'src/main.js')], bundle: true, minify: !process.argv.includes('--dev'), write: false, format: 'iife', target: ['es2020', 'safari15'], plugins: [plug], loader: { '.ttf': 'base64' }, legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'); const html = fs.readFileSync(path.join(D, 'src/template.html'), 'utf8').replace('/*__JS__*/', () => js); put(path.join(OUT, 'stage.html'), html); console.log('stage.html', (html.length / 1048576).toFixed(2), 'MB');
