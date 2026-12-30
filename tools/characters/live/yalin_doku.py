"""Second half of yalin.py: what the light parts look like. Every dot of a new picture asks the full part what is at its place."""
import base64, glob, json, os, sys, tempfile, numpy as np
import body_face, face_types, face_warp, parca, part_pack as pp, rig, yetiskin
from oku import read
from hava import sm, unit
from yalin import P, BODIES, HAIRS, met
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.spatial import cKDTree

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "mobile", "assets", "people"); PRE = "kisi"
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055); by = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8)
webp = lambda a, q: parca.webp(a, q)


def put(name, arrays, pics=None, **head):
    """parca.save, but made elsewhere and put into its place in one step"""
    os.makedirs(OUT, exist_ok=True); t = tempfile.mkdtemp(); was, parca.OUT = parca.OUT, t; parca.save(name, arrays, pics or {}, **head); parca.OUT = was; f = f"{t}/{name}.bin"; to = f"{OUT}/{name}.bin"
    try: os.rename(f, to)
    except OSError: import shutil; shutil.copy(f, to + ".tmp~"); os.rename(to + ".tmp~", to)


class Full:
    """a full part: its points, places in its picture, bones, and the direction its surface has with the folds of its picture"""
    def __init__(s, name, pre=""):
        s.h, s.a, s.pic = read(f"{P}/{name}.bin"); a = s.a; s.v = met(a[pre + "P"]); s.t = a[pre + "I"].astype(int); n = a[pre + "N"] / 127.; s.n = unit(np.stack([n[:, 0], -n[:, 2], n[:, 1]], 1)); s.u = a[pre + "U"] / 65535 if pre + "U" in a else None; s.W = np.zeros((len(s.v), 80)); np.add.at(s.W, (np.arange(len(s.v))[:, None], a[pre + "J"].astype(int)), a[pre + "W"] / 255.)
        c = s.v[s.t]; w = np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1], [1 / 3] * 3, [.6, .2, .2], [.2, .6, .2], [.2, .2, .6]]); s.tree = cKDTree(np.einsum("wk,nkc->nwc", w, c).reshape(-1, 3)); s.each = len(w); s.f = unit(np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0])); s.deep = np.zeros(len(c))
        if "orm" in s.pic and s.u is not None: ao = s.pic["orm"]; m = s.u[s.t].mean(1); s.deep = np.clip(.45 - ao[np.clip((m[:, 1] * ao.shape[0]).astype(int), 0, ao.shape[0] - 1), np.clip((m[:, 0] * ao.shape[1]).astype(int), 0, ao.shape[1] - 1), 0] / 255, 0, .45) / .45      # cloth under other cloth: taken only if nothing else is near

    def near(s, p, n, k=10):
        """closest place on the surface that looks about the same way -> triangle, shares of its corners"""
        i = s.tree.query(p, k, workers=-1)[1] // s.each; best = np.full(len(p), 9.); tri = np.zeros(len(p), int); bar = np.zeros((len(p), 3))
        for q in range(k):
            f = i[:, q]; A, B, C = s.v[s.t[f, 0]], s.v[s.t[f, 1]], s.v[s.t[f, 2]]; e1, e2, r = B - A, C - A, p - A; aa, ab, bb, ra, rb = ((x * y).sum(1) for x, y in ((e1, e1), (e1, e2), (e2, e2), (r, e1), (r, e2))); d = np.maximum(aa * bb - ab * ab, 1e-18); y, z = (bb * ra - ab * rb) / d, (aa * rb - ab * ra) / d; w = np.clip(np.stack([1 - y - z, y, z], 1), 0, 1); w /= w.sum(1, keepdims=True); far = np.linalg.norm(p - (np.stack([A, B, C], 1) * w[..., None]).sum(1), axis=1) + .010 * np.clip(.35 - (s.f[f] * n).sum(1), 0, 1.4) + .009 * s.deep[f]; hit = far < best; best[hit] = far[hit]; tri[hit] = f[hit]; bar[hit] = w[hit]
        return tri, bar

    def mix(s, a, tri, bar): return (a[s.t[tri]] * bar[..., None]).sum(1)
    def look(s, im, tri, bar):
        """the picture im at those places, soft between dots"""
        q = s.mix(s.u, tri, bar); h, w = im.shape[:2]; x, y = np.clip(q[:, 0] * w - .5, 0, w - 1.001), np.clip(q[:, 1] * h - .5, 0, h - 1.001); x0, y0 = x.astype(int), y.astype(int); fx, fy = (x - x0)[:, None], (y - y0)[:, None]; im = im.astype(np.float32); return (im[y0, x0] * (1 - fx) + im[y0, x0 + 1] * fx) * (1 - fy) + (im[y0 + 1, x0] * (1 - fx) + im[y0 + 1, x0 + 1] * fx) * fy

    def way(s, im, tri, bar):
        """direction of the fine surface: folds of the picture, up is green (as Blender writes them)"""
        c, u = s.v[s.t[tri]], s.u[s.t[tri]] * [1, -1]; e1, e2 = c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]; d1, d2 = u[:, 1] - u[:, 0], u[:, 2] - u[:, 0]; r = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]; r = np.where(np.abs(r) < 1e-12, 1e-12, r)[:, None]; T = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / r; B = (e2 * d1[:, :1] - e1 * d2[:, :1]) / r; N = unit(s.mix(s.n, tri, bar)); T = unit(T - N * (T * N).sum(1, keepdims=True)); B = unit(B - N * (B * N).sum(1, keepdims=True)); m = s.look(im, tri, bar) / 127.5 - 1; return unit(T * m[:, :1] + B * m[:, 1:2] + N * np.maximum(m[:, 2:], .15))


class Light:
    """a light part from yalin_blender.py: points that are one place in the room and one in the picture"""
    def __init__(s, keep, name):
        d = np.load(f"{keep}/{name}_az.npz"); t, u = d["t"], d["u"]; key = np.concatenate([t.reshape(-1, 1), np.round(u * 2e4)], 1).astype(np.int64); _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True); i = t.reshape(-1)[first]; s.v, s.n, s.u, s.t = d["v"][i].astype(float), unit(d["n"][i].astype(float)), np.stack([u[first][:, 0], 1 - u[first][:, 1]], 1).astype(float), back.reshape(-1, 3)

    def raster(s, size):
        c = s.u[s.t] * size - .5; im = Image.new("I", (size, size), 0); D = ImageDraw.Draw(im); [D.polygon([tuple(x) for x in q], fill=k + 1, outline=k + 1) for k, q in enumerate(c.tolist())]; k = np.asarray(im).astype(int) - 1; on = k >= 0; y, x = np.nonzero(on); k = k[on]; a, e, g = c[k, 0], c[k, 1], c[k, 2]; p = np.stack([x, y], 1); w = (e - a)[:, 0] * (g - a)[:, 1] - (e - a)[:, 1] * (g - a)[:, 0]; w = np.where(np.abs(w) < 1e-9, 1e-9, w); b1 = ((p - a)[:, 0] * (g - a)[:, 1] - (p - a)[:, 1] * (g - a)[:, 0]) / w; b2 = ((e - a)[:, 0] * (p - a)[:, 1] - (e - a)[:, 1] * (p - a)[:, 0]) / w; bar = np.clip(np.stack([1 - b1 - b2, b1, b2], 1), -.1, 1.1); bar /= bar.sum(1, keepdims=True); s.on, s.k, s.bar, s.size = on, k, bar, size; s.hole = ndimage.distance_transform_edt(~on, return_distances=False, return_indices=True); m = lambda z: (z[s.t[k]] * bar[..., None]).sum(1); s.P, s.N = m(s.v), unit(m(s.n)); return s

    def image(s, z, out=None): o = np.zeros((s.size, s.size, z.shape[1]), np.float32); o[s.on] = z; o = o[s.hole[0], s.hole[1]]; return o if not out or out == s.size else np.stack([np.asarray(Image.fromarray(o[..., i]).resize((out, out), Image.BOX)) for i in range(o.shape[-1])], -1)

    def folds(s, way):
        """directions in the room -> as a picture of this part; red along u, green along v as the browser counts them (downwards)"""
        c, u = s.v[s.t[s.k]], s.u[s.t[s.k]]; e1, e2 = c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]; d1, d2 = u[:, 1] - u[:, 0], u[:, 2] - u[:, 0]; r = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]; r = np.where(np.abs(r) < 1e-12, 1e-12, r)[:, None]; T = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / r; B = (e2 * d1[:, :1] - e1 * d2[:, :1]) / r; N = s.N; T = unit(T - N * (T * N).sum(1, keepdims=True)); B = unit(B - N * (B * N).sum(1, keepdims=True)); z = np.maximum((way * N).sum(1), .12); return unit(np.stack([(way * T).sum(1) / z * .5 * 2, (way * B).sum(1) / z, np.ones(len(z))], 1).clip(-2.2, 2.2))

    def split(s, f, on):
        """cuts every triangle that the line f = 0 passes (where `on`), so that there is a row of points on it"""
        extra = {}; V, N, U = [list(x) for x in (s.v, s.n, s.u)]; T = []
        def cut(a, b):
            k = (min(a, b), max(a, b))
            if k not in extra: q = f[a] / (f[a] - f[b]); extra[k] = len(V); V.append(V[a] + (V[b] - V[a]) * q); N.append(unit(N[a] + (N[b] - N[a]) * q)); U.append(U[a] + (U[b] - U[a]) * q)
            return extra[k]
        for t in s.t.tolist():
            g = [0. if abs(f[i]) < 3e-5 else f[i] for i in t]
            if not all(on[i] for i in t) or min(g) >= 0 or max(g) <= 0: T.append(t); continue
            if 0. in g: i = g.index(0.); a, b, c = t[i], t[(i + 1) % 3], t[(i + 2) % 3]; x = cut(b, c); T += [[a, b, x], [a, x, c]]; continue      # one corner lies on the line already
            side = [x > 0 for x in g]; i = side.index(sum(side) == 1); a, b, c = t[i], t[(i + 1) % 3], t[(i + 2) % 3]; x, y = cut(a, b), cut(a, c); T += [[a, x, y], [x, b, c], [x, c, y]]
        s.v, s.n, s.u, s.t = np.array(V), np.array(N), np.array(U), np.array(T)

    def order(s): o, s.t = parca.order(s.v, s.t); s.v, s.n, s.u = s.v[o], s.n[o], s.u[o]; return o


def skin(keep, b):
    r = parca.skeleton(b); L = body_face.landmarks(b); M = L["mouth"]; c, rx = M["c"], M["rx"]; g = Light(keep, f"govde_{b}"); lip = lambda v: v[:, 2] - (c[2] + .0002 + .0022 * (v[:, 0] / rx) ** 2 + .0090 * (v[:, 0] / rx) ** 4); E = .0011
    for e in (0, -E, E): near = (np.abs(g.v[:, 0]) < rx * 1.02) & (np.abs(lip(g.v)) < .035) & (g.v[:, 1] < c[1] + .030); g.split(lip(g.v) - e, near)
    g.order(); v = g.v; A = r["arm"]; q = np.abs(v * [1, 0, 0]) + v * [0, 1, 1]; hand = (v[:, 2] < next(x for x in r["bones"] if x["name"] == "neck")["head"][2] - .15); al = [(v * [k, 1, 1] - np.array([A["x"], A["y"], A["z"]])) @ rig.arm_axis(1) for k in (1, -1)]; share = {n: (np.where(hand & (v[:, 0] * k > 0), 1., 0.), np.where(hand & (v[:, 0] * k > 0), 1., 0.), a) for n, k, a in zip(("left", "right"), (1, -1), al)}; W = rig.weights(v, r, "body", rig.finger_of(v, r), share)
    D = parca.points(v, g.n, g.t, W, np.stack([g.u[:, 0], 1 - g.u[:, 1]], 1)); a, e = body_face.place(v, L); D["E"] = np.round(np.clip(np.c_[a, e], -3, 3) / 3 * 127).astype(np.int8); f = lip(v); front = (v[:, 1] < c[1] + .040); x = np.abs(v[:, 0]) / rx; D["L"] = np.round(np.clip(np.where(front & (x < 1.05), f / E, np.sign(f) * 9), -9, 9) / 9 * 127).astype(np.int8)                      # how far above the line between the lips, in its own thickness
    # shapes: the seven of body_face.py, and the mouth that opens: the lower jaw turns round the joint in front of the ear, lips part at their line
    S = body_face.shapes(v, b, []); ear = L["ears"]["r"]["a"]; joint = np.array([0, ear[1] + .004, ear[2] - .006]); ang = np.radians(9.); d = v - joint; turned = np.stack([v[:, 0], joint[1] + d[:, 1] * np.cos(ang) - d[:, 2] * np.sin(ang) * -1 * -1, 0 * v[:, 0]], 1); co, si = np.cos(ang), np.sin(ang); y2 = d[:, 1] * co - d[:, 2] * si; z2 = d[:, 1] * si + d[:, 2] * co; turned = np.stack([v[:, 0], joint[1] + y2, joint[2] + z2], 1); drop = turned - v; U_ = L["U"]; tap = np.clip(1 - (x / .93) ** 2, 0, 1) ** .55
    low = sm((c[2] + .10 * U_ - v[:, 2]) / (.30 * U_)); reach = sm((x - .55) / .75); part = np.clip((1 - f / E) / 2, 0, 1); inside = front & (x < 1.02); under = np.where(inside, np.maximum(tap * np.exp(-(np.minimum(f + E, 0) / .05) ** 2), low * .9), low); w = low * .30 * reach * (1 - part) + under * part      # from the upper edge of the line of the lips to the lower one in one slope: what is painted between them has to be a band
    w *= sm((v[:, 2] - (L["chin"] - .060)) / .055) * sm((ear[1] + .012 - v[:, 1]) / .040) * ~hand; up = np.where(front & (f > -E), tap * np.exp(-(np.maximum(f - E, 0) / .011) ** 2) * (x < 1) * (1 - part), 0) * .0022; S["open"] = drop * w[:, None]; S["open"][:, 2] += up; S["open"][:, 0] -= np.sign(v[:, 0]) * .0016 * np.exp(-((x - .85) / .3) ** 2) * np.exp(-(f / .012) ** 2) * front
    moved = np.nonzero(sum(np.abs(q).sum(1) for q in S.values()) > 2e-5)[0]; D["MI"] = moved.astype(np.uint16); big = {}
    for n, s in S.items(): m = float(np.abs(s).max()) + 1e-9; big[n] = m; D[f"M_{n}"] = np.round(pp.yup(s[moved]) / m * 127).astype(np.int8)
    B = beard_at(b, v); D["H"] = np.round(np.stack(B, 1) * 255).astype(np.uint8); nz = next(x for x in r["bones"] if x["name"] == "neck")["head"][2]; low_ = v[g.t].mean(1)[:, 2] < nz + .006; hide = low_ & ~hand[g.t].any(1); o = np.argsort(hide, kind="stable"); D["I"] = D["I"][o]; tall = int((~hide).sum())      # the root of the neck comes last: under a high collar it is not drawn
    F = Full(f"govde_{b}"); R = g.raster(1024); tri, bar = F.near(R.P, R.N); ao = F.look(F.pic["orm"], tri, bar)[:, :1] / 255; nm = R.folds(F.way(F.pic["normal"], tri, bar)); keepb = {k: read(f"{P}/govde_{b}.bin", False)[0]["info"][k] for k in ("skull",)}; put(f"govde_{b}", D, dict(normal=webp(by(R.image(nm, 512) * .5 + .5), 82)), kind="body", unit=body_face.UNIT, big=big, tall=tall, bones=r, info=keepb)
    for f in sorted(glob.glob(f"{P}/ten_{b}_*.bin")):
        n = os.path.basename(f)[:-4]
        if n not in WANT: continue
        h, _, pic = read(f); z = F.look(pic["map"], tri, bar) / 255; shade = np.clip((ao - .25) / .75, 0, 1); z = srgb(lin(z) * (.55 + .45 * shade)); im = R.image(z, 512); put(n, {}, dict(map=webp(by(im), 80)), kind="tone", skin=h["skin"], deep=h["deep"])
    for f in yetiskin.FACES:
        s = body_face.shapes(v, b, [f])[f"yuz_{f}"]; near = np.nonzero(np.abs(s).sum(1) > 1e-6)[0]; m = float(np.abs(s).max()) + 1e-9; lo, hi = np.array([-.24, -.24, L["chin"] - .16]), np.array([.24, .24, L["chin"] + .48]); size = (13, 13, 17); ax = [np.linspace(lo[k], hi[k], size[k]) for k in range(3)]; p = np.stack(np.meshgrid(*ax, indexing="ij"), -1).reshape(-1, 3); d = face_warp.warp(p, L, face_types.params(f, b)) - p; u = float(np.abs(d).max()) + 1e-9; put(f"yuz_{f}_{b}", dict(F=near.astype(np.uint16), D=np.round(pp.yup(s[near]) / m * 32767).astype(np.int16), G=np.round(d / u * 32767).astype(np.int16)), kind="face", big=m, grid=dict(size=size, lo=lo.tolist(), hi=hi.tolist(), unit=u / 32767))
    for f in sorted(glob.glob(f"{P}/goz_{b}_*.bin")): h, _, pic = read(f); n = os.path.basename(f)[:-4]; put(n, {}, dict(eyes=webp(np.asarray(Image.fromarray(pic["eyes"]).resize((256, 128), Image.LANCZOS)), 88)), kind="eyes", eye=h["eye"]) if n in WANT else None


def beard_at(b, v):
    """where hair grows on this head, asked for any points (scripts/yetiskin.py works on the points of the full body)"""
    s = np.load(f"{parca.LIGHT}/govde_{b}_sira.npz"); full = parca.light(f"govde_{b}")["v"][s["o"]].astype(float); a = [q / 255 for q in yetiskin.beard(b)]; d, i = cKDTree(full).query(v, 4); w = 1 / (d + 1e-4) ** 2; w /= w.sum(1, keepdims=True); return [(q[i] * w).sum(1) for q in a]


def garment(keep, name, b):
    F = Full(f"kiyafet_{name}_{b}"); col = read(f"{P}/renk_{name}_takim_{b}.bin")[2]; g = Light(keep, f"kiyafet_{name}_{b}"); g.order(); r = parca.skeleton(b); tri, bar = F.near(g.v, g.n); W = F.mix(F.W, tri, bar)[:, :len(r["bones"])]; D = parca.points(g.v, unit(F.mix(F.n, tri, bar) * .7 + g.n * .3), g.t, W, np.stack([g.u[:, 0], 1 - g.u[:, 1]], 1)); g.n = unit(F.mix(F.n, tri, bar) * .7 + g.n * .3); size = 1536; out = 768; R = g.raster(size); tri, bar = F.near(R.P, R.N, 8); nm = R.folds(F.way(F.pic["normal"], tri, bar)); ao = np.clip((F.look(F.pic["orm"], tri, bar)[:, :1] / 255 - .25) / .75, 0, 1); c = lin(F.look(col["map"], tri, bar) / 255) * (.42 + .58 * ao); m = F.look(col["mask"], tri, bar) / 255
    if name in ("ceket", "varsity"):                                                # in the full pictures some places share their dots with others of another colour: here every place has its own, and what colour belongs where is known
        A = r["arm"]; k = (A["z"] + .04) / 1.111; arms = [i for i, x in enumerate(r["bones"]) if any(q in x["name"] for q in ("UpperArm", "LowerArm", "Hand"))]; w = F.mix(F.W, tri, bar)[:, arms].sum(1); q = np.abs(R.P[:, 0]); al = (np.abs(R.P * [1, 0, 0]) + R.P * [0, 1, 1] - np.array([A["x"], A["y"], A["z"]])) @ rig.arm_axis(1); jacket = F.a["G"].ravel()[tri] == 0; low = R.P[:, 2] < A["z"] - .115 * k; shade = (.42 + .58 * ao)
        sleeve = jacket & (w > .72) & (al > (.099 * k if name == "ceket" else .015)) & (al < A["cuff"] - .085); side = jacket & (w < (.8 if name == "ceket" else .12)) & (low if name == "varsity" else R.P[:, 2] < A["z"] - .096 * k) & (q > .105) & ~sleeve & (R.P[:, 2] > r["leg"]["hip"][2] + .13)
        for where, one in ((sleeve, 0 if name == "ceket" else 1), (side, 0)): wrong = where & (m[:, one] < .85); print("DUZELTME", name, b, one, int(wrong.sum()), "/", int(where.sum())); m[wrong] = np.eye(3)[one]; c[wrong] = .2140 * shade[wrong]
    put(f"kiyafet_{name}_{b}", D, dict(normal=webp(by(R.image(nm, out) * .5 + .5), 80), map=webp(by(srgb(R.image(c, 512))), 80), mask=flat(by(R.image(m, out)))), kind="cloth", cloth=name)


def flat(a):
    import io
    a = (np.round(a / 255 * 7) / 7 * 255).astype(np.uint8); f = io.BytesIO(); Image.fromarray(a).save(f, "WEBP", lossless=True, quality=100, method=6); return f.getvalue()


def hair(keep, n, b, x=None):
    """n: the cut, x: what is worn on it"""
    full = f"aks_{x}_{n}_{b}" if x else f"sac_{n}_{b}"; F = Full(full); tex = read(f"{P}/doku_{n}_{b}.bin"); g = Light(keep, f"sac_{x}_{n}_{b}" if x else f"sac_{n}_{b}"); g.order(); r = parca.skeleton(b); D = parca.points(g.v, g.n, g.t, rig.weights(g.v, r, "hair", None, None), np.stack([g.u[:, 0], 1 - g.u[:, 1]], 1)); a = F.a; keepq = np.arange(len(a["SP"])); D.update({k: a[k].astype(t) for k, t in dict(SP=np.int16, SN=np.int8, SJ=np.uint8, SW=np.uint8, SI=np.uint16, SC=np.uint8).items()}); R = g.raster(1024); tri, bar = F.near(R.P, R.N, 8); lum = F.look(tex[2]["map"], tri, bar)[:, :1] / 255; ao = np.clip((F.look(tex[2]["orm"], tri, bar)[:, :1] / 255 - .25) / .75, 0, 1) if "orm" in tex[2] else 1; nm = R.folds(F.way(tex[2]["normal"], tri, bar)); l = np.clip(R.image(lum * (.45 + .55 * ao), 512), 0, 1); pics = dict(normal=webp(by(R.image(nm, 512) * .5 + .5), 76), lum=webp(np.repeat(by(l), 3, 2), 76)); put(f"sac_{x}_{n}_{b}" if x else f"sac_{n}_{b}", D, pics, kind="hair", ref=tex[0]["ref"], skull=F.h["info"]["skull"])
    if x == "kulaklik": thing(keep, full, b)
    if x == "sapka": cap(keep, full, b)


def thing(keep, full, b):
    h, a, _ = read(f"{P}/{full}.bin", False); g = Light(keep, full); g.order(); v = met(a["AP"]); i = cKDTree(v).query(g.v)[1]; D = parca.points(g.v, g.n, g.t, rig.weights(g.v, parca.skeleton(b), "head")); D["C"] = a["AC"][i].astype(np.uint8); D["R"] = a["AM"][i].astype(np.uint8); put(full, D, kind="acc", bent=h.get("bent"))


def cap(keep, full, b):
    """no picture: every triangle belongs to the crown (first colour) or the peak (second one), points on the border are there twice; the badge is made by rule (esya.js)"""
    F = Full(full, "A"); g = Light(keep, full); key = np.unique(np.round(g.v, 5), axis=0, return_index=True, return_inverse=True); g.t = key[2].ravel()[g.t]; g.v, g.n = g.v[key[1]], g.n[key[1]]; c = g.v[g.t]; mid = c.mean(1); n = unit(np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0])); tri, bar = F.near(mid, n, 8); m = F.look(F.pic["mask"], tri, bar) / 255; peak = m[:, 1] > .5; near = {}
    for t in g.t: [near.setdefault(int(i), []) for i in t]
    k = g.t * 2 + peak[:, None]; u, back = np.unique(k, return_inverse=True); g.t = back.reshape(-1, 3); i = u // 2; two = u % 2; f = np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]); N = np.zeros((len(u), 3)); [np.add.at(N, g.t[:, q], f) for q in range(3)]; g.v, g.n = g.v[i], unit(N); g.u = np.zeros((len(u), 2)); g.two = two; o = g.order(); two = two[o]; D = parca.points(g.v, g.n, g.t, rig.weights(g.v, parca.skeleton(b), "head")); D["C"] = np.tile(np.array([[200, 200, 200, 255]], np.uint8), (len(g.v), 1)); D["R"] = np.tile(np.array([[218, 0]], np.uint8), (len(g.v), 1)); D["T"] = (np.stack([1 - two, two, 0 * two], 1) * 255).astype(np.uint8); put(full, D, kind="acc")


WANT = set()


def main(keep, only):
    face_types.params = yetiskin.grown; need = json.load(open(f"{keep}/gerek.json")); WANT.update(need); ok = lambda n: n in WANT and (not only or any(o in n for o in only))
    for b in BODIES:
        if ok(f"govde_{b}"): skin(keep, b)
        for g in ("tulum", "ceket", "varsity", "sunucu"):
            if ok(f"kiyafet_{g}_{b}"): garment(keep, g, b)
        for n in HAIRS:
            for x in (None, "sapka", "kulaklik"):
                if ok(f"sac_{x}_{n}_{b}" if x else f"sac_{n}_{b}"): hair(keep, n, b, x)
        for f in sorted(glob.glob(f"{P}/aks_*gozlu*_{b}_*.bin")):
            n = os.path.basename(f)[:-4]
            if ok(n): glasses(n, b)


def glasses(n, b):
    """a frame of 9000 triangles becomes rods: taken as it is and thinned by yalin_blender.py if it was cut"""
    h, a, _ = read(f"{P}/{n}.bin", False); f = f"{os.environ['KEEP']}/{n}_az.npz"; g = Light(os.path.dirname(f), n); g.order(); v = met(a["AP"]); i = cKDTree(v).query(g.v)[1]; D = parca.points(g.v, g.n, g.t, rig.weights(g.v, parca.skeleton(b), "head")); D["C"] = a["AC"][i].astype(np.uint8); D["R"] = a["AM"][i].astype(np.uint8); put(n, D, kind="acc", bent=h.get("bent"))
