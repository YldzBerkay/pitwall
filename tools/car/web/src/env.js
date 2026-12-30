// Ortam isigi: kucuk bir "isik odasi" sahnesinden PMREM. Dosya yok, hepsi kodda.
import * as THREE from 'three';
const panel = (s, w, h, pos, look, col, k) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
  m.position.set(...pos); m.lookAt(...look); s.add(m); return m;
};
export function studioEnv(renderer, opt = {}) {
  const s = new THREE.Scene(); const { top = '#24262c', bot = '#0c0d10', key = '#fffaf4', cool = '#cfe0ff', k = 1, strips = 0, yaw = 0 } = opt;
  const geo = new THREE.SphereGeometry(20, 32, 16); const m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(bot) } },
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec3 p; uniform vec3 a,b; void main(){ gl_FragColor = vec4(mix(b,a,smoothstep(-.35,.6,p.y)),1.); }' });
  s.add(new THREE.Mesh(geo, m));
  // tavanda iki uzun softbox, yanlarda serit, arkada kenar isigi
  if (strips) { // garaj tavani: arabanin boyunca uzanan lamba siralari; kaportada ince uzun yansir
    for (let i = 0; i < strips; i++) { const d = (i - (strips - 1) / 2) * 1.55, m = panel(s, 14, .26, [-Math.sin(yaw) * -d, 5, Math.cos(yaw) * d], [0, 0, 0], key, 46 * k); m.rotation.set(-Math.PI / 2, 0, 0); m.rotation.order = 'YXZ'; m.rotation.y = yaw; }
    panel(s, 9, 2.6, [0, 6.4, 1.2], [0, 0, 0], key, 2.6 * k);
  } else { panel(s, 9, 1.5, [0, 6, 1.9], [0, 0, 0], key, 9 * k); panel(s, 9, .55, [0, 6, -2.2], [0, 0, 0], key, 7 * k); }
  panel(s, 3.2, 3.2, [7, 4.0, 5], [0, .5, 0], key, 3.2 * k);
  panel(s, .7, 5, [-8, 2.6, 5], [0, .8, 0], cool, 5 * k); panel(s, 8, .6, [-1, 1.5, -9], [0, .6, 0], cool, 5 * k); panel(s, .5, 4, [9, 2, -4], [0, .6, 0], '#ffeedd', 4 * k);
  panel(s, 12, .5, [0, .5, 9], [0, .4, 0], key, 1.1 * k);
  // yanlarda los, genis dolgu: alt yuzeyler siyaha gomulmesin
  panel(s, 14, 4, [0, 1.2, 11], [0, .6, 0], '#8fa0c0', .55 * k); panel(s, 14, 4, [0, 1.2, -11], [0, .6, 0], '#8fa0c0', .55 * k); panel(s, 6, 4, [12, 1.2, 0], [0, .6, 0], '#a09a94', .5 * k);
  panel(s, 16, 10, [0, -4, 0], [0, 0, 0], '#5a6070', .32 * k);
  const pm = new THREE.PMREMGenerator(renderer); const rt = pm.fromScene(s, .018); pm.dispose(); return rt.texture;
}
