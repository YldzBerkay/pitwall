// pack.mjs'in yazdigi paketi acar: nokta tamponlari three ozniteliklerine, listeler Uint32Array'e.
import * as THREE from 'three';
import { MeshoptDecoder as M } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export function bytes(b64) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(b64);
  const s = atob(b64), n = s.length, a = new Uint8Array(n);
  for (let i = 0; i < n; i++) a[i] = s.charCodeAt(i);
  return a;
}

export async function unpack(b64) {
  await M.ready;
  const raw = bytes(b64), len = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + len)));
  let at = 4 + len;
  const blobs = head.sizes.map((n) => { const b = raw.subarray(at, at + n); at += n; return b; });
  const vb = (k, count, stride) => { const t = new Uint8Array(count * stride); M.decodeVertexBuffer(t, count, stride, blobs[k]); return t.buffer; };
  const ib = (k, count) => { const t = new Uint8Array(count * 4); M.decodeIndexBuffer(t, count, 4, blobs[k]); return new Uint32Array(t.buffer); };
  return { head, vb, ib };
}

// Int16 xyz + kemik, Int8 normal + malzeme, Uint8 x4
export function attributes(pos, nrm, bake) {
  const P = new THREE.InterleavedBuffer(new Int16Array(pos), 4), N = new THREE.InterleavedBuffer(new Int8Array(nrm), 4), a = {
    position: new THREE.InterleavedBufferAttribute(P, 3, 0, true), aBone: new THREE.InterleavedBufferAttribute(P, 1, 3, false),
    normal: new THREE.InterleavedBufferAttribute(N, 3, 0, true), aMat: new THREE.InterleavedBufferAttribute(N, 1, 3, false),
  };
  if (bake) a.aBake = new THREE.BufferAttribute(new Uint8Array(bake), 4, true);
  return a;
}

// Ortak noktalar uzerinde degisken index listesi: secilen dilimler tek cizime dizilir.
export class Slice extends THREE.BufferGeometry {
  constructor(attrs, source, max) {
    super(); for (const k in attrs) this.setAttribute(k, attrs[k]);
    this.src = source; const i = new THREE.BufferAttribute(new Uint32Array(max), 1); i.setUsage(THREE.DynamicDrawUsage); this.setIndex(i);
    this.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60); this.boundingBox = new THREE.Box3(new THREE.Vector3(-60, -60, -60), new THREE.Vector3(60, 60, 60)); this.setDrawRange(0, 0);
  }
  set(list) {      // [[baslangic, adet], ...]
    const A = this.index.array; let n = 0;
    for (const q of list) { if (!q) continue; A.set(this.src.subarray(q[0], q[0] + q[1]), n); n += q[1]; }
    this.index.clearUpdateRanges(); this.index.addUpdateRange(0, n); this.index.needsUpdate = true; this.setDrawRange(0, n);
  }
}
