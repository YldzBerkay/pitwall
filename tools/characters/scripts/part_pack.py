"""A light part (part_light.py) becomes a file the player can wear: GLB with bones, weights and textures, and a small JSON with what the player must know.

  python3 part_pack.py --npz a.npz --src a.glb --body erkek --kind body|cloth|hair --name varsity --out DIR [--base colour.jpg] [--open open.json] [--faces taban genc]

GLB: standard glTF 2 with a skin (humanoid bone names), 16-bit points, WebP textures. JSON: how thick the part is around the body (`around`),
around the head (`skull`), points of the sleeves and hands that must stay outside of everything (`probes`), the openings of a garment.
"""
import argparse, base64, io, json, os, struct, sys, numpy as np
from PIL import Image

H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.join(H, "..", "..", "RENDER", "scripts")]
import armpit, rig
from rig import sm

SCALE = 2.0                                                                      # points are stored as 16-bit parts of 2 m
yup = lambda v: np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)
AROUND = dict(step=.015, turns=48); SKULL = dict(rows=24, turns=48)


def read_glb(path):
    b = open(path, "rb").read(); n = struct.unpack("<I", b[12:16])[0]; return json.loads(b[20:20 + n]), b[20 + n + 8:]


def textures(src, mesh):
    """base colour, normal, roughness+metal of a mesh, as they were made"""
    j, B = read_glb(src); m = j["materials"][j["meshes"][mesh]["primitives"][0]["material"]]; p = m.get("pbrMetallicRoughness", {}); out = {}
    for k, r in (("base", p.get("baseColorTexture")), ("normal", m.get("normalTexture")), ("rough", p.get("metallicRoughnessTexture"))):
        if r: v = j["bufferViews"][j["images"][j["textures"][r["index"]].get("source", 0)]["bufferView"]]; o = v.get("byteOffset", 0); out[k] = Image.open(io.BytesIO(B[o:o + v["byteLength"]])).convert("RGB")
    return out


def used(src, mesh):
    """places in the texture that some triangle uses, from the full part"""
    j, B = read_glb(src); p = j["meshes"][mesh]["primitives"][0]
    def acc(i): a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; t = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a["componentType"]]; k = dict(SCALAR=1, VEC2=2)[a["type"]]; return np.frombuffer(B, t, a["count"] * k, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, k)
    uv, t = acc(p["attributes"]["TEXCOORD_0"]).astype(float), acc(p["indices"]).reshape(-1, 3); c = uv[t]; return np.concatenate([uv, c.mean(1), (c[:, 0] + c[:, 1]) / 2, (c[:, 1] + c[:, 2]) / 2, (c[:, 2] + c[:, 0]) / 2]) % 1


def bleed(im, uv):
    """The empty space between the islands of a texture takes the colour of the nearest island; otherwise it shows as dark flecks at the seams."""
    from scipy import ndimage
    w, h = im.size; m = np.zeros((h, w), bool); m[np.minimum((uv[:, 1] * h).astype(int), h - 1), np.minimum((uv[:, 0] * w).astype(int), w - 1)] = True; m = ndimage.binary_erosion(ndimage.binary_dilation(m, iterations=3), iterations=4, border_value=1)
    k = ndimage.distance_transform_edt(~m, return_distances=False, return_indices=True); return Image.fromarray(np.asarray(im)[k[0], k[1]])


def webp(im, size, q, uv):
    f = size / (im.size[0] * im.size[1]) ** .5; big = im.resize((round(im.size[0] * min(1, 2 * f)), round(im.size[1] * min(1, 2 * f))), Image.LANCZOS) if f < .5 else im; big = bleed(big, uv); b = io.BytesIO(); f = min(1, f); big.resize((round(im.size[0] * f), round(im.size[1] * f)), Image.LANCZOS).save(b, "WEBP", quality=q, method=6); return b.getvalue()


class Glb:
    def __init__(self): self.b, self.j = bytearray(), dict(asset=dict(version="2.0", generator="cinekholm rig"), buffers=[], bufferViews=[], accessors=[], images=[], textures=[], samplers=[dict(magFilter=9729, minFilter=9987)], materials=[], meshes=[], nodes=[], skins=[], scenes=[dict(nodes=[])], scene=0, extensionsUsed=["KHR_mesh_quantization", "EXT_texture_webp"], extensionsRequired=["KHR_mesh_quantization", "EXT_texture_webp"])
    def view(self, data, target=None):
        while len(self.b) % 4: self.b.append(0)
        v = dict(buffer=0, byteOffset=len(self.b), byteLength=len(data)); self.b += data
        if target: v["target"] = target
        self.j["bufferViews"].append(v); return len(self.j["bufferViews"]) - 1
    def acc(self, a, kind, target=34962, norm=False, box=False):
        c = {"int16": 5122, "uint16": 5123, "int8": 5120, "uint8": 5121, "float32": 5126, "uint32": 5125}[str(a.dtype)]; pad = a
        if kind != "SCALAR" and kind != "MAT4" and a.itemsize * a.shape[1] % 4: pad = np.zeros((len(a), a.shape[1] + 1), a.dtype); pad[:, :a.shape[1]] = a          # every point starts on a multiple of 4 bytes
        v = self.view(pad.tobytes(), target); x = dict(bufferView=v, componentType=c, count=len(a) if kind != "SCALAR" else a.size, type=kind)
        if pad is not a: self.j["bufferViews"][v]["byteStride"] = pad.itemsize * pad.shape[1]
        if norm: x["normalized"] = True
        if box: x["min"], x["max"] = a.min(0).tolist(), a.max(0).tolist()
        self.j["accessors"].append(x); return len(self.j["accessors"]) - 1
    def image(self, data): self.j["images"].append(dict(bufferView=self.view(data), mimeType="image/webp")); self.j["textures"].append(dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=len(self.j["images"]) - 1)))); return len(self.j["textures"]) - 1
    def save(self, path):
        self.j["buffers"] = [dict(byteLength=len(self.b))]; self.j = {k: v for k, v in self.j.items() if v != []}; t = json.dumps(self.j, separators=(",", ":")).encode(); t += b" " * (-len(t) % 4); b = bytes(self.b) + b"\0" * (-len(self.b) % 4)
        open(path, "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(t) + len(b)) + struct.pack("<II", len(t), 0x4E4F534A) + t + struct.pack("<II", len(b), 0x004E4942) + b)


def skin(g, r):
    base = len(g.j["nodes"]); name = {b["name"]: i for i, b in enumerate(r["bones"])}; head = yup(np.array([b["head"] for b in r["bones"]]))
    for i, b in enumerate(r["bones"]):
        p = name.get(b["parent"]); n = dict(name=b["name"], translation=[round(float(x), 6) for x in head[i] - (head[p] if p is not None else 0)]); kids = [base + k for k, c in enumerate(r["bones"]) if c["parent"] == b["name"]]
        if kids: n["children"] = kids
        g.j["nodes"].append(n)
    M = np.tile(np.eye(4, dtype=np.float32) * np.array([SCALE] * 3 + [1], np.float32), (len(head), 1, 1)); M[:, 3, :3] = -head           # column major: stored part of 2 m -> metres -> from the bone
    g.j["skins"].append(dict(joints=[base + i for i in range(len(head))], inverseBindMatrices=g.acc(M.reshape(-1, 16), "MAT4", None), skeleton=base)); g.j["scenes"][0]["nodes"].append(base)


def mesh(g, name, v, n, t, W, mat, uv=None, uv2=None, morphs=None, flag=None):
    top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1); w = np.round(w / w.sum(1, keepdims=True) * 255); w[:, 0] += 255 - w.sum(1); q = lambda x: np.round(np.clip(yup(x) / SCALE, -1, 1) * 32767).astype(np.int16)
    a = dict(POSITION=g.acc(q(v), "VEC3", norm=True, box=True), NORMAL=g.acc(np.round(yup(n) * 127).astype(np.int8), "VEC3", norm=True), JOINTS_0=g.acc(np.where(w > 0, top, 0).astype(np.uint8), "VEC4"), WEIGHTS_0=g.acc(w.astype(np.uint8), "VEC4", norm=True))
    if uv is not None: a["TEXCOORD_0"] = g.acc(np.c_[uv[:, 0], 1 - uv[:, 1]].astype(np.float32), "VEC2")
    if uv2 is not None: a["TEXCOORD_1"] = g.acc(uv2.astype(np.float32), "VEC2")
    if flag is not None: a["TEXCOORD_2"] = g.acc(np.c_[flag, flag].astype(np.uint8) * 255, "VEC2", norm=True)
    p = dict(attributes=a, indices=g.acc(t.astype(np.uint16 if len(v) < 65536 else np.uint32).ravel(), "SCALAR", 34963), material=mat); m = dict(name=name, primitives=[p])
    if morphs: p["targets"] = [dict(POSITION=g.acc(q(d), "VEC3", norm=True, box=True)) for d in morphs.values()]; m["extras"] = dict(targetNames=list(morphs)); m["weights"] = [0] * len(morphs)
    g.j["meshes"].append(m); g.j["nodes"].append(dict(name=name, mesh=len(g.j["meshes"]) - 1, skin=0)); g.j["scenes"][0]["nodes"].append(len(g.j["nodes"]) - 1)


def samples(v, t): c = v[t]; return np.concatenate([v, c.mean(1), (c[:, 0] + c[:, 1]) / 2, (c[:, 1] + c[:, 2]) / 2, (c[:, 2] + c[:, 0]) / 2])


def over(x, t): c = x[t]; return np.concatenate([x, c.mean(1), (c[:, 0] + c[:, 1]) / 2, (c[:, 1] + c[:, 2]) / 2, (c[:, 2] + c[:, 0]) / 2])                  # values of points -> values of samples()


def fill(M):
    """empty places take the value between their neighbours around the body; empty rows stay empty (0)"""
    for r in M:
        k = np.nonzero(r > 0)[0]
        if len(k): r[:] = np.interp(np.arange(len(r)), np.r_[k - len(r), k, k + len(r)], np.tile(r[k], 3))
    return M


def around(p, r):
    """radius of the outermost point by height and direction, around the upright line through the body"""
    y0, z0 = r["mid"]["y"], r["mid"]["hips"] - .28; h = np.floor((p[:, 2] - z0) / AROUND["step"]).astype(int); rows = int((r["chin"] + .02 - z0) / AROUND["step"]); a = (np.arctan2(p[:, 0], -(p[:, 1] - y0)) / (2 * np.pi) % 1 * AROUND["turns"]).astype(int) % AROUND["turns"]
    M = np.zeros((rows, AROUND["turns"])); ok = (h >= 0) & (h < rows); np.maximum.at(M, (h[ok], a[ok]), np.hypot(p[ok, 0], p[ok, 1] - y0)); return dict(z0=z0, y0=y0, rows=rows, **AROUND, r=[round(float(x), 4) for x in fill(M).ravel()])


def skull(p, r):
    c = np.array([0, r["mid"]["y"] - .01, r["chin"] + .11]); q = p - c; d = np.linalg.norm(q, axis=1); e = (np.arcsin(np.clip(q[:, 2] / np.maximum(d, 1e-9), -1, 1)) / np.pi + .5) * SKULL["rows"]; a = (np.arctan2(q[:, 0], -q[:, 1]) / (2 * np.pi) % 1 * SKULL["turns"]).astype(int) % SKULL["turns"]
    M = np.zeros((SKULL["rows"], SKULL["turns"])); np.maximum.at(M, (np.minimum(e.astype(int), SKULL["rows"] - 1), a), d); return dict(centre=[float(x) for x in yup(c)], **SKULL, r=[round(float(x), 4) for x in fill(M).ravel()])


def spread(p, k):
    """k points that lie as far apart as possible"""
    if len(p) <= k: return np.arange(len(p))
    out = [int(p[:, 2].argmin())]; d = np.linalg.norm(p - p[out[0]], axis=1)
    while len(out) < k: i = int(d.argmax()); out.append(i); d = np.minimum(d, np.linalg.norm(p - p[i], axis=1))
    return np.array(out)


def probes(v, t, r, kind, share, W):
    out = {}; p = samples(v, t); s = {k: tuple(over(x, t) for x in y) for k, y in share.items()}; A = r["arm"]; WA = over(W, t)
    for side, k in rig.SIDES:
        w, e, a = s[side]; on = np.nonzero((e > .97) & (a > (A["cuff"] + .003 if kind == "body" else 0)))[0]
        if not len(on): continue
        if kind == "cloth":                                                      # the outermost points of the sleeve, all around and all along
            c = np.array([k * A["x"], A["y"], A["z"]]); ax = rig.arm_axis(k); mid = np.interp(a[on], [A["elbow"], A["wrist"]], [A["y"], r["bones"][[b["name"] for b in r["bones"]].index(f"{side}Hand")]["head"][1]]); q = p[on] - c - a[on, None] * ax; q[:, 1] = p[on][:, 1] - mid; u = np.array([k * np.cos(np.radians(rig.AXIS)), 0, np.sin(np.radians(rig.AXIS))]); th = np.arctan2(q @ u, q[:, 1]); key = np.floor(a[on] / .016).astype(int) * 100 + (th / (2 * np.pi) % 1 * 10).astype(int)
            pick = [on[i[np.linalg.norm(q[i], axis=1).argmax()]] for i in (np.nonzero(key == x)[0] for x in np.unique(key))]
        else: pick = on[spread(p[on], 90)]
        w4 = WA[pick]; top = np.argsort(-w4, 1)[:, :4]; w4 = np.take_along_axis(w4, top, 1); w4 /= w4.sum(1, keepdims=True); out[side] = dict(p=[round(float(x), 5) for x in yup(p[pick]).ravel()], j=top.ravel().tolist(), w=[round(float(x), 3) for x in w4.ravel()], a=[round(float(x), 4) for x in a[pick]])
    return out


def uppers(v, t, r, share, W):
    """the outermost points of the upper sleeve: the player turns the elbow out until they are clear of the trunk"""
    out = {}; p = samples(v, t); WA = over(W, t); A = r["arm"]
    for side, k in rig.SIDES:
        w, e, a = (over(x, t) for x in share[side]); on = np.nonzero((w > .97) & (a > .165) & (a < A["elbow"] + .025))[0]
        if not len(on): continue
        c = np.array([k * A["x"], A["y"], A["z"]]); q = p[on] - c - a[on, None] * rig.arm_axis(k); th = np.arctan2(q @ np.array([k * np.cos(np.radians(rig.AXIS)), 0, np.sin(np.radians(rig.AXIS))]), q[:, 1]); key = np.floor(a[on] / .022).astype(int) * 100 + (th / (2 * np.pi) % 1 * 10).astype(int); pick = [on[i[np.linalg.norm(q[i], axis=1).argmax()]] for i in (np.nonzero(key == x)[0] for x in np.unique(key))]
        w4 = WA[pick]; top = np.argsort(-w4, 1)[:, :4]; w4 = np.take_along_axis(w4, top, 1); w4 /= w4.sum(1, keepdims=True); out[side] = dict(p=[round(float(x), 5) for x in yup(p[pick]).ravel()], j=top.ravel().tolist(), w=[round(float(x), 3) for x in w4.ravel()], a=[round(float(x), 4) for x in a[pick]])
    return out


def left_open(body, npz, openings):
    """Which triangles of the light body a garment leaves open. The rule of cloth_mask.py needs small triangles, so it runs on the full body and the light one takes over the answer."""
    from scipy.spatial import cKDTree
    sys.modules.setdefault("bpy", __import__("types").ModuleType("bpy")); import cloth_mask
    j, B = read_glb(os.path.join(H, "..", "..", "source", "meshy", "v2", "parts", "hair_fit", f"bald_{body}.glb")); p = j["meshes"][0]["primitives"][0]
    def acc(i, t, k): a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; return np.frombuffer(B, t, a["count"] * (1 if a["type"] == "SCALAR" else k), v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, k)
    q = acc(p["attributes"]["POSITION"], np.float32, 3).astype(float); t = acc(p["indices"], {5125: np.uint32, 5123: np.uint16}[j["accessors"][p["indices"]]["componentType"]], 3).astype(int); N = next(x for x in j["nodes"] if "mesh" in x); q = q * np.array(N.get("scale", [1, 1, 1])) + np.array(N.get("translation", [0, 0, 0])); q = np.stack([q[:, 0], -q[:, 2], q[:, 1]], 1)
    keep = cloth_mask.keep_faces(q, t, openings); d = np.load(os.path.join(os.path.dirname(npz), f"govde_{body}.npz")); c = d["v"].astype(float)[d["t"]]; s = np.stack([c.mean(1), *((c[:, k] * 2 + c.mean(1)) / 3 for k in range(3))], 1); near = cKDTree(q[t].mean(1)).query(s.reshape(-1, 3))[1]; on = keep[near].reshape(-1, 4).sum(1) >= 2
    g = np.load(npz)["v"]; lz = json.load(open(os.path.join(H, "..", "out", f"iskelet_{body}.json")))["leg"]; gap = g[(np.abs(g[:, 0]) < .02) & (g[:, 2] < lz["hip"][2] - .13) & (g[:, 2] > lz["knee"][2])]
    if len(gap) > 12: on &= ~((c.mean(1)[:, 2] > gap[:, 2].min() + .034) & (c.mean(1)[:, 2] < lz["hip"][2] + .05) & (np.abs(c.mean(1)[:, 0]) < .24))      # under a skirt the thighs are not drawn: they would step through it
    A = json.load(open(os.path.join(H, "..", "out", f"iskelet_{body}.json")))["arm"]; w = np.load(npz); cw = w["v"].astype(float); air = cKDTree(np.concatenate([cw, cw[w["t"]].mean(1)])).query(s.reshape(-1, 3))[0].reshape(-1, 4).min(1)
    for side, k in rig.SIDES:                                                    # a wide cuff lets you look in: there the forearm goes on without a gap, as far as the eye reaches
        along = (c.mean(1) - np.array([k * A["x"], A["y"], A["z"]])) @ rig.arm_axis(k); arm = c.mean(1)[:, 0] * k > .05; end = arm & (np.abs(along - A["wrist"] + .015) < .02); wide = float(np.median(air[end])); print("MANSET", side, round(wide * 1e3, 1), "mm bosluk")
        if wide > .006: on |= arm & (along > A["wrist"] - .11) & (along < A["wrist"] + .03)
    print("ACIK TEN", int(on.sum()), "/", len(on), "tam govdede", round(100 * keep.mean(), 1), "%"); return dict(count=len(on), bits=base64.b64encode(np.packbits(on, bitorder="little").tobytes()).decode())


def main():
    ap = argparse.ArgumentParser(); [ap.add_argument(f"--{k}", required=k in ("npz", "src", "body", "kind", "name", "out")) for k in ("npz", "src", "body", "kind", "name", "out", "base", "normal", "rough", "ao", "open", "skin", "shine")]; ap.add_argument("--faces", nargs="*", default=[]); A = ap.parse_args(); r = json.load(open(f"{A.out}/iskelet_{A.body}.json")); d = np.load(A.npz); d = armpit.cut(d, r["arm"], f"{A.name}_{A.body}") if A.kind == "cloth" else d; g = Glb(); skin(g, r); size = dict(body=(2048, 1448, 512), cloth=(1024, 1448, 512), hair=(1024, 1448, 512))[A.kind]
    v, n, t = d["v"].astype(float), d["n"], d["t"]; T = textures(A.src, 0); U = used(A.src, 0); T["base"] = Image.open(A.base).convert("RGB") if A.base else T["base"]
    T.update({k: Image.open(x).convert("RGB") for k, x in (("normal", A.normal), ("rough", A.rough)) if x}); m = dict(name=A.kind, pbrMetallicRoughness=dict(baseColorTexture=dict(index=g.image(webp(T["base"], size[0], 86, U))), metallicFactor=0 if A.kind != "cloth" else 1, roughnessFactor=1))
    if "normal" in T: m["normalTexture"] = dict(index=g.image(webp(T["normal"], size[1], 88, U)))
    if "rough" in T:                                                             # red: light that reaches the folds, green: roughness, blue: metal
        if A.ao: w = T["rough"].size; w = (w[0] * 1024 // max(w), w[1] * 1024 // max(w)); x = Image.fromarray(np.asarray(bleed(T["rough"].resize(w, Image.LANCZOS), U)).copy()).split(); T["rough"] = Image.merge("RGB", (Image.open(A.ao).convert("L").resize(w, Image.LANCZOS).point(lambda v: int(64 + v * .75)), x[1], x[2])); size = (*size[:2], 1024)
        i = g.image(webp(T["rough"], size[2], 84, U)); m["pbrMetallicRoughness"]["metallicRoughnessTexture"] = dict(index=i)
        if A.ao: m["occlusionTexture"] = dict(index=i)
    g.j["materials"].append(m); info = dict(kind=A.kind, name=A.name, body=A.body)
    if A.skin: import head_tone; info["skin"] = [round(float(x), 4) for x in head_tone.tone_rgb(A.body, A.skin)]
    p = samples(v, t)
    share = rig.sleeves(v, t, r["arm"]) if A.kind != "hair" else None
    if A.kind == "body":
        import body_face; morphs = body_face.shapes(v, A.body, A.faces); W = rig.weights(v, r, "body", rig.finger_of(v, r), share); ea, eb, info["eyes"], pic = body_face.eyes(v, d["uv"], t, A.body, T["base"]); pic.save(A.npz[:-4] + "_goz.png"); mesh(g, "govde", v, n, t, W, 0, d["uv"], np.c_[ea, eb], morphs, np.hypot(ea, eb) < 1.7); lid = body_face.lids(v, n, t, A.body)
        g.j["materials"].append(dict(name="lids", alphaMode="BLEND")); k = lid["i"]; mesh(g, "lids", v[k] + n[k] * .0011, n[k], lid["t"], W[k], 1, np.c_[lid["a"], 1 - lid["b"]], None, {x: y[k] for x, y in morphs.items()}); info["shapes"] = list(morphs); info["shapeUnit"] = body_face.UNIT; info["faceGrids"] = {f: body_face.grid(A.body, f) for f in A.faces}
    else: W = rig.weights(v, r, "cloth" if A.kind == "cloth" else "hair", None, share); mesh(g, A.name, v, n, t, W, 0, d["uv"])
    np.savez_compressed(A.npz[:-4] + "_w.npz", v=v.astype(np.float32), t=t, w=W.astype(np.float32), **({f"{q}_{k}": share[q][i].astype(np.float32) for q in share for i, k in enumerate("we")} if share else {}))      # for the independent check
    if "scalp_v" in d:
        g.j["materials"].append(dict(name="scalp")); s = d["scalp_v"].astype(float); mesh(g, "scalp", s, d["scalp_n"], d["scalp_t"], rig.weights(s, r, "head"), 1, d["scalp_uv"], d["scalp_uv2"])
    if A.kind == "hair": info["skull"] = skull(p, r); info["shine"] = float(A.shine or .5) * 2
    else:
        free = over(np.maximum(share["left"][0], share["right"][0]), t) < .35; info["around"] = around(p[free], r); info["probes"] = probes(v, t, r, A.kind, share, W)
        if A.kind == "cloth": info["upper"] = uppers(v, t, r, share, W)
        if A.kind == "body": info["skull"] = skull(p[p[:, 2] > r["chin"] - .03], r)
    gap = v[(np.abs(v[:, 0]) < .02) & (v[:, 2] < r["leg"]["hip"][2] - .13) & (v[:, 2] > r["leg"]["knee"][2])] if A.kind == "cloth" else []
    if len(gap) > 12: info["hem"] = round(float(gap[:, 2].min()), 4)
    if A.open: info["open"] = left_open(A.body, A.npz, json.load(open(A.open)))
    f = f"{A.out}/{A.kind}_{A.name}_{A.body}"; g.save(f + ".glb"); json.dump(info, open(f + ".json", "w"), separators=(",", ":")); print("PARCA", os.path.basename(f), len(t), "ucgen", round(os.path.getsize(f + ".glb") / 1e6, 2), "MB", {k: len(x["a"]) for k, x in info.get("probes", {}).items()})


if __name__ == "__main__": main()
