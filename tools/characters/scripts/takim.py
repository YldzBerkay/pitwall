"""Team wear out of the two jackets of the character system: python3 takim.py KAYNAK_PARCA [varsity ceket] [erkek kiz]
Their pictures are read, what was dyed in one colour becomes the mask of the team's colours, and the marks of the app they were made for (film reel, the star on the headphones) are taken off. Written: ../parca/kiyafet_<name>_<body> (points as they were, relief without those marks) and ../parca/renk_<name>_takim_<body>."""
import os, sys, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H]
import giysi as g, parca, part_pack as pp, rig
from giysi import step, line, dash, COAL, PAPER, INK, Brush, Masked, badge, patch, text
from hava import air, sm, mix, unit
from oku import read
from PIL import Image
from scipy import ndimage

lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055); by = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8)


def clean(m, n=2): return ndimage.gaussian_filter(ndimage.binary_opening(ndimage.binary_closing(m, iterations=n), iterations=n).astype(np.float32), .7)
def large(a): return np.stack([np.asarray(Image.fromarray(a[..., i]).resize((g.SIZE, g.SIZE), Image.BILINEAR)) for i in range(a.shape[-1])], -1)
def small(a, k): return np.stack([np.asarray(Image.fromarray(a[..., i].astype(np.float32)).resize((k, k), Image.BOX)) for i in range(a.shape[-1])], -1)


def work(src, name, b):
    s = air(b); s.belt = s.waist - .072 * s.size; k = s.size / 1.111; A = s.A; h, a, pic = read(f"{src}/kiyafet_{name}_{b}.bin"); raw = read(f"{src}/kiyafet_{name}_{b}.bin", False)[2]; col = {v: large(read(f"{src}/renk_{name}_{v}_{b}.bin")[2]["map"].astype(np.float32) / 255) for v in (("orijinal", "kirmizi", "lacivert_bej_kargo") if name == "varsity" else ("orijinal", "haki", "bordo"))}
    P = a["P"] / 32767 * pp.SCALE; P = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1); N = a["N"] / 127; N = np.stack([N[:, 0], -N[:, 2], N[:, 1]], 1); I = a["I"].astype(int); G = a["G"].ravel(); U = a["U"] / 65535; arms = np.array([any(q_ in x["name"] for q_ in ("UpperArm", "LowerArm", "Hand")) for x in parca.skeleton(b)["bones"]]); sleeve = (np.where(arms[a["J"].astype(int)], a["W"], 0) / 255.).sum(1); R = g.raster(dict(u=np.stack([U[I][..., 0], 1 - U[I][..., 1]], -1).reshape(-1, 2), t=I, x=np.c_[P, N[:, 1], sleeve], v=P, c=G, k=np.zeros(len(P), int))); on = R["on"]; C = R["C"]; X = R["X"]; x, y, z, ny, sleeve = (X[..., i] for i in range(5)); near = R["near"]; ref = col["orijinal"]; warm = col["kirmizi" if name == "varsity" else "bordo"]
    jacket = C == 0; soft_ = lambda m, w=.7: ndimage.gaussian_filter(m[near[0], near[1]].astype(np.float32), w); clean = lambda m, n=2: soft_(ndimage.binary_opening(ndimage.binary_closing(m[near[0], near[1]], iterations=n), iterations=n)); dyed = clean((warm[..., 0] - np.maximum(warm[..., 1], warm[..., 2]) > .20) & (np.abs(warm - ref).sum(-1) > .16)); light = ref.min(-1) > .60; q = np.abs(x); al = s.along(np.stack([q, y, z], -1)); B = Brush(R); B.fix = lin(col["orijinal" if name == "varsity" else "bordo"]).astype(np.float32); B.P[:] = 0; front = ny < 0; out_ = lambda i: np.where(on, i, 0)
    if name == "varsity": spot = jacket & (ref.min(-1) > .60) & front & (q > .03) & (q < .13 * k) & (x > 0) & (np.abs(z - A["z"] + .06 * k) < .06 * k) & (dyed < .5) & (al < .06)
    else: spot = jacket & (warm[..., 0] > .62) & (warm[..., 0] - warm[..., 2] > .16) & (dyed < .5) & front & (x > .060 * k) & (x < .125 * k) & (z < A["z"] - .008 * k) & (z > A["z"] - .09 * k)
    c = np.median(np.stack([x, y, z], -1)[spot], 0); r = float(np.clip(np.percentile(np.linalg.norm(np.stack([x, y, z], -1)[spot] - c, axis=1), 96) * 1.06, .0165 * k, .049 * k)); near_ = jacket & (np.linalg.norm(np.stack([x, y, z], -1) - c, axis=-1) < r * 1.10) & front; dyed = np.maximum(dyed, near_ * 1.); print("ARMA", name, b, c.round(3), "yaricap mm", round(r * 1e3, 1))
    tone = lin(warm).max(-1); mid = np.median(tone[(dyed > .9) & jacket]); B.dye(dyed, "P"); B.tone = np.where((dyed > .02) & ~near_, np.clip(tone / mid, .55, 1.5), 1).astype(np.float32)
    # trousers dark, whatever they were; shoes dark with a light sole
    pants = C == 1; f = lin(np.array(COAL)); lum = lin(ref).mean(-1); m0 = np.median(lum[pants & on]) if (pants & on).any() else 1; B.fix = np.where(pants[..., None], f * np.clip(lum / m0, .6, 1.6)[..., None], B.fix); shoe = C == 2; upper = shoe & (z > .030 * k); B.fix = np.where(upper[..., None], np.where(lum > .25, .035 + .05 * lum, lum * .5)[..., None] * np.array([1, 1, 1.06]), B.fix); B.fix = np.where((shoe & ~upper)[..., None], np.minimum(lum[..., None] * .9, .60) * np.array([1, 1, 1.]), B.fix)
    normal = large(pic["normal"].astype(np.float32) / 255 * 2 - 1); flat = near_ * 1.
    if name == "varsity":
        bright = jacket & (warm.min(-1) > .50) & (dyed < .5); cuff = bright & (al > A["cuff"] - .060 * k) & (q > .15); hem = bright & (z < s.belt + .05 * k) & (q < .17 * k); stripe = clean(cuff | hem, 1); body_ = bright & ~(cuff | hem) & (q > .105 * k) & (z < A["z"] + .04 * k); body_ = soft_(ndimage.binary_dilation(body_, iterations=5) & (dyed < .5) & jacket & (ref.min(-1) > .25) & ~(cuff | hem)); lum2 = lin(ref).mean(-1); m2 = np.median(lum2[body_ > .9]); B.dye(body_, "S"); B.tone = np.where(body_ > .02, np.clip(lum2 / m2, .75, 1.2), B.tone); B.dye(stripe, "A")
        # the star on the headphones: everything on the shells becomes as dark as the shells
        cups = jacket & (z > s.nz - .06 * k) & (z < s.nz + .09 * k) & (y < s.ny - .02) & (q > .012) & (dyed < .5) & (q < .17 * k); star = cups & (ref.min(-1) > .22); star = ndimage.binary_dilation(star, iterations=11) & cups; B.fix = np.where(star[..., None], lin(np.array([.115, .115, .125])), B.fix); B.tone = np.where(star, 1, B.tone); flat = np.maximum(flat, star * 1.)
    else:
        gold = jacket & (warm[..., 0] > .62) & (warm[..., 0] - warm[..., 2] > .16) & (dyed < .5); arm_ = jacket & (sleeve > .5) & (al < A["cuff"] - .075 * k); sewn = ndimage.binary_dilation(gold & arm_, iterations=7) & arm_; dyed = np.maximum(dyed, soft_(sewn)); B.dye(soft_(sewn), "P"); B.tone = np.where(sewn, 1, B.tone); flat = np.maximum(flat, sewn * 1.); gold &= ~arm_      # an old badge on the sleeve goes
        trim = soft_(gold & ~near_, .6); B.dye(trim, "A"); m2 = np.median(lin(warm).max(-1)[trim > .8]); B.tone = np.where(trim > .3, np.clip(lin(warm).max(-1) / m2, .7, 1.2), B.tone)
        # shoulders in the second colour, a line of the third under them
        over = sm((sleeve - .25) / .5); edge = ((z - (A["z"] - .078 * k)) + .16 * np.maximum(A["x"] - q, 0)) * (1 - over) + (.090 * k - al) * over; w = dyed * step(edge, .0009); w = np.where((edge > -.02), w, 0); collar_ = np.zeros(on.shape, bool); B.dye(w * (jacket * 1.), "S"); ln = line(edge, .0017) * dyed * ~collar_ * jacket; B.dye(ln, "A"); B.H += .0006 * np.exp(-(edge / .004) ** 2) * dyed * ~collar_ - .0010 * line(edge + .0030, .0008) * dyed * ~collar_
        ink, _ = text("PIT WALL", -x, z - A["z"] + .146 * k, .026 * k); f = jacket & (ny > .3) & (sleeve < .3); B.dye(ink * f * dyed, "S"); B.H += .0004 * ink * f
    u, v = (x - c[0]) / np.sqrt(max(.75, np.abs(np.median(N[(np.linalg.norm(P - c, axis=1) < .02)][:, 1])))), z - c[2]; badge(Masked(B, near_), u, v, r)
    # relief: what was there, without the old marks, and the new ones
    PP = R["P"]
    def slope(ax): same = on & np.roll(on, 1, ax) & np.roll(on, -1, ax); dp = np.linalg.norm(np.roll(PP, -1, ax) - np.roll(PP, 1, ax), axis=-1); same &= dp < .006; return np.where(same, np.clip((np.roll(B.H, -1, ax) - np.roll(B.H, 1, ax)) / np.maximum(dp, 3e-4), -.8, .8), 0)
    fl = ndimage.gaussian_filter(flat, 2.0)[..., None]; n = normal; soft = np.stack([ndimage.gaussian_filter(n[..., i], 16) for i in range(3)], -1); n = n * (1 - fl) + soft * fl; zz = np.maximum(n[..., 2], .25); n = unit(np.stack([n[..., 0] / zz - slope(1), n[..., 1] / zz + slope(0), np.ones_like(zz)], -1)); fill = lambda a_: a_[near[0], near[1]]
    team = np.clip(B.P + B.S + B.A, 0, 1)[..., None]; colour = np.clip(B.fix, 0, 1) * (1 - .5 * B.dark[..., None]) * (1 - team) + .2140 * (B.tone * (1 - .4 * B.dark))[..., None] * team; mask = np.stack([B.P, B.S, B.A], -1); arrays = {q_: (v_.astype(np.uint16) if q_ == "I" else v_.astype(dict(P=np.int16, N=np.int8, J=np.uint8, W=np.uint8, U=np.uint16, B=np.uint8, G=np.uint8)[q_])) for q_, v_ in a.items()}; head = {q_: v_ for q_, v_ in h.items() if q_ not in ("a", "i")}
    parca.save(f"kiyafet_{name}_{b}", arrays, dict(normal=parca.webp(by(unit(small(fill(n), g.SIZE // 2)) * .5 + .5), 87), orm=raw["orm"]), **head); parca.save(f"renk_{name}_takim_{b}", {}, dict(map=parca.webp(by(srgb(small(fill(colour), g.SIZE // 2))), 86), mask=g.flat(by(small(fill(mask), g.SIZE // 2)))), kind="colour")


def cap(src, hair, b):
    """the cap in the team's colours: crown primary, peak secondary, a round badge in front"""
    f = f"aks_sapka_{hair}_{b}"; h, a, pic = read(f"{src}/{f}.bin"); raw = read(f"{src}/{f}.bin", False)[2]; P = a["AP"] / 32767 * pp.SCALE; P = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1); I = a["AI"].astype(int); U = a["AU"] / 65535; g.SIZE = 1024; R = g.raster(dict(u=np.stack([U[I][..., 0], 1 - U[I][..., 1]], -1).reshape(-1, 2), t=I, x=P, v=P, c=np.zeros(len(I), int), k=np.zeros(len(P), int))); on, near, X = R["on"], R["near"], R["X"]; x, y, z = (X[..., i] for i in range(3)); im = large(pic["map"].astype(np.float32) / 255); top = P[:, 2].max(); front = P[(np.abs(P[:, 0]) < .012) & (P[:, 2] > top - .075)][:, 1].min(); low = P[:, 2].min(); lum = lin(im).mean(-1); peak = (y < front - .004) | ((y < front + .02) & (z < top - .118)); thread = im[..., 0] > .42; B = Brush(R); B.dye(ndimage.gaussian_filter((peak & on).astype(np.float32), .7), "S"); m0 = np.median(lum[on & ~thread]); B.tone = np.clip(lum / m0, .5, 1.5).astype(np.float32); B.plain(ndimage.gaussian_filter((thread & on).astype(np.float32), .5), PAPER)
    cz = top - .060; f_ = on & (y < front + .03) & ~peak & (np.abs(x) < .04) & (np.abs(z - cz) < .04); badge(Masked(B, f_), x, (z - cz) * 1.06, .0225); fill = lambda q: q[near[0], near[1]]; team = np.clip(B.P + B.S + B.A, 0, 1)[..., None]; colour = np.clip(lin(B.fix), 0, 1) * (1 - team) + .2140 * B.tone[..., None] * team; mask = np.stack([B.P, B.S, B.A], -1); kind = dict(P=np.int16, N=np.int8, J=np.uint8, W=np.uint8, U=np.uint16, C=np.uint8, M=np.uint8); arrays = {q: x_.astype(np.uint16 if q in ("I", "SI", "AI") else kind[q[-1]]) for q, x_ in a.items() if q != "EAR"} | ({"EAR": a["EAR"].astype(np.int16)} if "EAR" in a else {}); k = pic["map"].shape[0]; k = min(k, 512); parca.save(f, arrays, dict(map=parca.webp(by(srgb(small(fill(colour), k))), 84), normal=raw["normal"], mask=g.flat(by(small(fill(mask), k)))), **{q: v for q, v in h.items() if q not in ("a", "i")}); g.SIZE = 2048


if __name__ == "__main__":
    if "sapka" in sys.argv: [cap(sys.argv[1], h, b) for h in parca.HAIRS for b in ("erkek", "kiz")]; sys.exit()
    src = sys.argv[1]; names = [x for x in sys.argv[2:] if x in ("varsity", "ceket")] or ["varsity", "ceket"]; bodies = [x for x in sys.argv[2:] if x in ("erkek", "kiz")] or ["erkek", "kiz"]; [work(src, n, b) for n in names for b in bodies]
