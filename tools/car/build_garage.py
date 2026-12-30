"""Garaj esyalari: 5 seviye, nokta basina pisirilmis isik. Duvar ve zemin sayfanin shader'inda.

  Blender -b --factory-startup -P tools/car/build_garage.py -- [--samples 96] [--no-light]

Oda ekseni: X sag, Y arka, Z yukari. Arka duvar Y=4.6, kamera -Y tarafinda.
Cikti: out/garage_raw.glb
"""
import argparse
import math
import os
import sys
import time
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from lib.geo import *                       # noqa
from lib.geo import A, Geo                  # noqa
import lib.geo as geo                       # noqa
from lib.core import sup, shell             # noqa

ap = argparse.ArgumentParser(); ap.add_argument("--samples", type=int, default=96); ap.add_argument("--no-light", action="store_true")
args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
T0 = time.time(); log = lambda *a: print("[garage %.1fs]" % (time.time() - T0), *a, flush=True)
OUT = os.path.join(HERE, "out"); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
BACK, TOP, HW = 4.6, 4.8, 7.0
COL = dict(Team=(.10, .30, .70), Team2=(.75, .75, .75), TeamA=(.9, .4, .1), White=(.78, .78, .76), Grey=(.30, .31, .33), DarkM=(.045, .047, .052), Steel=(.42, .43, .45),
           Rubber2=(.03, .03, .032), BlanketR=(.75, .05, .04), BlanketY=(.85, .55, .03), BlanketW=(.75, .75, .72), BlanketG=(.05, .45, .15), BlanketB=(.04, .2, .7),
           Gold=(.85, .55, .15), Wood=(.42, .24, .12), Red=(.7, .04, .03), Leaf=(.07, .28, .08), Glow=(1, 1, 1), GlowTeam=(1, 1, 1), Screen=(.1, .1, .1), Glass=(.2, .3, .4))
_m = geo.material


def material(name):
    if name in COL and name not in bpy.data.materials:
        m = bpy.data.materials.new(name); m.use_nodes = True; p = m.node_tree.nodes["Principled BSDF"]; p.inputs["Base Color"].default_value = (*COL[name], 1); p.inputs["Roughness"].default_value = .6
        if name == "Glow":
            p.inputs["Emission Color"].default_value = (1, .86, .68, 1); p.inputs["Emission Strength"].default_value = 0
    return _m(name) if name not in COL else bpy.data.materials[name]


geo.material = material
G = {}                          # (min, max) -> {malzeme: Geo}


class Lv:
    """Belirli seviye araliginda gorunen esya grubu; malzeme basina tek mesh."""
    def __init__(self, lo, hi=5):
        self.k = (lo, hi); self.d = G.setdefault(self.k, {})

    def __getitem__(self, m):
        return self.d.setdefault(m, Geo(f"g{self.k[0]}{self.k[1]}_{m}", sharp=35))

    def box(self, c, s, m, bev=.012, R=None):
        self[m].box(c, s, m, bev, R)

    def tube(self, p, r, m, n=8, **k):
        self[m].tube(p, r, n, m, **k)

    def rev(self, prof, c, m, n=20, ax="z"):
        """prof: (yukseklik, yaricap)"""
        a = np.linspace(0, 2 * math.pi, n, endpoint=False); P = A(prof, float)
        if ax == "z":
            Gd = np.stack([np.stack([np.cos(t) * P[:, 1], np.sin(t) * P[:, 1], P[:, 0]], 1) for t in a])
        elif ax == "y":
            Gd = np.stack([np.stack([np.cos(t) * P[:, 1], P[:, 0], np.sin(t) * P[:, 1]], 1) for t in a])
        else:
            Gd = np.stack([np.stack([P[:, 0], np.cos(t) * P[:, 1], np.sin(t) * P[:, 1]], 1) for t in a])
        self[m].grid(Gd + A(c, float), m, closed_u=True)


def Rz(d):
    r = math.radians(d); return A([[math.cos(r), -math.sin(r), 0], [math.sin(r), math.cos(r), 0], [0, 0, 1]])


# ------------------------------------------------------------------- esyalar
def tyre(L, c, ax="y", R=.355, w=.30, blanket=None):
    h = w / 2; p = [(-h + .02, .22), (-h, .25), (-h, .31), (-h + .04, R - .012), (-h + .09, R), (h - .09, R), (h - .04, R - .012), (h, .31), (h, .25), (h - .02, .22)]
    if blanket:
        q = R + .022; b = [(-h - .012, .25), (-h - .016, .30), (-h + .012, q - .012), (-h + .06, q), (h - .06, q), (h - .012, q - .012), (h + .016, .30), (h + .012, .25)]
        L.rev(b, c, blanket, 26, ax); L.rev([(-h, .25), (-h + .01, .215), (h - .01, .215), (h, .25)], c, "Rubber2", 20, ax)
        # baglama kayislari
        for o in (-.07, .07):
            L.rev([(o - .014, q + .001), (o - .012, q + .005), (o + .012, q + .005), (o + .014, q + .001)], c, "DarkM", 26, ax)
    else:
        L.rev(p, c, "Rubber2", 26, ax)
        for s in (-1, 1):
            L.rev([(s * (h + .001), .285), (s * (h + .002), .300)][::s], c, "BlanketR", 26, ax)
    L.rev([(-h + .02, .215), (-h + .05, .20), (h - .05, .20), (h - .02, .215)], c, "Steel", 20, ax)
    L.rev([(-h + .06, .20), (-h + .07, .05), (-h + .05, .04), (-h + .05, .001)], c, "DarkM", 14, ax)


def tyre_rack(L, x0, y, n, rows, cols, z0=.12, mix=True):
    dx = .46; W = dx * n + .06
    for r in range(rows):
        z = z0 + r * .84
        for k in range(n):
            tyre(L, (x0 + .05 + dx * (k + .5), y, z + .375), "x", w=.34, blanket=cols[(k // (2 if mix else n) + r) % len(cols)])
        for yy in (-.20, .20):
            L.box((x0 + W / 2, y + yy, z + .035), (W, .045, .045), "Steel", .008)
    H = z0 + rows * .84 - .10
    for x in (x0, x0 + W):
        for yy in (-.32, .32):
            L.box((x, y + yy, H / 2 + .05), (.05, .05, H), "DarkM", .008)
        L.box((x, y, H), (.05, .69, .05), "DarkM", .008); L.box((x, y, .12), (.05, .69, .05), "DarkM", .008)
    L.box((x0 + W / 2, y - .32, H + .02), (W + .05, .06, .10), "Team", .012)


def chest(L, c, w=1.15, h=.92, d=.55, body="Team", face="DarkM", n=5, rot=0):
    R = Rz(rot); P = lambda x, y, z: A(c, float) + R @ A([x, y, z], float)
    L.box(P(0, 0, h / 2 + .09), (w, d, h), body, .03, R); L.box(P(0, -.01, h + .115), (w + .04, d + .05, .05), "DarkM", .015, R)
    z = .13
    for k in range(n):
        hh = (h - .06) / n * (1.35 - .7 * k / max(1, n - 1)); hh = (h - .08) / n
        L.box(P(0, -d / 2 - .006, z + hh / 2), (w - .08, .03, hh - .022), face, .010, R); L.box(P(0, -d / 2 - .034, z + hh - .045), (w * .62, .022, .018), "Steel", .006, R); z += hh
    for sx in (-1, 1):
        for sy in (-1, 1):
            q = P(sx * (w / 2 - .10), sy * (d / 2 - .09), .05); L.rev([(-.02, .001), (-.02, .045), (.02, .045), (.02, .001)], q, "Rubber2", 12, "x")


def cabinet(L, x, y, w=.95, h=2.05, d=.5, body="DarkM", stripe="Team"):
    L.box((x, y, h / 2 + .04), (w, d, h), body, .025)
    for s in (-1, 1):
        L.box((x + s * w / 4, y - d / 2 - .008, h / 2 + .05), (w / 2 - .02, .03, h - .09), "Grey", .012); L.box((x + s * .045, y - d / 2 - .034, h / 2), (.018, .025, .34), "Steel", .006)
    L.box((x, y - d / 2 - .025, h - .22), (w - .03, .012, .16), stripe, .004)


def monitor(L, c, w=.62, h=.36, tilt=-6, rot=0, arm=True, frame="DarkM"):
    R = Rz(rot); r = math.radians(tilt); Rx = A([[1, 0, 0], [0, math.cos(r), -math.sin(r)], [0, math.sin(r), math.cos(r)]]); M = R @ Rx; P = lambda x, y, z: A(c, float) + M @ A([x, y, z], float)
    L.box(c, (w, .035, h), frame, .010, M); q = [P(sx * (w / 2 - .012), -.0195, sz * (h / 2 - .012)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    SCREENS.setdefault(L.k, []).append(q)
    if arm:
        L.box(P(0, .06, -.05), (.05, .10, .05), frame, .008, M); L.tube([P(0, .10, -.05), A(c) + A([0, .10, -h / 2 - .12])], .016, "Steel", 8)


SCREENS = {}


def stool(L, x, y, c="Team"):
    L.rev([(.58, .001), (.58, .16), (.60, .185), (.64, .185), (.655, .16), (.655, .001)], (x, y, 0), c, 20); L.tube([[x, y, .06], [x, y, .58]], .022, "Steel", 10); L.rev([(.02, .001), (.02, .20), (.045, .20), (.06, .04), (.06, .001)], (x, y, 0), "DarkM", 20)
    L.rev([(.24, .135), (.25, .15), (.26, .135), (.25, .12), (.24, .135)], (x, y, 0), "Steel", 18)


def desk(L, x0, x1, y, mons):
    w = x1 - x0; xc = (x0 + x1) / 2
    L.box((xc, y, .98), (w, .62, .05), "DarkM", .015); L.box((xc, y - .30, .955), (w, .03, .07), "TeamA", .008)
    L.box((xc, y + .24, .50), (w - .06, .06, .90), "Team", .02)
    for x in (x0 + .05, x1 - .05):
        L.box((x, y, .49), (.06, .56, .95), "Grey", .012)
    for x, z, ww, r in mons:
        monitor(L, (x, y + .06, z), ww, ww * .58, -4, r)
    for x, *_ in mons[:3]:
        L.box((x, y - .13, 1.018), (.34, .12, .018), "Grey", .005)
    # kulaklik askisi + kahve
    L.rev([(1.005, .001), (1.005, .034), (1.10, .040), (1.10, .034), (1.02, .030), (1.02, .001)], (x1 - .16, y - .16, 0), "White", 14)


def cone(L, x, y):
    L.box((x, y, .015), (.28, .28, .03), "TeamA", .01); L.rev([(.03, .105), (.20, .070)], (x, y, 0), "TeamA", 16); L.rev([(.20, .070), (.29, .050)], (x, y, 0), "White", 16); L.rev([(.29, .050), (.42, .022), (.43, .001)], (x, y, 0), "TeamA", 16)


def jack(L, x, y, rot):
    R = Rz(rot); P = lambda a: [A([x, y, 0]) + R @ A(q, float) for q in a]
    L.box(P([[0, 0, .09]])[0], (.30, .55, .10), "Team", .03, R); L.tube(curve(P([[0, -.25, .10], [0, -.75, .55], [0, -1.05, .98]]), 10), .020, "Steel", 8); L.tube(P([[-.20, -1.06, 1.0], [.20, -1.06, 1.0]]), .024, "Rubber2", 10)
    for s in (-1, 1):
        L.rev([(-.025, .001), (-.025, .07), (.025, .07), (.025, .001)], P([[s * .17, -.18, .07]])[0], "Rubber2", 14, "x")
    L.box(P([[0, .27, .16]])[0], (.42, .10, .05), "DarkM", .015, R)


def extinguisher(L, x, y):
    L.rev([(.02, .001), (.02, .075), (.05, .085), (.42, .085), (.50, .05), (.53, .025), (.56, .025), (.56, .001)], (x, y, 0), "Red", 16); L.box((x, y, .59), (.04, .13, .03), "DarkM", .008); L.tube(curve([[x, y - .05, .58], [x, y - .13, .50], [x, y - .12, .25]], 8), .012, "Rubber2", 6)


def bottles(L, x, y, n=2):
    for k in range(n):
        L.rev([(.02, .001), (.02, .10), (.05, .11), (1.15, .11), (1.28, .07), (1.32, .035), (1.40, .035), (1.40, .001)], (x + k * .26, y, 0), "Grey" if k % 2 else "Team2", 16)
    L.box((x + .13 * (n - 1), y - .10, .72), (.26 * n + .02, .03, .06), "Steel", .008)


def trophy(L, x, y, z, s=1.0):
    P = [(0, .001), (0, .062), (.03, .060), (.045, .022), (.09, .014), (.13, .020), (.17, .055), (.24, .078), (.31, .082), (.31, .074), (.22, .060), (.17, .001)]
    L.rev([(a * s, b * s) for a, b in P], (x, y, z), "Gold", 18)
    for sg in (-1, 1):
        L.tube(curve([[x + sg * .078 * s, y, z + .28 * s], [x + sg * .125 * s, y, z + .25 * s], [x + sg * .10 * s, y, z + .18 * s], [x + sg * .055 * s, y, z + .17 * s]], 10), .007 * s, "Gold", 6)


def plant(L, x, y):
    L.rev([(0, .001), (0, .13), (.30, .17), (.30, .15), (.27, .001)], (x, y, 0), "White", 18); rng = np.random.default_rng(3)
    for k in range(13):
        a = k * 2.4; ln = .35 + .25 * rng.random(); e = .7 + .5 * rng.random(); M = []
        for u in np.linspace(0, 1, 6):
            r = ln * u * math.cos(e) * 1.0 + .03; z = .28 + ln * 1.5 * u * math.sin(e) - .28 * u * u; w = .055 * math.sin(math.pi * min(1, .12 + u * .88)); t = A([-math.sin(a), math.cos(a), 0]); c = A([x + math.cos(a) * r, y + math.sin(a) * r, z])
            M.append([c - t * w, c + A([0, 0, .012]), c + t * w])
        shell(L["Leaf"], M, .003, "Leaf")


# ============================================================== seviye icerigi
# Orta (|x| < 1.6) bos kalir: duvardaki dev sira numarasi oradadir. Esyalar iki yanda, duvar dibinde.
yb = BACK - .02
# --- 1: yerde lastik yigini, tek takim dolabi, yangin tupu
l1 = Lv(1); o12 = Lv(1, 2); o1 = Lv(1, 1)
for k, c in enumerate((None, "BlanketY", "BlanketR")):
    tyre(o12, (-2.62, yb - .50, .175 + .335 * k), "z", blanket=c)
chest(o12, (2.35, yb - .42, 0), body="Team2")
extinguisher(l1, 1.62, yb - .16)
# --- 2: ikinci yigin ve dolap, koni
o2 = Lv(2, 2); l2 = Lv(2)
for k, c in enumerate(("BlanketW", None)):
    tyre(o2, (-1.86, yb - .58, .175 + .335 * k), "z", blanket=c)
chest(o2, (3.55, yb - .42, 0), body="TeamA")
cone(l2, -3.35, yb - 1.35)
# --- 3: lastik rafi, muhendis masasi
l3 = Lv(3)
tyre_rack(l3, -3.72, yb - .46, 4, 2, ["BlanketR", "BlanketY", "BlanketW"])
desk(l3, 1.85, 3.75, yb - .62, [(2.22, 1.36, .62, 10), (2.82, 1.36, .62, 0), (3.42, 1.36, .62, -10)])
stool(l3, 2.32, yb - 1.35, "White"); stool(l3, 3.20, yb - 1.40, "TeamA")
# --- 4: zaman ekrani, tupler, uzak dolaplar
l4 = Lv(4)
monitor(l4, (2.84, yb - .10, 2.34), 1.52, .80, 0, 0, arm=False)
bottles(l4, 4.02, yb - .25, 2)
for x in (-5.0, -5.98, 5.1, 6.08):
    cabinet(l4, x, yb - .28)
# --- 5: rafin ustunde kupalar, bitki, kriko
l5 = Lv(5)
for x, sc_ in ((-3.42, 1.0), (-3.02, 1.35), (-2.55, 1.15), (-2.14, .9)):
    trophy(l5, x, yb - .46, 1.80, sc_)
l5.box((-2.78, yb - .46, 1.785), (1.92, .56, .03), "DarkM", .008)
plant(l5, -1.52, yb - .42)
jack(l5, 4.4, yb - 1.9, 150)

OBJ = {}
for (lo, hi), d in G.items():
    for m, g in d.items():
        if g.f:
            OBJ[g.name] = to_object(g); OBJ[g.name]["lo"], OBJ[g.name]["hi"] = lo, hi
# ekranlar: 0..1 UV
for (lo, hi), qs in SCREENS.items():
    me = bpy.data.meshes.new(f"g{lo}{hi}_Screen"); V = [p for q in qs for p in q]; me.from_pydata(V, [], [list(range(4 * k, 4 * k + 4)) for k in range(len(qs))]); me.materials.append(material("Screen"))
    uv = me.uv_layers.new(name="UVMap")
    for k in range(len(qs)):
        c = k % 4                      # 2x2 ekran atlasi
        big = np.linalg.norm(A(qs[k][1]) - A(qs[k][0])) > 1.4
        for j, (u, v) in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
            uv.data[4 * k + j].uv = ((u, v / 2) if big else (u / 2 + (c % 2) * .5, .5 + v / 2 if c < 2 else .5 + v / 2))
    o = bpy.data.objects.new(me.name, me); bpy.context.scene.collection.objects.link(o); o["lo"], o["hi"] = lo, hi; OBJ[o.name] = o
log("esya", len(OBJ), "nesne", sum(len(o.data.polygons) for o in OBJ.values()), "yuz")

# =============================================================== isik pisirme
sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = args.samples; sc.cycles.max_bounces = 5
try:
    pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "METAL"; pr.get_devices()
    for d in pr.devices:
        d.use = d.type != "CPU"
    sc.cycles.device = "GPU"
except Exception as e:
    print(e)
W = bpy.data.worlds.new("W"); sc.world = W; W.use_nodes = True; W.node_tree.nodes["Background"].inputs[0].default_value = (.45, .55, .8, 1); W.node_tree.nodes["Background"].inputs[1].default_value = .035
wm = bpy.data.materials.new("duvar"); wm.use_nodes = True; wm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.55, .55, .56, 1); wm.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1; wm.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0
PL = {}


def quad(name, P):
    me = bpy.data.meshes.new(name); me.from_pydata(P, [], [[0, 1, 2, 3]]); me.materials.append(wm); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); PL[name] = o


quad("floor", [(-9, -9, 0), (9, -9, 0), (9, BACK, 0), (-9, BACK, 0)]); quad("back", [(-9, BACK, 0), (9, BACK, 0), (9, BACK, 9), (-9, BACK, 9)])
LAMPS = []


def area(c, sx, sy, e, col=(1, .97, .93), rot=(0, 0, 0)):
    l = bpy.data.lights.new("a", "AREA"); l.shape = "RECTANGLE"; l.size, l.size_y, l.energy, l.color = sx, sy, e, col; o = bpy.data.objects.new("a", l); sc.collection.objects.link(o); o.location = c; o.rotation_euler = rot; LAMPS.append(o)


# parlak, yumusak isik: ustten buyuk softbox + onden dolgu
area((0, 1.2, 5.5), 9, 3.5, 620); area((-1.5, -6, 3.6), 7, 3, 330, rot=(math.radians(66), 0, 0)); area((-7.5, 1, 3), 3, 4, 120, (.85, .92, 1), (0, math.radians(-75), 0))


def level(n):
    for o in OBJ.values():
        o.hide_render = not (o["lo"] <= n <= o["hi"])


if not args.no_light:
    for o in OBJ.values():
        o.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT"); o.data.color_attributes.active_color_name = "Col"
    for o in OBJ.values():
        if "Screen" in o.name:
            continue
        level(o["hi"]); bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
        sc.render.bake.use_pass_direct = True; sc.render.bake.use_pass_indirect = True; sc.render.bake.use_pass_color = False
        bpy.ops.object.bake(type="DIFFUSE", target="VERTEX_COLORS")
    log("nokta isigi", {n: round(float(np.mean([v.color[0] for v in OBJ[n].data.color_attributes["Col"].data])), 2) for n in list(OBJ)[:6] if "Screen" not in n})
    for o in OBJ.values():            # 0..4 araligini 0..1'e karekokle sikistir
        ca = o.data.color_attributes.get("Col")
        if ca:
            c = np.empty(len(o.data.vertices) * 4, np.float32); ca.data.foreach_get("color", c); c = c.reshape(-1, 4); c[:, :3] = np.sqrt(np.clip(c[:, :3] / 4, 0, 1)); c[:, 3] = 1; ca.data.foreach_set("color", c.ravel())
for o in list(PL.values()):
    bpy.data.objects.remove(o)
for o in OBJ.values():
    o.hide_render = False
bpy.ops.export_scene.gltf(filepath=OUT + "/garage_raw.glb", export_format="GLB", export_yup=True, export_extras=True, export_vertex_color="ACTIVE", export_materials="EXPORT", export_image_format="NONE", export_animations=False, export_cameras=False, export_lights=False)
log("glb", os.path.getsize(OUT + "/garage_raw.glb") // 1024, "KB")
