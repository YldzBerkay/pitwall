// How skin, cloth, hair and things look under any light of the scene: standard materials with a few lines of our own. Programs are shared by everybody (customProgramCacheKey), numbers belong to one person.
import * as THREE from 'three';

const STD = (more) => new THREE.MeshStandardMaterial({ metalness: 0, envMapIntensity: 0.9, ...more });
const v3 = (a) => new THREE.Vector3(...a);
/** real cloth is never as light as paper nor as dark as a hole */
const dye = (hex) => { const c = new THREE.Color(hex); const f = (x) => 0.012 + x * 0.80; return new THREE.Vector3(f(c.r), f(c.g), f(c.b)); };
export function colours() { const u = { teamP: { value: dye('#3a4252') }, teamS: { value: dye('#e9e9e6') }, teamA: { value: dye('#e9e9e6') } }; return { u, set({ primary, secondary, accent } = {}) { if (primary) u.teamP.value.copy(dye(primary)); if (secondary) u.teamS.value.copy(dye(secondary)); if (accent) u.teamA.value.copy(dye(accent)); } }; }

export function CLOTH({ map, mask, normal, kit }) {
  const m = STD({ map, normalMap: normal, roughness: 0.86 }); map.anisotropy = 4; const u = { teamMask: { value: mask }, ...kit.u };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.fragmentShader = `uniform sampler2D teamMask; uniform vec3 teamP, teamS, teamA;\n${s.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 m=texture2D(teamMask,vMapUv).rgb; float all=m.r+m.g+m.b; if(all>1.) m/=all; diffuseColor.rgb=diffuseColor.rgb*clamp(1.-all,0.,1.)+(teamP*m.r+teamS*m.g+teamA*m.b)*min(diffuseColor.rgb/.2140,vec3(2.2)); }`); };
  m.customProgramCacheKey = () => 'pw-cloth'; return m;
}

export function HAIR({ lum, normal, dye: d, ref }) {
  const m = STD({ map: lum, normalMap: normal, roughness: 0.58, envMapIntensity: 0.55, side: THREE.DoubleSide }); const u = { dyeC: { value: v3(d.c) }, dyeK: { value: new THREE.Vector2(d.k, ref) } };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.fragmentShader = `uniform vec3 dyeC; uniform vec2 dyeK;\n${s.fragmentShader}`.replace('#include <map_fragment>', `
      { float f=clamp(1.+(texture2D(map,vMapUv).r/dyeK.y-1.)*dyeK.x,.30,2.2), top=max(.96/max(dyeC.r,max(dyeC.g,dyeC.b))-1.,.001); if(f>1.) f=min(f,1.+top*(1.-exp(-(f-1.)/top))); diffuseColor.rgb=pow((dyeC*f+.055)/1.055,vec3(2.4)); }`); };
  m.customProgramCacheKey = () => 'pw-hair'; return m;
}

export function THING(kit) {
  const m = STD({ vertexColors: false, roughness: 1, side: THREE.DoubleSide }); const u = kit.u;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = `attribute vec4 color, team; varying vec4 vThing, vTeam;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vThing=color; vTeam=team;'); s.fragmentShader = `uniform vec3 teamP, teamS, teamA; varying vec4 vThing, vTeam;\n${s.fragmentShader}`.replace('#include <map_fragment>', 'diffuseColor.rgb=vThing.rgb*clamp(1.-vTeam.r-vTeam.g-vTeam.b,0.,1.)+teamP*vTeam.r+teamS*vTeam.g+teamA*vTeam.b;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vThing.a,.18,1.);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vThing.rgb*vTeam.a;'); };
  m.customProgramCacheKey = () => 'pw-thing'; return m;
}

/** marks: xy the place in the eye (in radii), z: on an eye, w: how far above the line between the lips (in thicknesses of that line). face: x upper lid, y lower lid, z mouth */
export function SKIN({ map, normal, eyes, eye, deep, beard, buzz, rx, lids }) {
  map.anisotropy = 4; eyes.anisotropy = 2; const m = STD({ map, normalMap: normal, roughness: 0.60, envMapIntensity: 0.85 }); const hairy = !!(beard || buzz); const Z = eye.toFixed(3);
  const u = { gaze: { value: new THREE.Vector2() }, face: { value: new THREE.Vector4() }, eyes: { value: eyes }, deep: { value: deep }, lipR: { value: rx / 2 }, lidA: { value: v3(lids[0]) }, lidB: { value: v3(lids[1]) } }; if (hairy) Object.assign(u, { beardC: { value: v3(beard?.c || [0, 0, 0]) }, beardK: { value: new THREE.Vector3(beard?.a || 0, beard?.grain || 0, (beard?.thick || 0) > 0.001 ? 1 : 0) }, buzzC: { value: v3(buzz || [0, 0, 0]) } });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = `attribute vec4 marks; varying vec4 vMarks; varying vec3 vRest; ${hairy ? 'attribute vec2 hairs; varying vec2 vHairs;' : ''}\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\n vMarks=marks; vRest=position; ${hairy ? 'vHairs=hairs;' : ''}`);
    s.fragmentShader = `uniform vec2 gaze; uniform vec4 face; uniform float deep, lipR; uniform sampler2D eyes; uniform vec3 lidA, lidB; varying vec4 vMarks; varying vec3 vRest; float wet, dull, bite;
    ${hairy ? `uniform vec3 beardC, beardK, buzzC; varying vec2 vHairs;
    float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
    float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
    void grow(inout vec3 skin, float area, vec3 c, vec3 k, float mid, float wide){ if(area<.01) return; float w=area+((mid-.5)*.34+(wide-.5)*.16)*(1.-area); float edge=smoothstep(.22,mix(.95,.52,k.z),w); float dots=mix(1.,smoothstep(.34,.62,mid),k.y); skin=mix(skin,c*(.80+.75*mid*mid),clamp(k.x*edge*dots,0.,.97)); dull=max(dull,edge*k.z); }` : ''}
    ${s.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
      wet=0.; dull=0.; bite=0.; vec2 at_=vMarks.xy; float on_=vMarks.z; vec4 fine_=vec4(dFdx(at_),dFdy(at_))*vec4(.25,-.5,.25,-.5)/${Z}; float px_=min(fwidth(at_.y),.4); float V_=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
      vec3 bright_=(V_-(V_-diffuseColor.rgb)*(1.-.08*deep))*(1.+.38*deep); float r_=length(at_);
      float bare_=on_>.995?1.-clamp((1.12-r_)/.14,0.,1.):1.; diffuseColor.rgb=mix(diffuseColor.rgb,bright_,bare_);
      if(on_>.995 && r_<2.0){ if(r_<1.1){ float k=1.-smoothstep(.94,1.08,r_); vec2 e=at_-gaze*(1.-smoothstep(.30,1.02,r_)); vec2 q=vec2((e.x/${Z}+1.)*.25+(vRest.x>0.?0.:.5),(1.-e.y/${Z})*.5); diffuseColor.rgb=mix(diffuseColor.rgb,textureGrad(eyes,q,fine_.xy,fine_.zw).rgb,k); wet=k; }
        /* lids: the upper one falls to the lower one, which rises a little with a smile */
        float shut=face.x, low=face.y, ea=at_.x*(vRest.x>0.?1.:-1.), eb=at_.y, e2=ea*ea, rnd_=sqrt(max(0.,1.-e2)), rise_=-(1.06-.60*low)*rnd_, ln=max(mix(1.45-.55*e2,-1.15+.20*ea+.42*e2,shut),rise_-9.*step(low,.02)-.10), upv=eb-ln, over=e2/1.55+pow(abs(eb)/1.75,2.), in_=1.-smoothstep(.86,1.05,over);
        float al=smoothstep(-.02-.5*px_,.03+.5*px_,upv)*in_*step(.015,shut), dn=rise_-eb, bl=smoothstep(-.02-.5*px_,.03+.5*px_,dn)*(1.-smoothstep(1.60,2.20,e2+eb*eb))*(1.-smoothstep(1.02,1.40,e2))*smoothstep(0.,.06,low)*step(-1.75,eb);
        if(max(al,bl)>.01){ vec3 A_=lidA*(1.+.38*deep), B_=lidB*(1.+.38*deep); float wide=max(.17,1.1*px_), lash=1.-smoothstep(wide,wide+max(.08,.6*px_),upv), fold=.16*(1.-smoothstep(.2,.9,upv)); float rim=(1.-smoothstep(0.,.13+px_,dn))*smoothstep(0.,.35,rnd_)*(1.-shut); diffuseColor.rgb=mix(diffuseColor.rgb,B_*mix(vec3(1.),vec3(.78,.66,.62),rim),bl*.92); diffuseColor.rgb=mix(diffuseColor.rgb,mix(mix(A_,A_*vec3(.45,.30,.28),fold),vec3(.020,.012,.010),lash),al); wet*=1.-max(al,bl); } }
      ${hairy ? 'if(max(vHairs.x,vHairs.y)>.01){ vec3 q=vRest*vec3(1.,.55,1.); float mid=vn(q*1900.)*.55+vn(q*900.)*.45, wide=vn(vRest*90.); grow(diffuseColor.rgb,vHairs.x,beardC,beardK,mid,wide); grow(diffuseColor.rgb,vHairs.y,buzzC,vec3(.96,.10,.8),mid,wide); }' : ''}
      /* the open mouth: what lies between the two edges of the line of the lips */
      { float f=vMarks.w, mx=vRest.x/lipR, pf=fwidth(f)+.02; if(face.z>.02 && abs(f)<1.6 && abs(mx)<1.02){ float in_=(1.-smoothstep(1.-pf,1.+pf*.5,abs(f)))*(1.-smoothstep(.86,.97,abs(mx)))*smoothstep(.02,.10,face.z); float v=f*.5+.5, h=max(face.z*sqrt(max(.02,1.-mx*mx)),.05); float teeth=smoothstep(1.-min(.62,.24/h)-.05,1.-min(.62,.24/h)+.03,v)*(1.-smoothstep(.55,.80,abs(mx))); float tongue=smoothstep(.40,.18,v+.30*mx*mx)*smoothstep(.25,.5,h); vec3 c=mix(vec3(.040,.010,.010),vec3(.36,.10,.09),tongue); c=mix(c,vec3(.95,.91,.84)*(.60+.40*smoothstep(1.,.6,v)),teeth); diffuseColor.rgb=mix(diffuseColor.rgb,c,in_); dull=max(dull,in_); bite=teeth*in_; } }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(.20,.18,.15)*bite;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(roughness,.88,dull),.16,wet)+.12*deep*(1.-wet)*(1.-dull);');
  };
  m.customProgramCacheKey = () => `pw-skin${hairy ? ' hair' : ''}`; return { mat: m, u };
}
