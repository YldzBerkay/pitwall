"""Pit Wall aracini bastan uretir.

  Blender -b --factory-startup -P tools/car/build_car.py -- [--no-ao] [--out DOSYA.glb] [--only frontWing,floor]

Cikti: tools/car/out/car_raw.glb  (web/build.mjs bunu sikistirip stage.html'e gomer)
"""
import argparse
import math
import os
import sys
import time

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
from lib import geo, dims, core, wings, body, decals, bake        # noqa: E402
from lib.geo import A, Geo, empty, to_object                      # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--no-ao", action="store_true")
ap.add_argument("--samples", type=int, default=64)
ap.add_argument("--out", default=os.path.join(HERE, "out", "car_raw.glb"))
ap.add_argument("--only", default="")
args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
T0 = time.time()
log = lambda *a: print("[car %.1fs]" % (time.time() - T0), *a, flush=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
root = empty("car")
OBJ = {}


def put(g, parent, origin=(0, 0, 0), **kw):
    if not g.f:
        return None
    o = to_object(g, parent, origin, xs=dims.XS, **kw)
    OBJ[o.name] = o
    return o


# ---------------------------------------------------------------------- core
C = empty("core", parent=root)
g = Geo("core_tub", zone=0, sharp=50); edge = core.build_tub(g); put(g.mirror(), C)
g = Geo("core_cockpit", zone=0, sharp=45); core.build_cockpit(g, edge); put(g, C)
g = Geo("core_halo", zone=8, sharp=60); core.build_halo(g); put(g, C)
gh, gv, gs = Geo("core_helmet", sharp=60), Geo("core_visor", sharp=60), Geo("core_suit", sharp=60)
core.build_driver(gh, gv, gs)
put(gh, C, keep=core.HC[0]); put(gv, C, keep=core.HC[0]); put(gs, C)
g = Geo("core_mirrors", zone=9, sharp=45); core.build_mirrors(g); put(g, C)
g, gl = Geo("core_tail", sharp=40), Geo("core_rainlight", sharp=40); core.build_tail(g, gl); put(g, C); put(gl, C)
g = Geo("core_details", sharp=50); core.build_details(g); put(g, C)
log("core")

# --------------------------------------------------------------- tekerlekler
WH = {}
for ax, x, yc, w in (("F", dims.XF, dims.YF, dims.WF), ("R", dims.XR, dims.YR, dims.WR)):
    ty = core.build_tyre("tyre_" + ax, w); rm = core.build_rim("rim_" + ax, w); sp = core.build_spokes("spokes_" + ax, w)
    to, ro, so = (to_object(q, rs=dims.RS) for q in (ty, rm, sp))
    for sd, s in (("L", 1), ("R", -1)):
        hub = empty(f"hub_{ax}{sd}", (x * dims.XS, s * yc, dims.R), root)      # on hub'lar direksiyonla doner
        if s < 0:
            hub.rotation_euler = (0, 0, math.pi)
        wn = empty(f"wheel_{ax}{sd}", (0, 0, 0)); wn.parent = hub; wn.location = (0, 0, 0)
        for src in (to, ro, so):
            o = bpy.data.objects.new(f"{src.name.replace('_' + ax, '')}_{ax}{sd}", src.data); bpy.context.scene.collection.objects.link(o)
            o.parent = wn; OBJ[o.name] = o
        WH[ax + sd] = (hub, wn)
    for q in (to, ro, so):
        bpy.data.objects.remove(q)
log("wheels")

# ----------------------------------------------------------------- parcalar
PARTS = ["frontWing", "floor", "sidepod", "rearWing", "suspension", "powerUnit"]
only = [p for p in args.only.split(",") if p] or PARTS
for part in only:
    for n in range(1, 6):
        E = empty(f"{part}_{n}", parent=root)
        if part in ("frontWing", "rearWing"):
            gg, fl, pv = (wings.front_wing if part == "frontWing" else wings.rear_wing)(n)
            gg.name = f"{part}_{n}_body"; put(gg, E); put(fl, E, pv)
        elif part == "floor":
            gg = body.floor(n); gg.name = f"floor_{n}_body"; put(gg, E)
        elif part == "sidepod":
            gg = body.sidepod(n); gg.name = f"sidepod_{n}_body"; put(gg, E)
        elif part == "powerUnit":
            gg = body.power_unit(n); gg.name = f"powerUnit_{n}_body"; put(gg, E)
        else:
            gg, br, cov = body.suspension(n); gg.name = f"suspension_{n}_arms"; put(gg, E)
            for ax in "FR":
                for q, tag, par in ((br[ax], "brake", 0), (cov[ax], "cover", 1)):
                    if not q.f:
                        continue
                    src = to_object(q, rs=dims.RS)
                    for sd in "LR":
                        o = bpy.data.objects.new(f"{tag}_{n}_{ax}{sd}", src.data); bpy.context.scene.collection.objects.link(o)
                        o.parent = WH[ax + sd][par]; o["zone"] = q.zone; OBJ[o.name] = o
                    bpy.data.objects.remove(src)
    log(part)
bpy.context.view_layer.update()

decals.build(OBJ, root, only)
log("decals")
for o in OBJ.values():
    bake.zone_attr(o)
if not args.no_ao:
    bake.ao(OBJ, args.samples, log)
tris = {}
for o in bpy.data.objects:
    if o.type == "MESH":
        o.data.calc_loop_triangles(); tris[o.name] = len(o.data.loop_triangles)
vis = sum(v for k, v in tris.items() if not any(f"_{n}" in k for n in (1, 2, 3, 4)))
log("tris evre5 arac:", vis, "toplam:", sum(tris.values()))
top = sorted(((v, k) for k, v in tris.items()), reverse=True)[:14]
log(top)
os.makedirs(os.path.dirname(args.out), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=args.out, export_format="GLB", export_yup=True, export_apply=False, export_extras=True,
                          export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_materials="EXPORT", export_image_format="NONE",
                          export_animations=False, export_skins=False, export_morph=False, export_tangents=False, export_cameras=False, export_lights=False)
log("glb", os.path.getsize(args.out) // 1024, "KB")
