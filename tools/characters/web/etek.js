// A skirt swings as one bell and follows a leg only by half. Where a leg would come through it, the cloth is pushed out, just far enough: each point stays on the side of the leg where it hangs at rest.
import * as THREE from 'three';

const LOW = -0.05; const HIGH = 0.13; const ROOM = 0.007; // metres from the hem: where the thigh is measured; and the air between leg and cloth

/** middle and radius of a leg at two heights, from the points of the body */
function round(g, low, high) {
  const P = g.attributes.position; const cut = (side, h) => { const X = []; for (let i = 0; i < P.count; i++) { const x = P.getX(i) * 2; const y = P.getY(i) * 2; if (Math.abs(y - h) < 0.018 && x * side > 0 && Math.abs(x) < 0.19) X.push([x, P.getZ(i) * 2]); } const mid = (k) => (Math.min(...X.map((p) => p[k])) + Math.max(...X.map((p) => p[k]))) / 2; const c = [mid(0), mid(1)]; return { at: new THREE.Vector3(c[0] / 2, h / 2, c[1] / 2), r: Math.max(...X.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]))) }; };
  return [1, -1].map((s) => [cut(s, low), cut(s, high)]);
}

/** The same rule for one point, for whoever has to know where the cloth on the thighs is (salon.js lays hands on it): v, where the bones bring point i of the mesh, goes to where the picture shows it. Only the thighs, not what hangs down from the knee */
export function onLap(mesh) {
  const u = mesh.material?.userData?.lap; if (!u) return null; const { skeleton: S, bindMatrix: B, bindMatrixInverse: C, geometry: g } = mesh; const J = g.attributes.skinIndex; const W = g.attributes.skinWeight; const X = g.attributes.position; const M = [0, 1].map((s) => { const b = Math.round(s ? u.bone.value.y : u.bone.value.x); return new THREE.Matrix4().multiplyMatrices(S.bones[b].matrixWorld, S.boneInverses[b]).premultiply(C).multiply(B); }); const legs = M.map((m, s) => { const A = u.thighLow.value[s].clone().applyMatrix4(m); const along = u.thighHigh.value[s].clone().applyMatrix4(m).sub(A); const len = along.length(); return { A, along: along.divideScalar(len), len, wide: u.thighWide.value[s], size: new THREE.Vector3().setFromMatrixColumn(m, 0).length() }; }); const p = new THREE.Vector3(); const a = new THREE.Vector3();
  const step = (lo, hi, x) => { const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
  return (i, v) => { let part = 0; for (let k = 0; k < 4; k++) if (J.getComponent(i, k) === u.bell.value) part += W.getComponent(i, k); const lie = step(0.02, 0.20, part) * (1 - step(u.hip.value - 0.055, u.hip.value + 0.075, X.getY(i))); if (lie <= 0) return v; const s = X.getX(i) > 0 ? 0 : 1; const L = legs[s]; p.fromBufferAttribute(X, i).applyMatrix4(M[s]); a.subVectors(p, L.A); const t = a.dot(L.along) / L.len; a.addScaledVector(L.along, -t * L.len); const far = Math.max(a.length(), 1e-5); const q = Math.min(1.6, Math.max(-0.4, t)); const R = (L.wide.x + (L.wide.y - L.wide.x) * q) * L.size; p.addScaledVector(a, (R + 0.009 + Math.max(far - R, -0.002) / (1 + Math.max(far - R, 0) / 0.017) - far) / far); return v.lerp(p, lie); };
}

/** mat: the garment; body: the body's points; hem: height of the edge in metres; seat: { value: 0 } stands; 2 sits in cloth from scripts/otur_kumas.py, which needs no help; 1 sits without it, then a skirt is laid on the thighs by rule */
export function follow(mat, body, rig, hem, seat = { value: 0 }, gown = false) {
  const knee = rig.head[rig.at.leftLowerLeg].y; const long = hem < knee; const falls = long && gown; /* the skirt of a dress falls over the knee; the separate skirts keep their own rule */ const legs = [...round(body, long ? knee : hem + LOW, long ? knee + 0.16 : hem + HIGH), ...round(body, long ? hem - 0.03 : hem + LOW, long ? knee : hem + HIGH)]; const n = long ? 4 : 2; const left = rig.head[rig.at.leftUpperLeg].x > 0 ? ['left', 'right'] : ['right', 'left']; const u = { thighLow: { value: legs.map((l) => l[0].at) }, thighHigh: { value: legs.map((l) => l[1].at) }, thighWide: { value: legs.map((l) => new THREE.Vector2((l[0].r + ROOM) / 2, (l[1].r + ROOM) / 2)) }, bell: { value: rig.at.skirt }, seat, hip: { value: rig.head[rig.at.leftUpperLeg].y / 2 }, edge: { value: hem / 2 }, bone: { value: new THREE.Vector4(...['UpperLeg', 'LowerLeg'].flatMap((b) => left.map((l) => rig.at[l + b]))) } }; const before = mat.onBeforeCompile; if (gown) mat.userData.lap = u;
  mat.onBeforeCompile = (x, r) => { before?.call(mat, x, r); Object.assign(x.uniforms, u); x.vertexShader = `uniform vec3 thighLow[4], thighHigh[4]; uniform vec4 bone; uniform float bell, seat, hip, edge; uniform vec2 thighWide[4];\n${x.vertexShader}`.replace('#include <skinning_vertex>', `#include <skinning_vertex>
    if(seat>1.5) {} /* the cloth was worked out for the seat: nothing to add */
    else if(seat>.5) { float part=dot(vec4(equal(skinIndex,vec4(bell))),skinWeight); float lie=smoothstep(.02,.20,part)*(1.-smoothstep(hip-.055,hip+.075,position.y));
      if(lie>0.) { vec3 laid[2], turned[2]; float wide=0.; vec3 down=vec3(0.); vec3 over=vec3(0.);
        for(int s=0;s<2;s++) { mat4 M=bindMatrixInverse*getBoneMatrix(bone[s])*bindMatrix; vec3 A=(M*vec4(thighLow[s],1.)).xyz, B=(M*vec4(thighHigh[s],1.)).xyz; vec3 along=(B-A)/length(B-A); vec3 p=(M*vec4(position,1.)).xyz; float t=dot(p-A,along)/length(B-A); vec3 a=p-A; a-=along*dot(a,along); float far=max(length(a),1e-5); float R=mix(thighWide[s].x,thighWide[s].y,clamp(t,-.4,1.6))*length(M[0].xyz);
          laid[s]=p+a/far*(R+${gown ? '.009' : '.004'}+max(far-R,-.002)/(1.+max(far-R,0.)/.017)-far); /* cloth is soft: what stood away from the leg comes down to it, layers keep their order */ turned[s]=mat3(M)*normal; ${falls ? `float e=-dot(p-A,along); if(e>0.) { /* a long skirt goes over the knee and hangs down in front of the shin, behind it what one does not sit on */ vec3 fw=-along; vec3 off=laid[s]-(A+fw*e); vec3 dn=vec3(0.,-1.,0.); dn=normalize(dn-fw*dot(dn,fw)); float rr=max(length(off),.02); float th=min(e/rr,acos(clamp(-fw.y,-1.,1.))); float c=cos(th), n0=sin(th); float vf=dot(off,fw), vd=dot(off,dn); laid[s]=A+off-fw*vf-dn*vd+fw*(vf*c-vd*n0)+dn*(vf*n0+vd*c)+(fw*c+dn*n0)*(e-th*rr); vec3 q=turned[s]; vf=dot(q,fw); vd=dot(q,dn); turned[s]=q-fw*vf-dn*vd+fw*(vf*c-vd*n0)+dn*(vf*n0+vd*c); }` : ''} wide+=R*.5; vec3 u=vec3(0.,1.,0.)-along*along.y; over+=normalize(u)*.5; down+=along*.5; }
        float side=smoothstep(-.060,.060,position.x); vec3 p=mix(laid[1],laid[0],side); float middle=1.-pow(abs(2.*side-1.),3.); vec3 n=normalize(mix(turned[1],turned[0],side)); float axis=(thighHigh[0].z+thighHigh[1].z)*.5; float top=smoothstep(-.012,.012,position.z-axis);
        p-=over*wide*middle*top*(.10+${falls ? '0.' : '.85'}*(1.-smoothstep(edge,edge+.055,position.y))); /* between the thighs the front sinks a little, and its edge falls down like a curtain */
        p+=normalize(down)*(1.-smoothstep(-.02,.02,position.z-axis))*(hip-position.y)*${falls ? '0.' : '1.1'}; /* the back is sat on: it ends under the thighs */
        transformed=mix(transformed,p,lie);
        #if defined(STANDARD) && !defined(FLAT_SHADED)
        vNormal=normalize(mix(vNormal,normalize(normalMatrix*n),lie));
        #endif
      } }
    else { float part=dot(vec4(equal(skinIndex,vec4(bell))),skinWeight); if(part>.02) { float free=smoothstep(.02,.20,part);
      for(int s=0;s<${n};s++) { mat4 M=bindMatrixInverse*getBoneMatrix(bone[s])*bindMatrix; vec3 A=(M*vec4(thighLow[s],1.)).xyz, B=(M*vec4(thighHigh[s],1.)).xyz; float len=length(B-A); vec3 up=(B-A)/len; vec3 with=(M*vec4(position,1.)).xyz;
        float t=dot(transformed-A,up)/len; vec3 a=with-A; a-=up*dot(a,up); vec3 b=transformed-A; b-=up*dot(b,up); float far=max(length(a),1e-5); float R=min(mix(thighWide[s].x,thighWide[s].y,clamp(t,-.4,1.2))*length(M[0].xyz),far*.97); /* the bones bring half metres to metres */
        R=mix(R,far,.55); /* layers and pleats keep their order */ float now=dot(b,a)/far, lack=R-now; lack=.5*(lack+sqrt(lack*lack+4e-6)); /* a point stays on its own side of the leg; soft, so that neighbours follow */
        transformed+=a/far*lack*free*(1.-smoothstep(1.1,${long ? '1.35' : '1.7'},t))${long ? '*(s<2?smoothstep(-.35,-.05,t):1.)' : ''};
        ${falls ? 'if(s<2) { /* below the knee a long skirt hangs straight down from it */ vec3 h=transformed-A; h.y=0.; float f=max(length(h),1e-5), W=R-f; W=.5*(W+sqrt(W*W+4e-6)); transformed+=h/f*W*free*smoothstep(0.,-.15,t); }' : ''} } } }`).replace('#include <project_vertex>', `#include <project_vertex>${long ? '\n if(seat>1.5) gl_Position.z+=.004*gl_Position.w*smoothstep(hip+.0,hip+.02,position.y); /* sitting, the belly folds: the band stays behind the shirt that hangs over it */' : ''}`); };
  mat.customProgramCacheKey = () => `etek ${n} otur${falls ? ' elbise' : gown ? ' kisa elbise' : ''}`; return mat;
}

