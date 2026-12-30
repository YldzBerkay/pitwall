"""What the player needs to move a face: shapes of the expressions and of the face types, and the eyelids. The numbers are those of face_warp.py."""
import base64, importlib.util, io, json, os, pickle, struct, sys, types, numpy as np
from PIL import Image

H = os.path.dirname(os.path.abspath(__file__)); RS = os.path.join(H, "..", "..", "RENDER", "scripts"); sys.path[:0] = [RS]
if "bpy" not in sys.modules and not importlib.util.find_spec("bpy"): sys.modules["bpy"] = types.ModuleType("bpy")                 # face_types.py only needs it for objects
import face_types, face_warp

HEADS = os.path.join(H, "..", "..", "source", "meshy", "v2", "parts", "hair_fit")
UNIT = dict(smile=.06, mouthw=.15, brow=.05, browtilt=10, browarch=.3, cheek=1, skew=.06)            # what weight 1 of an expression shape means
GRID = (18, 20, 24)


def landmarks(body):
    """from the untouched head and its own colours; kept, because it takes a while"""
    keep = os.path.join(H, "..", "veri", f"yuz_{body}.pkl")
    if os.path.exists(keep): return pickle.load(open(keep, "rb"))
    b = open(f"{HEADS}/bald_{body}.glb", "rb").read(); n = struct.unpack("<I", b[12:16])[0]; j, B = json.loads(b[20:20 + n]), b[20 + n + 8:]; p = j["meshes"][0]["primitives"][0]
    def acc(i): a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; k = dict(VEC2=2, VEC3=3)[a["type"]]; return np.frombuffer(B, np.float32, a["count"] * k, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, k).astype(float)
    q, uv = acc(p["attributes"]["POSITION"]), acc(p["attributes"]["TEXCOORD_0"]); N = next(x for x in j["nodes"] if "mesh" in x); q = q * np.array(N.get("scale", [1, 1, 1])) + np.array(N.get("translation", [0, 0, 0])); q = np.stack([q[:, 0], -q[:, 2], q[:, 1]], 1)
    m = j["materials"][p["material"]]["pbrMetallicRoughness"]["baseColorTexture"]["index"]; v = j["bufferViews"][j["images"][j["textures"][m]["source"]]["bufferView"]]; o = v.get("byteOffset", 0); im = np.asarray(Image.open(io.BytesIO(B[o:o + v["byteLength"]])).convert("RGB")); h, w = im.shape[:2]
    col = im[np.clip((uv[:, 1] % 1 * h).astype(int), 0, h - 1), np.clip((uv[:, 0] % 1 * w).astype(int), 0, w - 1)] / 255.; L = face_warp.landmarks(q, col); pickle.dump(L, open(keep, "wb")); return L


LIVE = ("smile", "cheek", "skew")


def smiling(v, L):
    """A smile as a face makes it (facial action coding: AU12 with AU6). The corners of the mouth go up and out along the face, not only up; the cheeks are pushed up under the eyes and come forward (the lower lid that rises with them
    is drawn by the player). One corner is always a little ahead of the other. smile: the mouth at UNIT; cheek: 1 = the cheeks of a broad smile; skew: what the left corner has more than the right one, at UNIT"""
    U, M = L["U"], L["mouth"]; c = np.array(M["c"]); sg = np.sign(v[:, 0]); x = np.abs(v[:, 0]); un = x / M["rx"]; away = np.full(len(v), 9.)
    for q in L["eyes"].values(): h = v - np.array(q["c"]); m, n = h @ np.array(q["u"]), h @ np.array(q["v"]); r = np.hypot(m / q["rx"], n / q["rz"]) + 1e-9; away = np.minimum(away, np.hypot(m, n) * (1 - 1 / r))      # metres from the edge of the eye
    off = face_warp.sm(away / (.19 * U));                                                    # the skin under the eye is pressed together, but never folds
    axis = L["eyes"]["r"]["c"][1] + .75 * U
    out = np.stack([v[:, 0], v[:, 1] - axis, 0 * x], 1); out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-9; front = face_warp.sm((-out[:, 1] - .05) / .45)
    d = face_warp.warp(v, L, dict(smile=UNIT["smile"] * .88, mouthw=.11, lips=-.06)) - v
    w = np.exp(-((x - M["rx"]) / (.55 * M["rx"])) ** 2 - ((v[:, 2] - c[2]) / (.30 * U)) ** 2) * front; d -= out * np.minimum((d * out).sum(1), 0)[:, None] * .5 * w[:, None]; d -= out * (w * .010 * U)[:, None]              # the corner sinks in a little: there the cheek begins
    e = np.array(L["eyes"]["r"]["c"]); low = e[2] - L["eyes"]["r"]["rz"]; at = np.array([.5 * (e[0] * 1.08 + M["rx"] * 1.55), .45 * low + .55 * (c[2] + .10 * U)]); dz = v[:, 2] - at[1]
    g = np.exp(-((x - at[0]) / (.24 * U)) ** 2 - (dz / np.where(dz > 0, .20 * U, .15 * U)) ** 2) * front * off * face_warp.sm((x - .10 * U) / (.18 * U)); cheek = out * (g * .058 * U)[:, None]; cheek[:, 2] += g * .052 * U
    return dict(smile=d, cheek=cheek, skew=d * np.clip(v[:, 0] / (.7 * M["rx"]), -1, 1)[:, None])


def shapes(v, body, faces):
    """{name: move of every point}: expressions at UNIT, and one shape per face type"""
    L = landmarks(body); near = np.nonzero(v[:, 2] > L["chin"] - .10)[0]; out = {}
    def shape(p): d = np.zeros_like(v); d[near] = face_warp.warp(v[near], L, p) - v[near]; return d
    for k, u in UNIT.items(): out[k] = shape({k: u}) if k not in LIVE else np.zeros_like(v)
    for k, d in smiling(v[near], L).items(): out[k][near] = d
    for f in faces: out[f"yuz_{f}"] = shape(face_types.params(f, body))        # the base type has its own numbers too: ears closer to the head
    return out


def grid(body, face):
    """the same move of the space around the head for hair, hats and glasses: a small lattice"""
    L = landmarks(body); lo, hi = np.array([-.30, -.30, L["chin"] - .30]), np.array([.30, .30, L["chin"] + .56]); ax = [np.linspace(lo[k], hi[k], GRID[k]) for k in range(3)]; p = np.stack(np.meshgrid(*ax, indexing="ij"), -1).reshape(-1, 3); d = face_warp.warp(p, L, face_types.params(face, body)) - p
    return dict(size=GRID, lo=lo.tolist(), hi=hi.tolist(), unit=1e-5, d=base64.b64encode(np.round(d / 1e-5).clip(-32767, 32767).astype("<i2").tobytes()).decode())


def place(v, L):
    """every point in the frame of the eye it lies on: a along, b up, in eye radii; 9 = not on an eye"""
    a, b = np.full(len(v), 9.), np.full(len(v), 9.)
    for e in L["eyes"].values():
        d = v - np.array(e["c"]); x, y, h = d @ np.array(e["u"]) / e["rx"], d @ np.array(e["v"]) / e["rz"], d @ np.array(e["n"]); m = (np.abs(x) < 1.7) & (y > -1.7) & (y < 2.2) & (np.abs(h) < .03); a[m], b[m] = x[m], y[m]
    return a, b


EYE = 1.35                                                                       # half size of an eye picture, in eye radii


def eyes(v, uv, t, body, base, px=208):
    """For the gaze: the place in the eye of every point, and a flat picture of both eyes (left | right) taken from the skin texture. The texture itself is cut by seams across the eyes."""
    from scipy.ndimage import distance_transform_edt
    a, b = place(v, landmarks(body)); im = np.asarray(base).astype(float); h, w = im.shape[:2]; out = np.zeros((px, 2 * px, 3)); seen = np.zeros((px, 2 * px), bool); q = np.c_[uv[:, 0] % 1 * w, (1 - uv[:, 1]) % 1 * h]
    for f in t[(np.hypot(a, b)[t] < 2.2).all(1)]:
        off = 0 if v[f[0], 0] > 0 else px; P = np.c_[(a[f] / EYE + 1) / 2 * px, (1 - b[f] / EYE) / 2 * px]; lo, hi = np.floor(P.min(0)).astype(int).clip(0, px - 1), np.ceil(P.max(0)).astype(int).clip(0, px - 1); M = np.c_[P[1] - P[0], P[2] - P[0]]
        if abs(np.linalg.det(M)) < 1e-9: continue
        gx, gy = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); k = np.c_[gx.ravel(), gy.ravel()]; e = np.linalg.solve(M, (k + .5 - P[0]).T).T; ok = (e >= -.02).all(1) & (e.sum(1) <= 1.02); k, e = k[ok], e[ok]; s = q[f[0]] + e[:, [0]] * (q[f[1]] - q[f[0]]) + e[:, [1]] * (q[f[2]] - q[f[0]]); x, y = s[:, 0].clip(0, w - 1.01), s[:, 1].clip(0, h - 1.01); x0, y0 = x.astype(int), y.astype(int); fx, fy = (x - x0)[:, None], (y - y0)[:, None]
        out[k[:, 1], k[:, 0] + off] = (im[y0, x0] * (1 - fx) + im[y0, x0 + 1] * fx) * (1 - fy) + (im[y0 + 1, x0] * (1 - fx) + im[y0 + 1, x0 + 1] * fx) * fy; seen[k[:, 1], k[:, 0] + off] = True
    i = distance_transform_edt(~seen, return_distances=False, return_indices=True); pic = Image.fromarray(out[i[0], i[1]].round().astype(np.uint8)); s = io.BytesIO(); pic.save(s, "WEBP", quality=92, method=6); print("GOZ", body, "dolu", round(float(seen.mean()), 2), len(s.getvalue()) // 1024, "KB")
    return np.clip(a, -3, 3), np.clip(b, -3, 3), dict(size=EYE, picture=base64.b64encode(s.getvalue()).decode()), pic


def lids(v, n, t, body):
    """a thin skin over both eyes, cut from the head: point numbers, triangles, and the place in the eye (a along, b up, in eye radii)"""
    a, b = place(v, landmarks(body)); on = (np.abs(a) <= 1.6) & (b >= -1.6) & (b <= 2.1); f = t[on[t].all(1)]; i, back = np.unique(f, return_inverse=True); return dict(i=i, t=back.reshape(-1, 3), a=a[i], b=b[i])
