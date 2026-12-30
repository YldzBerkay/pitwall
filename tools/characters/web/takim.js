// The colours of a team. No picture per team: a garment brings a mask (red: primary, green: secondary, blue: accent) and one picture that holds its fixed colours and, where the mask is, only light and dark.
import * as THREE from 'three';

export const WHITE = '#F4F4F2';
/** real cloth is never as light as paper nor as dark as a hole: with the pure numbers white loses its folds and black its shape */
const cloth = (hex) => { const c = new THREE.Color(hex); const f = (x) => 0.012 + x * 0.80; return new THREE.Vector3(f(c.r), f(c.g), f(c.b)); };

export function teamColours() {
  const u = { teamP: { value: cloth('#3a4252') }, teamS: { value: cloth('#e9e9e6') }, teamA: { value: cloth('#e9e9e6') } };
  return { u, set({ primary, secondary, accent } = {}) { if (primary) u.teamP.value.copy(cloth(primary)); if (secondary) u.teamS.value.copy(cloth(secondary)); if (accent) u.teamA.value.copy(cloth(accent)); } };
}

const HEAD = 'uniform sampler2D teamMask; uniform vec3 teamP, teamS, teamA;';
/** 0.2140 is the middle grey of the picture (128 of 255) in the light: neither lighter nor darker than the colour itself */
export function teamCloth(mat, mask, kit) {
  if (!mask) return mat; const before = mat.onBeforeCompile; const u = { teamMask: { value: mask }, ...kit.u }; mask.anisotropy = 4;
  mat.onBeforeCompile = (x, r) => { before?.call(mat, x, r); Object.assign(x.uniforms, u); x.fragmentShader = `${HEAD}\n${x.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 m=texture2D(teamMask,vMapUv).rgb; float all=m.r+m.g+m.b; if(all>1.) m/=all; float rest=clamp(1.-all,0.,1.); diffuseColor.rgb=diffuseColor.rgb*rest+(teamP*m.r+teamS*m.g+teamA*m.b)*min(diffuseColor.rgb/.2140,vec3(2.2)); }`); };
  mat.customProgramCacheKey = () => 'takim'; mat.mask = mask; return mat;
}
