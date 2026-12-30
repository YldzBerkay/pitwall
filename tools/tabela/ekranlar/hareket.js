const sakin = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// Sonumlu yay: tur = kac kez sallanir, son = ne cabuk durulur
const yay = (tur, son) => 'linear(' + Array.from({ length: 41 }, (_, i) => { const t = i / 40; return i === 40 ? 1 : +(1 - Math.exp(-son * t) * Math.cos(tur * 2 * Math.PI * t)).toFixed(3); }).join(',') + ')';
const AGIR = yay(1.6, 5), TOK = yay(1.1, 7.5), SERT = 'cubic-bezier(.2,.9,.25,1)', DUS = 'cubic-bezier(.6,0,.95,.5)';
