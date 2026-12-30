"""Everything a character is put together from, as small files the player reads (parca.js): shape, pictures and colour apart, so that a new colour is one small file and nothing is stored twice.

  python3 parca.py govde|yuz|ten|kiyafet|renk|sac|doku|aks ... [--body erkek kiz] [--only NAME ...]        writes ../parca/*.bin; run `govde` first

  govde_<body>              the body: points, bones, the five expressions, eyelids; normal and fold pictures
  yuz_<face>_<body>         what a face type does to the points of the head, and to everything worn on it (a lattice)
  ten_<body>_<skin>_<eye>_<brow>   skin picture and eye picture
  kiyafet_<outfit>_<body>   garment: points, bones, normal and fold pictures      renk_<outfit>_<variant>_<body>   its colours
  sac_<hair>_<body>         hair and scalp: points, bones                          doku_<hair>_<body>   its pictures; the colour is worked out by the player from a dye
  aks_<acc>_<hair>_<body>   hat or headphones, with the hair as it lies under it       aks_<acc>_<body>_<face>   glasses
A file is gzip of: length of the header (uint32), header (JSON), data. Numbers are stored as differences, high and low bytes apart: they pack much better."""
import argparse, base64, gzip, io, json, os, struct, sys, numpy as np
from PIL import Image

H = os.path.dirname(os.path.abspath(__file__)); RS = os.path.join(H, "..", "..", "RENDER", "scripts"); sys.path[:0] = [H, RS]
import armpit, body_face, part_pack as pp, rig

LIGHT, OUT, INFO = (os.path.join(H, "..", x) for x in ("hafif", "parca", "veri")); P = os.path.join(H, "..", "..", "source", "meshy", "v2", "parts")
FIT = dict(varsity="fit13", ceket="fit14", kot="fit15"); BASE = dict(erkek="boy_base_3d", kiz="girl_base_3d"); FACES = "taban genc kalp oval yuvarlak keskin kare genis uzun yumusak olgun".split()
HAIRS = "kivircik topuz dalgali kakullu_topuz kut yan_ayrik".split(); PX = dict(govde=(1024, 512), ten=1024, kiyafet=(1024, 512), renk=1024, doku=(768, 384, 640))
Q = lambda x: np.round(np.clip(pp.yup(x) / pp.SCALE, -1, 1) * 32767).astype(np.int16); lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 0) ** (1 / 2.4) - .055)


def save(name, arrays, images=None, **head):
    """arrays: {name: ints, one row per point}"""
    b = bytearray(); A, I = {}, {}
    for k, a in arrays.items():
        a = np.ascontiguousarray(a); a = a[:, None] if a.ndim == 1 else a; w = a.dtype.itemsize; u = a.astype(f"<i{w}" if a.dtype.kind == "i" else f"<u{w}").view(f"<u{w}").reshape(a.shape); d = np.diff(u, axis=0, prepend=np.zeros((1, a.shape[1]), u.dtype)); A[k] = dict(t=f"{a.dtype.kind}{w}", n=len(a), k=a.shape[1], o=len(b))
        for c in range(a.shape[1]):
            z = d[:, c].astype(f"<i{w}"); z = ((z << 1) ^ (z >> (8 * w - 1))).astype(f"<u{w}").tobytes(); z = np.frombuffer(z, np.uint8).reshape(-1, w); [b.extend(z[:, i].tobytes()) for i in range(w)]
    for k, x in (images or {}).items(): I[k] = dict(o=len(b), n=len(x)); b += x
    h = json.dumps(dict(a=A, i=I, **head), separators=(",", ":")).encode(); os.makedirs(OUT, exist_ok=True); z = gzip.compress(struct.pack("<I", len(h)) + h + bytes(b), 9, mtime=0); open(f"{OUT}/{name}.bin", "wb").write(z); print(f"{name:44s} {len(z) / 1e3:7.0f} KB   sayi {(sum(v['n'] * v['k'] * int(v['t'][1]) for v in A.values())) / 1e3:.0f}  resim {sum(v['n'] for v in I.values()) / 1e3:.0f}", flush=True)


def order(v, t):
    """triangles that lie together stand together, points in the order they are first used -> new order of points, triangles"""
    c = v[t].mean(1); q = ((c - c.min(0)) / (np.ptp(c, axis=0).max() + 1e-9) * 1023).astype(np.int64); m = np.zeros(len(q), np.int64)
    for i in range(10): m |= ((q[:, 0] >> i & 1) << 3 * i) | ((q[:, 1] >> i & 1) << 3 * i + 1) | ((q[:, 2] >> i & 1) << 3 * i + 2)
    t = t[np.argsort(m, kind="stable")]; u, first = np.unique(t.ravel(), return_index=True); o = u[np.argsort(first)]; back = np.full(len(v), -1); back[o] = np.arange(len(o)); return o, back[t]


def bones(W): top = np.argsort(-W, 1, kind="stable")[:, :4]; w = np.take_along_axis(W, top, 1); w = np.round(w / w.sum(1, keepdims=True) * 255); w[:, 0] += 255 - w.sum(1); return np.where(w > 0, top, 0).astype(np.uint8), w.astype(np.uint8)


def points(v, n, t, W, uv=None, pre=""):
    j, w = bones(W); d = {"P": Q(v), "N": np.round(pp.yup(n) * 127).astype(np.int8), "J": j, "W": w, "I": t.astype(np.uint16 if len(v) < 65536 else np.uint32).reshape(-1, 3)}
    if uv is not None: assert uv.min() > -1e-3 and uv.max() < 1.001, (uv.min(), uv.max()); d["U"] = np.round(np.clip(np.c_[uv[:, 0], 1 - uv[:, 1]], 0, 1) * 65535).astype(np.uint16)
    return {pre + k: x for k, x in d.items()}


HOLES, EDGES = {}, {}


def source(part):
    n, b = part.rsplit("_", 1); return f"{P}/hair_fit/bald_{b}.glb" if n == "govde" else f"{P}/base/{FIT[n]}/{BASE[b]}_cloth.glb" if n in FIT else f"{P}/hair_fit/{part}.glb"


def whole(part):
    """the full part: points (z up), places in the texture (row 0 = top), triangles"""
    j, B = pp.read_glb(source(part)); p = j["meshes"][0]["primitives"][0]; acc = lambda i, t, k: np.frombuffer(B, t, j["accessors"][i]["count"] * k, j["bufferViews"][j["accessors"][i]["bufferView"]].get("byteOffset", 0) + j["accessors"][i].get("byteOffset", 0)).reshape(-1, k); N = next(x for x in j["nodes"] if x.get("mesh") == 0); assert "rotation" not in N and "matrix" not in N
    q = acc(p["attributes"]["POSITION"], np.float32, 3).astype(float) * np.array(N.get("scale", [1, 1, 1])) + np.array(N.get("translation", [0, 0, 0])); return np.stack([q[:, 0], -q[:, 2], q[:, 1]], 1), acc(p["attributes"]["TEXCOORD_0"], np.float32, 2).astype(float) % 1, acc(p["indices"], {5125: np.uint32, 5123: np.uint16}[j["accessors"][p["indices"]]["componentType"]], 1).reshape(-1, 3).astype(np.int64)


def layout(part):
    """For every place of the light layout: where it lies in the picture of the full part (0..1, row 0 = top), and which places are on the surface. Blender's map (part_uv.py) is right inside the pieces; where two meet it holds averages, which point
    anywhere. Those places are worked out one by one: the nearest point of the full surface, a little inside its triangle, as the pieces of the full picture touch each other."""
    if part in MAPS: return MAPS[part]
    keep = f"{LIGHT}/{part}_uv2.npz"; src = f"{LIGHT}/{part}_uv.npz"
    if not os.path.exists(keep) or os.path.getmtime(keep) < os.path.getmtime(src):
        from PIL import ImageDraw
        from scipy.spatial import cKDTree
        m = np.load(src)["uv"].astype(np.int32); n = m.shape[0]; d = light(part); t = d["t"]; c = np.stack([d["uv"][:, 0] * n - .5, (1 - d["uv"][:, 1]) * n - .5], 1)[t]; im = Image.new("I", (n, n), 0); D = ImageDraw.Draw(im); [D.polygon([tuple(x) for x in p], fill=k + 1) for k, p in enumerate(c.tolist())]; tri = np.asarray(im).astype(np.int64) - 1; on = tri >= 0; same = np.zeros(on.shape, np.uint8)
        for k in ((0, 1), (1, 0), (1, 1), (1, -1)): q = (np.abs(np.roll(m, k, (0, 1)) - m).max(-1) < 65535 * 6 / n) & on & np.roll(on, k, (0, 1)); same += q; same += np.roll(q, (-k[0], -k[1]), (0, 1))
        uv = np.stack([m[..., 0], 65535 - m[..., 1]], -1) / 65535; y, x = np.nonzero(on & (same < 8)); k = tri[y, x]; a, b, e = c[k, 0], c[k, 1], c[k, 2]; p = np.stack([x, y], 1).astype(float); w = (b - a)[:, 0] * (e - a)[:, 1] - (b - a)[:, 1] * (e - a)[:, 0]; w = np.where(np.abs(w) < 1e-9, 1e-9, w); g = ((p - a)[:, 0] * (e - a)[:, 1] - (p - a)[:, 1] * (e - a)[:, 0]) / w; h = ((b - a)[:, 0] * (p - a)[:, 1] - (b - a)[:, 1] * (p - a)[:, 0]) / w; bar = np.clip(np.stack([1 - g - h, g, h], 1), 0, 1); bar /= bar.sum(1, keepdims=True); P3 = (d["v"][t[k]] * bar[..., None]).sum(1); up = (d["n"][t[k]] * bar[..., None]).sum(1)
        V, T, F = whole(part); A, E1, E2 = V[F[:, 0]], V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]; nf = np.cross(E1, E2); far = 1e9 * np.ones(len(k)); best = np.zeros((len(k), 2)); near = cKDTree(A + (E1 + E2) / 3).query(P3, 10)[1]
        for z in range(10):
            f = near[:, z]; r = P3 - A[f]; aa, ab, bb, ra, rb = ((X * Y).sum(1) for X, Y in ((E1[f], E1[f]), (E1[f], E2[f]), (E2[f], E2[f]), (r, E1[f]), (r, E2[f]))); den = np.maximum(aa * bb - ab * ab, 1e-18); s1, s2 = (bb * ra - ab * rb) / den, (aa * rb - ab * ra) / den; q = np.clip(np.stack([1 - s1 - s2, s1, s2], 1), 0, 1); q /= np.maximum(q.sum(1, keepdims=True), 1e-9)
            dist = np.linalg.norm(P3 - (V[F[f]] * q[..., None]).sum(1), axis=1) + .004 * ((nf[f] * up).sum(1) < 0); u3 = T[F[f]]; mid = u3.mean(1); u = (u3 * q[..., None]).sum(1); step = mid - u; ln = np.linalg.norm(step, axis=1, keepdims=True) * n; u = u + step * np.minimum(1, .9 / np.maximum(ln, 1e-6)); hit = dist < far; far[hit] = dist[hit]; best[hit] = u[hit]
        uv[y, x] = best; np.savez_compressed(keep, uv=np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16), on=on); print("YERLESIM", part, "yeniden hesaplanan", len(k), "/", int(on.sum()), "uzaklik mm", np.percentile(far * 1e3, [50, 99]).round(2), flush=True)
    z = np.load(keep); MAPS[part] = (z["uv"].astype(float) / 65535, z["on"]); return MAPS[part]


MAPS = {}


def fill(a, part):
    """The empty space between the pieces takes the value of the nearest one; from far away the pieces would else get edges, seen as thin lines."""
    from scipy import ndimage
    if part not in HOLES: HOLES[part] = ndimage.distance_transform_edt(~layout(part)[1], return_distances=False, return_indices=True).astype(np.int16)
    k = HOLES[part]; f = k.shape[1] // a.shape[0]
    if f > 1: k = k[:, f // 2::f, f // 2::f] // f
    return a[k[0], k[1]]


def clean(a, part):
    """a new colour is painted inside the pieces only, right beside them the old one is left: the edge is taken from inside"""
    from scipy import ndimage
    h, w = a.shape[:2]
    if (part, h) not in EDGES: u = pp.used(source(part), 0); m = np.zeros((h, w), bool); m[np.minimum((u[:, 1] * h).astype(int), h - 1), np.minimum((u[:, 0] * w).astype(int), w - 1)] = True; m = ndimage.binary_dilation(m, iterations=1); EDGES[part, h] = ndimage.distance_transform_edt(~m, return_distances=False, return_indices=True).astype(np.int16)
    k = EDGES[part, h]; return a[k[0], k[1]]


def moved(im, part, size):
    """a picture of the full part, laid out for its light copy"""
    m, _ = layout(part); a = np.asarray(im); a = clean(a[..., None] if a.ndim == 2 else a, part).astype(np.float32); h, w = a.shape[:2]; x, y = np.clip(m[..., 0] * w - .5, 0, w - 1.001), np.clip(m[..., 1] * h - .5, 0, h - 1.001); x0, y0 = x.astype(int), y.astype(int); fx, fy = (x - x0)[..., None], (y - y0)[..., None]
    o = fill((a[y0, x0] * (1 - fx) + a[y0, x0 + 1] * fx) * (1 - fy) + (a[y0 + 1, x0] * (1 - fx) + a[y0 + 1, x0 + 1] * fx) * fy, part); o = np.stack([np.asarray(Image.fromarray(o[..., c]).resize((size, size), Image.BOX if o.shape[0] % size == 0 else Image.LANCZOS)) for c in range(o.shape[-1])], -1); return np.clip(np.round(o), 0, 255).astype(np.uint8)


def webp(a, q): b = io.BytesIO(); Image.fromarray(a[..., 0] if a.ndim == 3 and a.shape[2] == 1 else a).convert("RGB").save(b, "WEBP", quality=q, method=6); return b.getvalue()
def small(path, size, part): return np.asarray(Image.fromarray(fill(np.asarray(Image.open(path).convert("RGB")), part)).resize((size, size), Image.LANCZOS))


def relief(part, src, size, metal=False):
    """normal picture, and folds | roughness | metal in one"""
    T = pp.textures(src, 0); r = moved(T["rough"], part, size[1]) if "rough" in T else np.full((size[1], size[1], 3), 200, np.uint8); ao = small(f"{LIGHT}/{part}_ao.png", size[1], part)[..., 0].astype(float); return dict(normal=webp(small(f"{LIGHT}/{part}_normal.png", size[0], part), 86), orm=webp(np.stack([64 + ao * .75, r[..., 1], r[..., 2] if metal else np.zeros_like(ao)], -1).astype(np.uint8), 84))


def info(name): return json.load(open(f"{INFO}/{name}.json"))
def light(part): return dict(np.load(f"{LIGHT}/{part}.npz"))
def skeleton(b): return json.load(open(f"{INFO}/iskelet_{b}.json"))


def govde(b):
    d, r = light(f"govde_{b}"), skeleton(b); o, t = order(d["v"].astype(float), d["t"]); v, n, uv = d["v"][o].astype(float), d["n"][o], d["uv"][o]; share = rig.sleeves(v, t, r["arm"]); W = rig.weights(v, r, "body", rig.finger_of(v, r), share); a, e = body_face.place(v, body_face.landmarks(b)); near = np.hypot(a, e); A = points(v, n, t, W, uv)
    A["E"] = np.round(np.clip(np.c_[a, e], -3, 3) / 3 * 32767).astype(np.int16); A["O"] = (near < 1.7).astype(np.uint8) * 255; [A.__setitem__(f"M_{k}", Q(x)) for k, x in body_face.shapes(v, b, []).items()]; lid = body_face.lids(v, n, t, b); k = lid["i"]; A["LI"] = k.astype(np.uint16); A["LT"] = lid["t"].astype(np.uint16); A["LU"] = np.round(np.clip(np.c_[lid["a"], lid["b"]], -3, 3) / 3 * 32767).astype(np.int16)
    np.savez(f"{LIGHT}/govde_{b}_sira.npz", o=o, t=t); i = info(f"body_ten_{b}"); src = f"{P}/hair_fit/bald_{b}.glb"; keep = {x: i[x] for x in ("around", "skull", "probes")}; save(f"govde_{b}", A, relief(f"govde_{b}", src, PX["govde"]), kind="body", unit=body_face.UNIT, info=keep, bones=r)


def yuz(b, f):
    v = light(f"govde_{b}")["v"][np.load(f"{LIGHT}/govde_{b}_sira.npz")["o"]].astype(float); g = body_face.grid(b, f); save(f"yuz_{f}_{b}", dict(D=Q(body_face.shapes(v, b, [f])[f"yuz_{f}"]), G=np.frombuffer(base64.b64decode(g["d"]), "<i2").reshape(-1, 3)), kind="face", grid={k: g[k] for k in ("size", "lo", "hi", "unit")})


DEEP = {"skin_06": .15, "skin_07": .4, "skin_08": .6, "skin_09": .85, "skin_10": 1.0}                    # as in app_look.py: how much of the treatment for deep skin a tone gets


def ten(b, skin, eye, brow):
    import head_tone
    im = head_tone.recolour(None, b, skin, eye, brow); s = np.load(f"{LIGHT}/govde_{b}_sira.npz"); d = light(f"govde_{b}"); _, _, e, _ = body_face.eyes(d["v"][s["o"]].astype(float), d["uv0"][s["o"]], s["t"], b, Image.fromarray(im)); save(f"ten_{b}_{skin}_{eye}_{brow}", {}, dict(map=webp(moved(im, f"govde_{b}", PX["ten"]), 80), eyes=base64.b64decode(e["picture"])), kind="tone", eye=e["size"], skin=[round(float(x), 4) for x in head_tone.tone_rgb(b, skin)], deep=DEEP.get(skin, 0))


def kiyafet(b, name):
    r = skeleton(b); d = armpit.cut(light(f"{name}_{b}"), r["arm"], f"{name}_{b}"); o, t = order(d["v"].astype(float), d["t"]); v = d["v"][o].astype(float); share = rig.sleeves(v, t, r["arm"]); W = rig.weights(v, r, "cloth", None, share); p = pp.samples(v, t); free = pp.over(np.maximum(share["left"][0], share["right"][0]), t) < .35; i = dict(around=pp.around(p[free], r), probes=pp.probes(v, t, r, "cloth", share, W), upper=pp.uppers(v, t, r, share, W)); gap = v[(np.abs(v[:, 0]) < .02) & (v[:, 2] < r["leg"]["hip"][2] - .13) & (v[:, 2] > r["leg"]["knee"][2])]; hem = round(float(gap[:, 2].min()), 4) if len(gap) > 12 else 0; opening = json.load(open(f"{P}/base/{FIT[name]}/{BASE[b]}_open.json")); A = points(v, d["n"][o], t, W, d["uv"][o])
    left = pp.left_open(b, f"{LIGHT}/{name}_{b}.npz", opening); bits = np.unpackbits(np.frombuffer(base64.b64decode(left["bits"]), np.uint8), bitorder="little"); s = np.load(f"{LIGHT}/govde_{b}_sira.npz"); was = light(f"govde_{b}")["t"]; key = {tuple(x): k for k, x in enumerate(np.sort(was, 1).tolist())}; A["B"] = np.array([bits[key[tuple(x)]] for x in np.sort(s["o"][s["t"]], 1).tolist()], np.uint8)
    leg = light(f"govde_{b}")["v"][s["o"]]; low = leg[s["t"]].mean(1)[:, 2] < .42; seen = np.zeros(len(leg), bool)                                         # below the knee one more row of skin goes under the sock: cut right at its edge, gaps showed between the two
    foot = leg[s["t"]][..., 2].min(1); side = leg[s["t"]].mean(1)[:, 0] > 0; on = low & (A["B"] == 1); edge = np.where(side, *(foot[on & q].min() if (on & q).any() else 9 for q in (side, ~side))); seen[s["t"][A["B"] == 1].ravel()] = True; A["B"][low & seen[s["t"]].any(1) & (foot > edge - .012)] = 1      # not deeper: there the sock is as thin as the skin is close
    A["G"] = regions(b, name, v, t, d["uv"][o]); print("BOLGE", name, b, np.bincount(A["G"]).tolist(), "alt z", v[t[A["G"] == 1]][..., 2].min().round(3), v[t[A["G"] == 1]][..., 2].max().round(3), "ayakkabi", v[t[A["G"] == 2]][..., 2].max().round(3))
    q = v[t[(A["G"] == 0) | (A["G"] == 3)]].reshape(-1, 3); q = q[(np.abs(q[:, 0]) < .05) & (q[:, 1] < r["mid"]["y"])]; edge = round(float(q[:, 2].min()), 4); alone = pp.samples(v, t[A["G"] != 1]); i["bare"] = pp.around(alone[pp.over(np.maximum(share["left"][0], share["right"][0]), t[A["G"] != 1]) < .35], r)      # with other trousers under it: where they may end, and how thick the rest is
    save(f"kiyafet_{name}_{b}", A, relief(f"{name}_{b}", f"{P}/base/{FIT[name]}/{BASE[b]}_cloth.glb", PX["kiyafet"], True), kind="cloth", cloth=name, hem=hem, edge=edge, info=i)
    json.dump(dict(kind="cloth", name=name, body=b, hem=hem, open=left, **i), open(f"{INFO}/cloth_{name}_{b}.json", "w"), separators=(",", ":")); np.savez_compressed(f"{LIGHT}/{name}_{b}_w.npz", v=v.astype(np.float32), t=t, w=W.astype(np.float32), **{f"{q}_{k}": share[q][n].astype(np.float32) for q in share for n, k in enumerate("we")})      # for the checks (olc.mjs, icice.py)


SHIRT = dict(ceket=("haki", "bordo", "orijinal"), kot=("acik_kot_haki_etek", "siyah_kot_bordo_etek", "koyu_kot_gri_etek"))
SWAP = dict(varsity=("kirmizi", "lacivert_bej_kargo"), ceket=("haki", "deve_tuyu_haki_pantolon"))


def regions(b, name, v, t, uv):
    """what each triangle of a garment belongs to: 0 jacket, 1 trousers or skirt, 2 shoes, 3 the shirt under the jacket. Read from the colours: the one that dyes the trousers against the ones that leave them alone (needs `renk` first)"""
    def at(variant):
        z = gzip.decompress(open(f"{OUT}/renk_{name}_{variant}_{b}.bin", "rb").read()); n = struct.unpack("<I", z[:4])[0]; i = json.loads(z[4:4 + n])["i"]["map"]; im = np.asarray(Image.open(io.BytesIO(z[4 + n + i["o"]:4 + n + i["o"] + i["n"]])).convert("RGB")).astype(float); h = len(im); p = np.einsum("kj,njc->nkc", np.array([[1, 1, 1], [1.8, .6, .6], [.6, 1.8, .6], [.6, .6, 1.8]]) / 3, uv[t]); return im[np.clip(((1 - p[..., 1]) * h).astype(int), 0, h - 1), np.clip((p[..., 0] * h).astype(int), 0, h - 1)]
    if name in SWAP: one, two, base = at(SWAP[name][0]), at(SWAP[name][1]), at("orijinal"); on = (np.median(np.abs(two - base).sum(-1), 1) > 30) & (np.median(np.abs(one - base).sum(-1), 1) < 24)
    else: m = at("siyah_kot_bordo_etek"); on = np.median(m[..., 0] - m[..., 2], 1) > 28
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    _, s = np.unique(np.round(v, 5), axis=0, return_inverse=True); s = s.ravel(); z = v[t].mean(1)[:, 2]; top = v[:, 2].max(); out = np.where(on & (z < .75 * top), 1, 0)
    for value in (0, 1):                                                          # a speck of the one inside the other belongs to the other
        q = out == value; e = s[t[q]]; _, l = connected_components(coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 2]])), shape=(s.max() + 1,) * 2), directed=False); l = l[e[:, 0]]; few = np.bincount(l)[l] < 120; k = np.nonzero(q)[0][few]; out[k] = 1 - value
    out[(out == 0) & (z < .30)] = 2
    if name in SHIRT:                                                             # the shirt keeps its colour whatever the jacket is dyed
        c = [np.median(at(x), 1) for x in SHIRT[name]]; q = (np.maximum(np.abs(c[0] - c[1]).sum(1), np.abs(c[1] - c[2]).sum(1)) < 26) & (out == 0) & (np.abs(v[t][..., 0]).max(1) < .17) & (z < .90 * top); e = s[t[q]]; _, l = connected_components(coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 2]])), shape=(s.max() + 1,) * 2), directed=False); l = l[e[:, 0]]; out[np.nonzero(q)[0][l == np.bincount(l).argmax()]] = 3
    return out.astype(np.uint8)


def renk(b, name, variant):
    """as in the still pictures black cloth becomes charcoal; coloured cloth stays as it is"""
    f = f"{P}/base/{FIT[name]}"; im = Image.open(f"{f}/{variant}_basecolor.jpg").convert("RGB"); a = moved(im, f"{name}_{b}", PX["renk"]).astype(float) / 255; l = lin(a); k = np.clip((l.max(-1, keepdims=True) - .015) / .07, 0, 1); l = l + (1 - k * k * (3 - 2 * k)) * np.array([.026, .026, .029]); save(f"renk_{name}_{variant}_{b}", {}, dict(map=webp(np.round(np.clip(srgb(l), 0, 1) * 255).astype(np.uint8), 86)), kind="colour")


def strands(d, r, b, bent=False):
    o, t = order(d["v"].astype(float), d["t"]); v = d["v"][o].astype(float); A = points(v, d["n"][o], t, rig.weights(v, r, "hair", None, None), d["uv"][o])
    if "scalp_v" in d and len(d["scalp_t"]): o, t = order(d["scalp_v"].astype(float), d["scalp_t"]); s = d["scalp_v"][o].astype(float); A.update(points(s, d["scalp_n"][o], t, rig.weights(s, r, "head"), None, "S")); A["SC"] = np.round(np.clip(d["scalp_uv2"][o][:, 0], 0, 1) * 255).astype(np.uint8)
    return A


def sac(b, name):
    d, r = light(f"{name}_{b}"), skeleton(b); v = d["v"].astype(float); i = dict(skull=pp.skull(pp.samples(v, d["t"]), r)); save(f"sac_{name}_{b}", strands(d, r, b), kind="hair", info=i)
    json.dump(dict(kind="hair", name=name, body=b, **i), open(f"{INFO}/hair_{name}_{b}.json", "w"), separators=(",", ":")); np.savez_compressed(f"{LIGHT}/{name}_{b}_w.npz", v=d["v"], t=d["t"], w=rig.weights(v, r, "hair", None, None).astype(np.float32))      # for the checks (olc.mjs, icice.py)


def doku(b, name):
    """light and dark of the hair; `ref`: what counts as neither (hair_color.py)"""
    src = f"{P}/hair_fit/{name}_{b}.glb"; T = pp.textures(src, 0)["base"]; U = pp.used(src, 0); a = np.asarray(T).astype(float) @ [.3, .59, .11]; h, w = a.shape; ref = float(np.median(a[np.clip(U[:, 1] * h, 0, h - 1).astype(int), np.clip(U[:, 0] * w, 0, w - 1).astype(int)])) / 255; part = f"{name}_{b}"; save(f"doku_{part}", {}, dict(map=webp(moved(a, part, PX["doku"][2]), 82), **relief(part, src, PX["doku"])), kind="strands", ref=round(ref, 4))


def aks(name):
    d = light(name); glass = (d["acc_c"][:, 3] < .995) & (d["acc_c"][:, 3] > .01); d["acc_c"][glass, 3] = 1 - ((1 - d["acc_c"][glass, 3]) * .505) ** 2      # a lens has two faces: the light is held back twice
    b = name.split("_")[-1] if name.split("_")[-1] in BASE else name.split("_")[-2]; face = name.split("_")[-1] if name.split("_")[-1] not in BASE else None; r = skeleton(b); A = strands(d, r, b) if "v" in d else {}; o, t = order(d["acc_v"].astype(float), d["acc_t"]); v = d["acc_v"][o].astype(float); A.update(points(v, d["acc_n"][o], t, rig.weights(v, r, "head"), None, "A")); A["AC"] = np.round(np.clip(np.c_[srgb(d["acc_c"][o][:, :3]), d["acc_c"][o][:, 3]], 0, 1) * 255).astype(np.uint8); A["AM"] = np.round(np.clip(d["acc_m"][o], 0, 1) * 255).astype(np.uint8); pics = {}
    if "acc_uv" in d: A["AU"] = np.round(np.clip(np.c_[d["acc_uv"][o][:, 0], 1 - d["acc_uv"][o][:, 1]], 0, 1) * 65535).astype(np.uint16); pics = dict(map=webp(d["acc_map"], 84), normal=webp(d["acc_normal"], 84))
    if "ear" in d: A["EAR"] = Q(d["ear"][np.load(f"{LIGHT}/govde_{b}_sira.npz")["o"]].astype(float))
    p = np.concatenate(([pp.samples(d["v"].astype(float), d["t"])] if "v" in d else []) + [pp.samples(v, t)]); save(name, A, pics, kind="acc", bent=face, info=dict(skull=pp.skull(p, r)))


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("what", nargs="+"); ap.add_argument("--body", nargs="*", default=list(BASE)); ap.add_argument("--only", nargs="*", default=[]); A = ap.parse_args(); ok = lambda *k: not A.only or any(x in "_".join(k) for x in A.only); L = json.load(open(os.path.join(H, "..", "..", "RENDER", "app_looks.json")))["looks"]
    for b in A.body:
        if "govde" in A.what: govde(b)
        if "yuz" in A.what: [yuz(b, f) for f in FACES if ok(f)]
        if "kiyafet" in A.what: [kiyafet(b, n) for n in FIT if ok(n)]
        if "sac" in A.what: [sac(b, n) for n in HAIRS if ok(n)]
        if "doku" in A.what: [doku(b, n) for n in HAIRS if ok(n)]
        if "renk" in A.what: [renk(b, n, v[:-14]) for n in FIT for v in sorted(os.listdir(f"{P}/base/{FIT[n]}")) if v.endswith("_basecolor.jpg") and ok(n, v)]
        if "ten" in A.what: [ten(*k) for k in sorted({(x["body"], x["skin"], x["eye"], "siyah" if x["skin"] in ("skin_08", "skin_09", "skin_10") else x["hairColor"]) for x in L if x["body"] == b} | {(b, *dict(erkek=("skin_06", "kahve", "kestane"), kiz=("skin_02", "yesil", "kizil"))[b])}) if ok(*k)]
        if "aks" in A.what: [aks(f[:-4]) for f in sorted(os.listdir(LIGHT)) if f.startswith("aks_") and f.endswith(".npz") and b in f[:-4].split("_") and ok(f)]


if __name__ == "__main__": main()
