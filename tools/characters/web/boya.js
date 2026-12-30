// Colours that are a rule, not a picture, and the names of the parts of a look. A new hair colour is one line here.
/** c: colour in the light (sRGB), k: how much of its own light and dark it keeps (RENDER/scripts/hair_color.py) */
export const DYES = { siyah: { c: [0.135, 0.135, 0.145], k: 1.52 }, koyu_kahve: { c: [0.22, 0.13, 0.08], k: 1.08 }, kestane: { c: [0.4, 0.19, 0.09], k: 0.88 }, sari: { c: [0.82, 0.64, 0.38], k: 0.8 }, kizil: { c: [0.66, 0.24, 0.09], k: 0.8 },
  kumral: { c: [0.31, 0.195, 0.12], k: 0.98 }, acik_kahve: { c: [0.47, 0.30, 0.17], k: 0.86 }, koyu_sari: { c: [0.58, 0.42, 0.24], k: 0.82 }, platin: { c: [0.86, 0.79, 0.66], k: 0.72 }, kir: { c: [0.33, 0.32, 0.32], k: 1.25 }, gri: { c: [0.60, 0.60, 0.61], k: 0.92 } };
/** hair colours that have no brows of their own (the brows are in the skin picture) */
const BROW = { kumral: 'koyu_kahve', acik_kahve: 'kestane', koyu_sari: 'kestane', platin: 'sari', kir: 'koyu_kahve', gri: 'koyu_kahve' };
/** smooth panels turn grey in the light from behind, most of all on black and on the buns (RENDER/scripts/app_look.py) */
const SHINE = { 'topuz siyah': 0.1, 'kakullu_topuz siyah': 0.16, '* siyah': 0.34, topuz: 0.08, kakullu_topuz: 0.2 };
export const shineOf = (hair, colour) => SHINE[`${hair} ${colour}`] ?? SHINE[`* ${colour}`] ?? SHINE[hair] ?? 0.7;
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** the skin under the hair takes a lighter tone of its colour */
export const scalpOf = (c) => { const f = Math.min(1.3, 0.92 / Math.max(...c)); return c.map((x) => +lin(x * f).toFixed(4)); };
/** brown brows are as dark as deep skin: only their outline would show */
export const browOf = (skin, hairColor) => (['skin_08', 'skin_09', 'skin_10'].includes(skin) ? 'siyah' : BROW[hairColor] || hairColor);

/** socks: how high (metres, for each figure), how thick; they are drawn by rule (corap.js). `kisa` in white is the sock that comes with the shoe, `yok` is none at all */
const HIGH = { bilek: { erkek: 0.200, kiz: 0.185 }, kisa: { erkek: 0.265, kiz: 0.247 }, uzun: { erkek: 0.405, kiz: 0.368 }, kulotlu: { erkek: 2, kiz: 2 } };
export const SOCKS = { beyaz: [0.91, 0.92, 0.95], siyah: [0.20, 0.20, 0.215], gri: [0.58, 0.58, 0.60], lacivert: [0.17, 0.23, 0.42], kirmizi: [0.76, 0.24, 0.23], yesil: [0.24, 0.46, 0.33], sari: [0.93, 0.74, 0.32], pembe: [0.93, 0.63, 0.69], mor: [0.52, 0.40, 0.68] };
/** garments that show the legs */
export const LEGS = ['kot'];
/** dresses (scripts/elbise.py): one piece, no other trousers or skirt under them */
export const DRESSES = ['mini', 'saten', 'uzun', 'swing', 'gomlek', 'mod'];
export function socksOf(l) {
  const kind = l.socks || 'kisa'; const colour = l.socksColor || 'beyaz'; if (!footOf(l) || (kind === 'kisa' && colour === 'beyaz' && !l.socksBands && !l.bottom && !DRESSES.includes(l.outfit))) return null; /* the shoes of `kot` have that sock already; under a dress they may have another colour */ if (kind === 'yok') return { none: true }; const c = SOCKS[colour]; const light = c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1 > 0.45;
  return { top: HIGH[kind][l.body], thick: kind === 'kulotlu' ? 0.0012 : 0.0026, c, bands: l.socksBands && kind !== 'kulotlu' && kind !== 'bilek' ? (light ? SOCKS.kirmizi : SOCKS.beyaz) : null };
}

/** Trousers and skirts that go under every jacket (alt.py), and leggings by rule (corap.js). `low`: where the leg begins to show, for each figure; no `low`: long trousers */
export const BOTTOMS = { dar: { denim: true }, duz: { denim: true }, bol: { denim: true }, ispanyol: { denim: true }, sort: { legs: true, denim: true }, pile: { legs: true, skirt: true }, klos: { legs: true, skirt: true }, midi: { legs: true, skirt: true }, kotetek: { legs: true, skirt: true, denim: true }, tayt: { rule: true, low: { erkek: 0.150, kiz: 0.140 } }, kisatayt: { rule: true, legs: true, low: { erkek: 0.300, kiz: 0.275 } } };
const WAIST = { erkek: 0.985, kiz: 0.905 };
/** jackets with a shirt under them: over trousers it hangs down to the hips, into a skirt it is tucked */
const LOOSE = ['kot', 'ceket'];
/** does this look show an ankle or more, so that socks are seen? Only the trousers that came with a jacket cover them */
export const footOf = (l) => !!l.bottom || LEGS.includes(l.outfit) || DRESSES.includes(l.outfit);

/** the body type a figure has unless another one is chosen (beden.js); `atletik` is the body as it was made */
export const FIGURE = { erkek: 'atletik', kiz: 'ince' };
const USUAL = { variant: { kot: 'acik_kot_haki_etek', mini: 'siyah', saten: 'zeytin', uzun: 'bordo', swing: 'kirmizi_puantiye', gomlek: 'mavi_cizgili', mod: 'hardal', tulum: 'takim', sunucu: 'takim', ceket: 'takim', varsity: 'takim' }, hairColor: { kivircik: 'kestane', topuz: 'kizil', dalgali: 'siyah', kakullu_topuz: 'koyu_kahve', kut: 'koyu_kahve', yan_ayrik: 'koyu_kahve' }, tone: { erkek: ['skin_06', 'kahve', 'kestane'], kiz: ['skin_02', 'yesil', 'kizil'] } };

/** of what the server sends for a character (`live`), all that decides how it is dressed */
export const wornOf = (live) => Object.fromEntries(['parts', 'dye', 'shine', 'scalp', 'socks', 'leggings', 'shoesColor', 'tights', 'figure', 'beard', 'buzz'].map((k) => [k, live[k]]));

/** beard: 'golge' (a day), 'kirli' (three days), 'kisa' (short, trimmed), 'cember' (round the mouth), 'biyik' (upper lip) -> what the player draws. a: how dense, soft: how much single hairs show, thick: metres it stands off the skin, only: which part */
const BEARDS = { golge: { a: 0.30, grain: 0.55, thick: 0 }, kirli: { a: 0.62, grain: 0.42, thick: 0.0004 }, kisa: { a: 0.94, grain: 0.10, thick: 0.0024 }, cember: { a: 0.94, grain: 0.10, thick: 0.0022, only: 1 }, biyik: { a: 0.96, grain: 0.08, thick: 0.0026, only: 2 } };
export const BEARD = Object.keys(BEARDS);
export function beardOf(kind, colour, skin) { const b = BEARDS[kind]; const c = DYES[colour].c.map((x) => x * (kind === 'golge' || kind === 'kirli' ? 0.62 : 0.86)); return { ...b, c: c.map((x) => +lin(x).toFixed(4)) }; }

/** {body, figure, outfit, variant, hair, hairColor, face, skin, eye, accessories} -> what the player wears; colours that are left out are the usual ones */
export function partsOf(l) {
  const hair = l.hair === 'sifir' ? 'yan_ayrik' : l.hair; const colour = l.hairColor || USUAL.hairColor[hair]; const [skin, eye, brow] = l.skin ? [l.skin, l.eye, browOf(l.skin, colour)] : USUAL.tone[l.body]; const worn = l.accessories || []; const acc = worn.find((x) => !/gozlu[kg]/.test(x)) || worn[0]; const glasses = worn.find((x) => x !== acc && /gozlu[kg]/.test(x)); const parts = { body: `govde_${l.body}`, face: `yuz_${l.face}_${l.body}`, tone: `ten_${l.body}_${skin}_${brow}`, eyes: `goz_${l.body}_${eye}`, ...(l.beard || l.hair === 'sifir' ? { beard: `sakal_${l.body}` } : {}), outfit: `kiyafet_${l.outfit}_${l.body}`, colour: `renk_${l.outfit}_${l.variant || USUAL.variant[l.outfit]}_${l.body}`, strands: `doku_${hair}_${l.body}` };
  const rigid = /gozlu[kg]/.test(acc || ''); if (acc) parts.acc = rigid ? `aks_${acc}_${l.body}_${l.face}` : `aks_${acc}_${hair}_${l.body}`; if (glasses) parts.glasses = `aks_${glasses}_${l.body}_${l.face}`; if (!acc || rigid) parts.hair = `sac_${hair}_${l.body}`; /* a hat brings the hair as it lies under it */ const dye = DYES[colour]; const socks = l.shoes ? null : socksOf(l); /* with shoes of their own the legs are drawn anew, bare or in tights */ if (l.shoes) Object.assign(parts, { shoes: `ayk_${l.shoes}_${l.body}`, legs: `bacak_${l.body}` }); const b = l.bottom && BOTTOMS[l.bottom]; if (b && !b.rule) Object.assign(parts, { bottom: `alt_${l.bottom}_${l.body}`, weave: `altdoku_${l.bottom}`, bottomColour: `altrenk_${l.bottom}_${l.bottomColor}` }); if (b && !b.skirt && LOOSE.includes(l.outfit)) parts.tail = `alt_kuyruk_${l.body}`; const leggings = b?.rule ? { low: b.low[l.body], top: WAIST[l.body], thick: 0.0042, c: SOCKS[l.bottomColor], bands: SOCKS[l.bottomColor === 'beyaz' ? 'siyah' : 'beyaz'], line: !!l.bottomLine } : null; return { ...(leggings ? { leggings } : {}), ...(l.beard ? { beard: beardOf(l.beard, l.beardColor || colour, skin) } : {}), ...(l.hair === 'sifir' ? { buzz: DYES[colour].c.map((x) => +lin(x * (Math.max(...DYES[colour].c) < 0.25 ? 0.42 : 0.72)).toFixed(4)) } : {}), parts, dye, shine: shineOf(hair, colour), scalp: scalpOf(dye.c), ...(socks ? { socks } : {}), figure: l.figure || FIGURE[l.body], ...(l.shoes ? { shoesColor: l.shoesColor || 'siyah', tights: l.tights || (l.socks === 'kulotlu' ? l.socksColor || 'beyaz' : null) } : {}) };
}
