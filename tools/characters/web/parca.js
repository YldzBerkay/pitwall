// Reads the parts made by scripts/parca.py: gzip of [length of the header, header, data]
import * as THREE from 'three';
import { gunzipSync } from './lib/fflate.js';

const OLD = /^((?!chrome|android).)*safari/i.test(navigator.userAgent) && Number(/Version\/(\d+)/.exec(navigator.userAgent)?.[1] || 17) < 17; // these turn pictures upside down when they decode beside the page

async function picture(data, srgb) {
  const blob = new Blob([data], { type: 'image/webp' }); let image;
  if (typeof createImageBitmap === 'function' && !OLD) image = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  else { const u = URL.createObjectURL(blob); image = new Image(); image.src = u; try { await image.decode(); } finally { URL.revokeObjectURL(u); } }
  const t = new THREE.Texture(image); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t;
}

const KIND = { i1: Int8Array, i2: Int16Array, u1: Uint8Array, u2: Uint16Array, u4: Uint32Array };

/** numbers come as differences to the row before, folded (sign in the lowest bit), each byte of a number in its own row */
function numbers(b, { t, n, k, o }) {
  const w = +t[1]; const out = new KIND[t](n * k); const bits = w * 8;
  for (let c = 0; c < k; c++) { const at = o + c * n * w; let v = 0; for (let i = 0; i < n; i++) { let z = b[at + i]; if (w > 1) z |= b[at + n + i] << 8; if (w > 2) z = (z | (b[at + 2 * n + i] << 16) | (b[at + 3 * n + i] << 24)) >>> 0; v = (v + ((z >>> 1) ^ -(z & 1))) | 0; out[i * k + c] = bits < 32 ? v : v >>> 0; } }
  return out;
}

/** the phone's own unpacker works beside the page; old ones get the small one that comes along */
const unpack = async (buffer) => { if (typeof DecompressionStream === 'function') try { return new Uint8Array(await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); } catch { /* the other way */ } return gunzipSync(new Uint8Array(buffer)); };

export async function open(buffer) {
  const b = await unpack(buffer); const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true); const { a, i, ...head } = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); const d = b.subarray(4 + n);
  const tex = {}; await Promise.all(Object.entries(i).map(async ([k, x]) => { tex[k] = await picture(d.slice(x.o, x.o + x.n), k === 'eyes' || (k === 'map' && head.kind !== 'strands')); })); return { ...head, a: Object.fromEntries(Object.entries(a).map(([k, x]) => [k, numbers(d, x)])), tex };
}

/** rows of three get a fourth number: graphics chips want them on steps of four bytes */
const four = (a) => { const n = a.length / 3; const o = new a.constructor(n * 4); for (let i = 0; i < n; i++) { o[i * 4] = a[i * 3]; o[i * 4 + 1] = a[i * 3 + 1]; o[i * 4 + 2] = a[i * 3 + 2]; } return o; };

/** points of a part; `pre`: which of its shapes ('' the main one, 'S' the scalp, 'A' the accessory) */
export function shape(a, pre = '') {
  const g = new THREE.BufferGeometry(); const put = (k, x, n, norm) => g.setAttribute(k, new THREE.BufferAttribute(x, n, norm)); put('position', four(a[`${pre}P`]), 4, true); put('normal', four(a[`${pre}N`]), 4, true); put('skinIndex', a[`${pre}J`], 4, false); put('skinWeight', a[`${pre}W`], 4, true); if (a[`${pre}U`]) put('uv', a[`${pre}U`], 2, true); g.setIndex(new THREE.BufferAttribute(a[`${pre}I`], 1)); return g;
}
