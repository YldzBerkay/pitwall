"""Face types: 11 characters per head, made with the one smooth space warp of face_warp.py.

Every part of a look (bald head, scalp, hair, and anything worn on the head) goes through the same
field, so hair and accessories stay fitted without a re-fit. A type is a set of plain numbers (units in
face_warp.py); landmarks and numbers are written to face_types_{target}.json so the app server can apply
exactly the same warp at render time.

A type is designed as a person, not as a head shape: jaw, cheeks and chin give the outline, and eyes,
brows, nose, mouth and ears each say the same thing about the character.

Usage (Blender, headless):
  face_types.py -- --target kiz --out DIR [--types all|taban yuvarlak ...] [--angles 0 35 90]
      [--hair topuz] [--head-dir DIR] [--hair-dir DIR] [--sheet DIR/yuz_tipleri_kiz.jpg]
      [--export] [--check] [--res 700] [--samples 48]
  --check   print the field's worst compression/stretch per type (no render needed: --angles none)
  --export  also write {target}_{type}.glb (head + hair) into --out
  --with a.glb b.glb   more GLBs in the shared frame that must follow the head (hat, glasses, ...)
"""
import sys, os, json, argparse, subprocess, numpy as np

sys.stdout.reconfigure(line_buffering=True)                     # progress lines must survive a killed run

ROOT = str(__import__("pathlib").Path(__file__).resolve().parents[2])
sys.path.insert(0, ROOT); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import face_warp as F
from face_warp import landmarks, warp, warp_normals, jsonable  # noqa: F401  (public API of this module)

P = f"{ROOT}/source/meshy/v2/parts"
HAIR = f"{P}/hair_fit"

# name: (Turkish label, idea, parameters)
PRESETS = {
    "taban": ("Taban", "the base character", {}),
    "yuvarlak": ("Yuvarlak", "chubby and cheerful: full round cheeks, button nose, wide-set round eyes, short high brows, small ears",
                 dict(round=.75, cheek=.05, length=-.03, puff=.05, eye=.02, eyeh=.06, spread=.04, brow=.06, browarch=.5, browl=-.16, browth=-.10,
                      nose=-.20, mouthw=-.12, smile=.03, ear=-.18)),
    "oval": ("Oval", "calm and elegant: smooth egg outline, almond eyes, long thin arched brows, slim nose, small close ears",
             dict(round=.18, temple=-.04, cheek=-.05, jaw=-.06, chin=.06, length=.05, crown=.03, eyeh=-.12, eyew=.07, eyetilt=5, brow=.035, browarch=.4, browth=-.42, browl=.10,
                  nosew=-.18, mouthw=-.06, lips=.25, ear=-.10, earout=-10)),
    "kare": ("Kare", "sturdy and reliable: wide square jaw, straight heavy low brows, broad nose and mouth",
             dict(square=.55, cheek=.03, jaw=.03, eye=-.07, brow=-.05, browarch=-.65, browtilt=4, browth=.35, browl=.06, nosew=.25, nose=.06, mouthw=.18, ear=.02)),
    "kalp": ("Kalp", "sweet and bright: wide forehead and cheekbones, small soft chin, big upturned eyes, high arched brows",
             dict(temple=.07, cheek=.06, jaw=-.09, chin=.14, length=.01, eye=.08, eyetilt=7, brow=.055, browarch=.5, browtilt=5, browth=-.20, nose=-.12, mouthw=-.18, smile=.03, ear=-.08)),
    "uzun": ("Uzun", "tall and thoughtful: long narrow face, long nose, raised brows, close-set eyes, long ears",
             dict(round=.20, temple=-.07, cheek=-.10, jaw=-.05, chin=.08, length=.13,crown=.07, eye=-.05, spread=-.01, brow=.05, browtilt=-5, nosez=.06, nosep=.08, nosew=.06, mouthz=.02, mouthw=-.05, earh=.20, ear=.02)),
    "genis": ("Geniş", "warm and jovial: broad head, wide-set eyes, flat brows, wide nose and big smile, ears kept close: the wide head already carries them outwards",
              dict(round=.45, temple=.09, cheek=.13, jaw=.08,length=-.05, spread=.06, eye=-.03, eyeh=-.03, browl=.05, browarch=-.35, nosew=.32, mouthw=.28, smile=.03, ear=-.04, earout=-4)),
    "keskin": ("Keskin", "sharp and confident: hollow cheeks, clear jaw line, narrowed upturned eyes, straight slanted brows, straight nose",
               dict(temple=-.02, cheek=-.05, jaw=.08, chin=.12, chinf=.05, length=.05, puff=-.045, eyeh=-.20, eyew=.05, eyetilt=9, brow=-.045, browarch=-.6, browtilt=13, browth=.08,
                    nosep=.20, nosew=-.12, mouthw=.05, smile=-.015, eartilt=6, earout=-8)),
    "yumusak": ("Yumuşak", "gentle and dreamy: soft full lower face, drooping eyes and brows, fuller lips, low round ears",
                dict(round=.60, puff=.055, length=.01, eyetilt=-11, eyeh=-.14, eyew=.03, spread=.015, brow=.04, browtilt=-12, browth=-.22, browl=-.05, nose=-.06, nosew=.12, lips=.50, mouthw=-.10, smile=.02,
                     ear=.02, earh=-.14)),
    "genc": ("Genç", "the youngest: big forehead, short lower face, large low eyes, tiny nose and mouth, light brows",
             dict(round=.30, temple=.06, crown=.06, cheek=.03, length=-.11, puff=.025, eye=.16, eyez=-.03, brow=.05, browth=-.42, browl=-.14, nose=-.28, nosez=-.02, mouthw=-.24, ear=.04, earout=2)),
    "olgun": ("Olgun", "the most grown-up: slightly longer face, firm jaw, smaller eyes, strong nose and brows, larger ears",
              dict(square=.14, temple=-.05, cheek=-.065, chin=.07, length=.10, chinf=.04, puff=-.03, eye=-.16, eyeh=-.10, brow=-.03, browth=.22, browl=.10, nose=.19, nosep=.03, nosez=.02, mouthw=.12, ear=.10, earh=.06)),
}
# the same idea on a different base: her features are already large and fine, his small and strong
SCALE = {"kiz": dict(jaw=.85, browth=.9), "erkek": dict(browth=.8, square=1.45, round=1.3, nose=.7, nosew=.7, lips=.4)}


# ears smaller and closer to the head than on the generated heads, for every type (floors keep the small-eared types natural)
EARS = {"kiz": dict(ear=-.13, earout=-6), "erkek": dict(ear=-.08, earout=-5)}
EAR_MIN = dict(ear=-.24, earout=-13)
# single corrections: these two made her head look like a balloon
TUNE = {("kiz", "genis"): dict(temple=.03, cheek=.045, jaw=.04, round=.30), ("kiz", "kare"): dict(cheek=-.02, jaw=-.01)}


def params(ty, target):
    k = SCALE.get(target, {}); p = {n: v * k.get(n, 1) for n, v in PRESETS[ty][2].items()}; p.update(TUNE.get((target, ty), {}))
    for n, v in EARS.get(target, {}).items(): p[n] = max(p.get(n, 0) + v, EAR_MIN[n])
    return p


# ---------------------------------------------------------------- Blender side

def tex_colours(o):
    """Per-vertex sRGB base colour sampled from the material's image (nearest texel)."""
    me = o.data; col = np.zeros((len(me.vertices), 3)); img = None
    mat = o.active_material
    if not (mat and mat.node_tree): return col
    bs = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bs and bs.inputs["Base Color"].links and bs.inputs["Base Color"].links[0].from_node.type == "TEX_IMAGE": img = bs.inputs["Base Color"].links[0].from_node.image
    img = img or next((n.image for n in mat.node_tree.nodes if n.type == "TEX_IMAGE" and n.image), None)
    if not img: return col
    w, h = img.size; px = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(h, w, 4)
    uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
    col[loop_verts(me)] = px[np.clip((uv[:, 1] % 1) * h, 0, h - 1).astype(int), np.clip((uv[:, 0] % 1) * w, 0, w - 1).astype(int), :3]
    return col


def loop_verts(me):
    lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", lv); return lv


def coords(me):
    c = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", c); return c.reshape(-1, 3)


def corner_normals(me):
    a = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get("vector", a); return a.reshape(-1, 3)


class Part:
    """A mesh object with its base geometry, so every type starts from the untouched head."""
    def __init__(self, o):
        self.o, self.co, self.ln, self.lv = o, coords(o.data), corner_normals(o.data), loop_verts(o.data)
        self.M = np.array(o.matrix_world); self.w = self.co @ self.M[:3, :3].T + self.M[:3, 3]

    def apply(self, L, p):
        me = self.o.data
        if not p: co, ln = self.co, self.ln
        else:
            nw = warp(self.w, L, p); mv = np.linalg.norm(nw - self.w, axis=1) > 1e-7
            Mi = np.linalg.inv(self.M); co = np.where(mv[:, None], nw @ Mi[:3, :3].T + Mi[:3, 3], self.co)
            A = self.M[:3, :3]; N = np.tile(np.eye(3), (len(nw), 1, 1))
            if mv.any(): N[mv] = A.T @ F.normal_matrix(self.w[mv], L, p) @ np.linalg.inv(A).T      # local -> world -> warped -> local
            ln = np.einsum("nij,nj->ni", N[self.lv], self.ln); ln /= np.maximum(np.linalg.norm(ln, axis=1), 1e-12)[:, None]
        me.vertices.foreach_set("co", co.astype(np.float32).ravel()); me.update()
        me.normals_split_custom_set(ln.astype(np.float32))


def quality(w, L, p):
    """Worst local compression and stretch of the skin (singular values of the field's Jacobian)."""
    s = np.linalg.svd(F.jacobian(w, L, p), compute_uv=False); return float(np.percentile(s[:, 2], .05)), float(np.percentile(s[:, 0], 99.95)), float(s[:, 2].min())


def imp(path):
    import bpy
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def shot(path):
    """Render to path; True when the written picture has content. After the GPU runs out of memory Blender
    reports success but writes empty frames for the rest of the process, so the file itself is checked."""
    import bpy
    bpy.context.scene.render.filepath = path
    try: bpy.ops.render.render(write_still=True)
    except RuntimeError as e:
        print("LOST", path, str(e).splitlines()[0][:120]); return False
    im = bpy.data.images.load(path); a = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im)
    ok = float(a.reshape(-1, 4)[:, :3].std()) > .01
    if not ok: print("LOST", path, "empty frame")
    return ok


def restart(index, most=8):
    """Continue with type number `index` in a fresh Blender: a lost GPU context does not recover in the old one.
    The process id stays the same, so a caller that waits for or locks on this process does not notice."""
    import bpy, time
    n = int(os.environ.get("FACE_TYPES_TRY", 0)) + 1 if index == int(os.environ.get("FACE_TYPES_FROM", 0)) else 1      # tries without progress
    if n > most: raise SystemExit(f"GPU lost {most} times in a row at type number {index}")
    print("RESTART", n, "from type number", index); sys.stdout.flush(); time.sleep(5 * n)
    os.environ.update(FACE_TYPES_TRY=str(n), FACE_TYPES_FROM=str(index))
    os.execv(bpy.app.binary_path, [bpy.app.binary_path] + sys.argv[1:])


def sheet(files, out, cols):
    """Contact sheet: [(png, label)]; an empty label hides it."""
    a = ["magick", "montage", "-font", "Helvetica", "-pointsize", "26"]
    for f, l in files: a += ["-label", l, f]
    subprocess.run(a + ["-tile", f"{cols}x", "-geometry", "420x480+3+3", "-quality", "91", out], check=True)
    print("SHEET", out)


def main():
    import bpy
    from mathutils import Vector
    from cinekholm import studio
    ap = argparse.ArgumentParser()
    ap.add_argument("--target", required=True, choices=["kiz", "erkek"]); ap.add_argument("--hair", default="")
    ap.add_argument("--types", nargs="+", default=["all"]); ap.add_argument("--out", required=True)
    ap.add_argument("--angles", nargs="+", default=["0", "35"]); ap.add_argument("--sheet", default="")
    ap.add_argument("--head-dir", default=HAIR); ap.add_argument("--hair-dir", default=HAIR); ap.add_argument("--with", dest="extra", nargs="+", default=[])
    ap.add_argument("--export", action="store_true"); ap.add_argument("--check", action="store_true")
    ap.add_argument("--res", type=int, default=700); ap.add_argument("--samples", type=int, default=48); ap.add_argument("--width", type=float, default=.40)
    A = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    os.makedirs(A.out, exist_ok=True)
    types = list(PRESETS) if A.types == ["all"] else A.types
    angles = [] if A.angles == ["none"] else [int(a) for a in A.angles]
    sc = bpy.context.scene
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    head = [o for o in imp(f"{A.head_dir}/bald_{A.target}.glb") if o.type == "MESH"]
    worn = [o for f in ([f"{A.hair_dir}/{A.hair}_{A.target}.glb"] if A.hair else []) + A.extra for o in imp(f) if o.type == "MESH"]
    parts = [Part(o) for o in head + worn]
    hw = np.concatenate([q.w for q in parts[:len(head)]]); L = landmarks(hw, np.concatenate([tex_colours(o) for o in head]))
    json.dump(jsonable(dict(landmarks=L, types={t: dict(label=PRESETS[t][0], params=params(t, A.target)) for t in PRESETS})), open(f"{A.out}/face_types_{A.target}.json", "w"), indent=1)
    print("LANDMARKS", A.target, {k: round(L[k], 4) for k in ("eye", "nose", "chin", "U", "D", "R", "cy", "ear_y")})
    studio.setup(sc, A.res, A.samples); sc.render.resolution_x = A.res; sc.render.resolution_y = round(A.res * 8 / 7)
    skin = hw[hw[:, 2] > L["chin"] - .4 * L["U"]]; done = []
    tag = f"_{A.hair}" if A.hair else ""
    first = int(os.environ.get("FACE_TYPES_FROM", 0))
    for i, ty in enumerate(types):
        files = [f"{A.out}/{A.target}_{ty}{tag}_{ang}.png" for ang in angles]
        done += [(f, f"{PRESETS[ty][0]} {ang}°") for f, ang in zip(files, angles)]
        if i < first: continue
        p = params(ty, A.target)
        if A.check and p: print("CHECK %-9s min %.2f max %.2f worst %.2f" % ((ty,) + quality(skin, L, p)))
        if not (angles or A.export): continue
        for q in parts: q.apply(L, p)
        for f, ang in zip(files, angles):
            studio.camera(Vector((0, 0, L["eye"] + .02)), 2.2, ang, A.width)
            if not shot(f): restart(i)
        if A.export:
            for o in bpy.data.objects: o.select_set(o in head + worn)
            bpy.ops.export_scene.gltf(filepath=f"{A.out}/{A.target}_{ty}{tag}.glb", use_selection=True, export_format="GLB")
        print("TYPE", A.target, ty)
    if A.sheet and done: sheet(done, A.sheet, len(angles) * max(1, round(8 / len(angles))) if len(angles) < 3 else 6)
    print("DONE")


if __name__ == "__main__":
    main()
