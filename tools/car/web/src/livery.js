// Livery: resim degil hesap. Desen derleme aninda secilir (PAT), kenarlar her yakinlikta keskindir.
export const PATTERNS = ['sweep', 'split', 'stripe', 'block', 'fade', 'chevron', 'wave', 'dazzle'];

export const COMMON = /* glsl */`
float aa(float d){ float w = fwidth(d) * .75 + 1e-5; return smoothstep(-w, w, d); }
float line(float d, float hw){ float w = fwidth(d) * .75 + 1e-5; return smoothstep(hw + w, hw - w, abs(d)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

// 2x2 dimi karbon: donus = (parlaklik, egim)
export const TWILL = /* glsl */`
vec3 twill(vec3 p, vec3 n){
  vec3 a = abs(n); vec2 q = a.y > a.x && a.y > a.z ? p.xz : (a.z > a.x ? p.xy : p.zy);
  q *= 175.; float fw = max(fwidth(q.x), fwidth(q.y)); float fade = 1. - smoothstep(.28, .85, fw);
  vec2 c = floor(q); vec2 f = fract(q) - .5; float over = mod(c.x - c.y, 4.) < 1.5 ? 1. : 0.; float t = over > .5 ? f.x : f.y;
  return vec3(mix(.5, over * .55 + .25 * (1. - 4. * t * t) + .1, fade), (over > .5 ? vec2(t, 0.) : vec2(0., t)) * fade);
}
`;

export const LIVERY = /* glsl */`
// p: x ileri, y yukari, z yana. zone: 0 govde 1 taban 2 yan kutu 3 on kanat 4 arka kanat 5 motor kapagi 6 susp 7 kapak 8 halo 9 ayna
// w: (birincil, ikincil, vurgu, karbon)
vec4 mixw(vec4 a, vec4 b, float t){ return mix(a, b, clamp(t, 0., 1.)); }
vec4 livery(vec3 p, vec3 n, float zone){
  const vec4 P = vec4(1,0,0,0), S = vec4(0,1,0,0), A = vec4(0,0,1,0), K = vec4(0,0,0,1);
  float az = abs(p.z), x = p.x, y = p.y; const int pat = PAT; vec4 w = P;
  bool body = zone < .5 || (zone > 1.5 && zone < 2.5) || (zone > 4.6 && zone < 5.5);
  if (body) {
    
#if PAT == 0
    {            // sweep: alttan kalkan kavis
      float h = .30 + .36 * smoothstep(1.9, -.2, x) + .42 * smoothstep(-.1, -1.7, x) - .9 * pow(max(0., x - 1.2) / 1.5, 1.5) - .30 * az * step(1.2, x);
      if (zone > 1.5 && zone < 2.5) h = .30 + .62 * smoothstep(.66, .40, x + (y - .6) * .6); float d = h - y; w = mixw(w, S, aa(d)); w = mixw(w, A, line(d - .012, .016));
    }
#elif PAT == 1
    {     // split: on birincil, arka ikincil, egik dikis
      float d = -.42 + (y - .55) * .95 - x; w = mixw(w, S, aa(d)); w = mixw(w, A, line(d + .035, .022));
      float d2 = x - 2.18 - .25 * az; w = mixw(w, S, aa(d2)); w = mixw(w, A, line(d2 + .03, .014));
    }
#elif PAT == 2
    {     // stripe: burundan yuzgece iki serit
      float e = mix(.052, .10, smoothstep(2.4, .9, x)); float d = az - e;
      float top = zone > 1.5 && zone < 2.5 ? 0. : 1.;
      w = mixw(w, S, top * aa(-d)); w = mixw(w, A, top * line(d - .016, .008));
      float b = y - mix(.40, .30, smoothstep(.8, -1.5, x)) ; w = mixw(w, S, aa(-(b - .02 * sin(x * 2.)))); w = mixw(w, A, line(b - .02 * sin(x * 2.) - .012, .010));
    }
#elif PAT == 3
    {     // block: buyuk duz alanlar
      float d = max(x - .95, -.15 - x) ; w = mixw(w, S, aa(-(d - (y - .5) * .0)) * step(.5, abs(zone - 5.)) );
      d = x + .15 - (y - .5) * .55; w = zone > 1.5 ? mixw(P, S, aa(d)) : mixw(P, S, aa(min(d, 1.02 + (y - .5) * .55 - x)));
      w = mixw(w, A, zone > 1.5 ? line(d + .045, .030) : max(line(d + .045, .030), line(1.02 + (y - .5) * .55 - x + .045, .030)));
      float t = x - 2.30; w = mixw(w, A, aa(t));
    }
#elif PAT == 4
    {     // fade: noktali gecis
      float g = smoothstep(.75, -1.25, x + (y - .5) * .35); vec2 q = vec2(x, y + az * .55) * 26.; q.x += .5 * mod(floor(q.y), 2.);
      vec2 f = fract(q) - .5; float r = g * .78; float dd = r - length(f); w = mixw(w, S, aa(dd) * step(.03, g)); w = mixw(w, S, smoothstep(.86, 1., g));
      float d = x - 2.22 - .3 * az; w = mixw(w, A, aa(d)); float l = y - .60 - .10 * smoothstep(1., -.6, x); w = mixw(w, A, line(l, .006) * step(zone, .5));
    }
#elif PAT == 5
    {     // chevron: one bakan uc ok
      float u = x + abs(y - .50) * .95 + (zone < .5 ? az * 1.0 : 0.);
      float d = -.30 - u; w = mixw(w, S, aa(d)); w = mixw(w, A, line(d + .075, .035)); w = mixw(w, S, line(d + .19, .028)); w = mixw(w, S, line(d + .275, .016));
      float d2 = x - 2.05 + az * 1.1; w = mixw(w, S, aa(d2)); w = mixw(w, A, line(d2 + .05, .020));
    }
#elif PAT == 6
    {     // wave
      float h = .47 + .11 * sin(x * 2.3 + .4) + .18 * smoothstep(.4, -1.6, x); float d = h - y; w = mixw(w, S, aa(d));
      w = mixw(w, A, line(d - .035 - .02 * sin(x * 2.3), .020)); w = mixw(w, S, line(d + .045, .010));
    }
#else
    {                   // dazzle: kirik ucgenler
      vec2 q = vec2(x * 2.1 + y * 1.2, y * 3.2 - x * .7 + az); vec2 c = floor(q), f = fract(q); float k = hash(c); float d = (k > .5 ? f.x - f.y : f.x + f.y - 1.);
      float s = aa(d) * step(.25, k); w = mixw(w, S, s * smoothstep(1.7, 1.2, x)); w = mixw(w, A, step(.86, hash(c + 7.)) * (1. - aa(d)) * smoothstep(1.2, .8, x));
    }
#endif
    // yan kutunun alti ve govde tabani ciplak karbon
    if (zone > 1.5 && zone < 2.5) {
      float cb = mix(.300, .215, smoothstep(.5, -.9, x)) + .07 * smoothstep(.45, .75, x); float under = aa(cb - y); under = max(under, aa(-n.y - .62) * step(y, .56));
      w = mixw(w, K, under); 
    } else if (zone < .5) {
      float cb = mix(.10, .335, smoothstep(1.15, .85, x) ) - .4 * smoothstep(1.6, 2.4, x); w = mixw(w, K, aa(cb - y) * step(x, 1.3)); w = mixw(w, K, aa(-n.y - .80) );
    } else if (zone > 4.6) { w = mixw(w, K, aa(-1.52 - x - (y - .4) * .5) * step(y, .56)); }
  } else if (zone < 1.5) { w = P; }
  else if (zone < 3.3) { w = pat == 0 || pat == 5 ? P : S; float lip = p.y - .06; w = mixw(w, A, aa(p.y - .235 + (2.3 - x) * .0) * step(.7, az) * (pat == 3 ? 1. : 0.)); w = mixw(w, A, line(x - 2.36 + (y - .15) * .7, .014) * step(.74, az)); }
  else if (zone < 3.8) { w = pat == 2 || pat == 3 || pat == 4 ? P : S; float d = az - .66; w = mixw(w, A, aa(d)); }
  else if (zone < 4.3) { w = pat == 0 || pat == 1 || pat == 5 ? S : P; if (az > .47) { w = pat == 1 ? S : P; float d = y - .905 - (x + 1.95) * .25; w = mixw(w, A, aa(d)); w = mixw(w, S, line(d + .035, .012)); w = mixw(w, K, aa(.565 - y)); } }
  else if (zone < 4.8) { w = pat == 0 || pat == 3 || pat == 5 ? P : (pat == 1 ? S : P); }
  else if (zone < 6.5) { w = P; }
  else if (zone < 7.5) { w = pat == 1 || pat == 4 ? S : P; }
  else if (zone < 8.5) { w = K; }
  else { w = pat == 2 || pat == 5 ? A : (pat == 0 ? A : S); }
  return w;
}
// panel dikisleri: ince koyu cizgiler
float seams(vec3 p, float zone){
  float s = 0., az = abs(p.z);
  if (zone < .5) { s = max(s, line(p.x - 1.33 - .02 * az, .0022)); s = max(s, line(p.x - 2.40, .0018)); }
  else if (zone > 4.6 && zone < 5.5) { s = max(s, line(p.x + .235 + (p.y - .8) * .25, .0022)); s = max(s, line(p.x + 1.32, .0020) * step(p.y, .74)); }
  else if (zone > 1.5 && zone < 2.5) { s = max(s, line(p.x - .36 + (p.y - .6) * .3, .0020) * step(.36, az)); s = max(s, line(p.x + .98, .0020)); }
  return s;
}
`;

