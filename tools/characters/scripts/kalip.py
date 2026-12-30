"""The fallen cloth becomes something a phone can draw (Blender, headless): blender -b -P kalip.py -- CUT BODY DIR [--tris 12000]
Reads CUT_BODY_tam.npz (giysi.py ek): the fine cloth and the pieces sewn onto it. Writes CUT_BODY_kumas.npz: a light mesh with its places in the pictures, for every point the place on the body it was cut for,
CUT_BODY_normal.png (the fine folds) and CUT_BODY_ao.png (how much light reaches the folds)."""
import sys, time, argparse, numpy as np, bpy, bmesh
from mathutils.kdtree import KDTree
ap = argparse.ArgumentParser(); ap.add_argument("cut"); ap.add_argument("body"); ap.add_argument("dir"); ap.add_argument("--tris", type=int, default=12000); ap.add_argument("--fast", action="store_true"); A = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
d = np.load(f"{A.dir}/{A.cut}_{A.body}_tam.npz"); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.preferences.addon_enable(module="cycles"); sc = bpy.context.scene; t0 = time.time()


def mesh(name, v, f): me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], f.tolist()); me.validate(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool)); return o


def only(*o):
    for x in bpy.data.objects: x.select_set(x in o)
    bpy.context.view_layer.objects.active = o[0]


# ---- fewer triangles, more where it bends
hv, hq, hp = d["v"].astype(float), d["q"], d["p"].astype(float); high = mesh("high", hv, hq); low = mesh("low", hv, hq); m = low.modifiers.new("d", "DECIMATE"); m.ratio = A.tris / (2 * len(hq)); m.use_collapse_triangulate = True; only(low); bpy.ops.object.modifier_apply(modifier="d")
me = low.data; lv = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", lv); lv = lv.reshape(-1, 3).astype(float); lt = np.array([p.vertices[:] for p in me.polygons])
# the place on the body a point was cut for: from the points of the fine cloth around it (they are the same ones, moved a little)
kd = KDTree(len(hv)); [kd.insert(c, i) for i, c in enumerate(hv)]; kd.balance(); P = np.zeros((len(lv), 3))
for i, c in enumerate(lv): n = kd.find_n(c, 4); w = np.array([1 / (x[2] + 2e-4) ** 2 for x in n]); P[i] = (hp[[x[1] for x in n]] * w[:, None]).sum(0) / w.sum()
# ---- pieces that were sewn on
V, T, K, X, C = [lv], [lt], [np.zeros(len(lv), int)], [np.c_[P, np.zeros(len(lv))]], []
c = P[lt].mean(1); side = np.where(c[:, 0] > 0, 0, 1); own = d["arm"]; near = np.array([own[[x[1] for x in kd.find_n(q, 3)]].mean() for q in lv]); armed = near[lt].mean(1) > .5; axis = d["axis"]; my, waist, hip = (float(d[k]) for k in ("my", "waist", "hip")); front = c[:, 1] < my; legs = c[:, 2] < hip - .035
chart = np.where(armed, 20 + side, np.where(c[:, 2] > waist, 0 + ~front, np.where(legs, 4 + 2 * side + ~front, 2 + ~front))); C.append(chart); n = len(lv)
for i in range(int(d["pieces"])):
    v, t, x = d[f"v{i}"].astype(float), d[f"t{i}"], d[f"x{i}"].astype(float); V.append(v); T.append(t + n); K.append(np.full(len(v), int(d[f"k{i}"]))); X.append(x); C.append(100 + i * 10 + d[f"c{i}"]); n += len(v)
V, T, K, X, C = (np.concatenate(x) for x in (V, T, K, X, C)); all_ = mesh("all", V, T); me = all_.data; assert len(me.polygons) == len(T), (len(me.polygons), len(T)); bpy.data.objects.remove(low)
# specks of one chart inside another go to their neighbours
bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); near = [[x.index for e in f.edges for x in e.link_faces if x is not f] for f in bm.faces]
for _ in range(8):
    new = C.copy()
    for i, q in enumerate(near):
        if len(q) < 2: continue
        k_, m_ = np.unique(C[q], return_counts=True)
        if m_.max() >= 2 and k_[m_.argmax()] != C[i]: new[i] = k_[m_.argmax()]
    C = new
bm.free()
# ---- unfolding: seams where two charts meet; a sleeve is opened along its under side
uv = me.uv_layers.new(name="UVMap"); bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
for e in bm.edges:
    f = [x.index for x in e.link_faces]
    if len(f) == 2 and C[f[0]] != C[f[1]]: e.seam = True
    elif len(f) == 2 and C[f[0]] in (20, 21):                                    # under side of the arm: where the angle jumps
        p = X[[v.index for v in e.verts], :3]; p = np.abs(p * [1, 0, 0]) + p * [0, 1, 1] - axis[0]; far = np.array([-axis[1][2], 0, axis[1][0]]); w = [X[T[x], :3].mean(0) for x in f]; a = [np.arctan2((np.abs(z[0]) - axis[0][0]) * far[0] + (z[2] - axis[0][2]) * far[2], z[1] - axis[0][1] - 0) for z in w]; s = [z[1] - axis[0][1] for z in w]; under = all(((np.abs(z[0]) - axis[0][0]) * far[0] + (z[2] - axis[0][2]) * far[2]) < 0 for z in w)
        mid = float(np.interp((np.array([np.abs(w[0][0]), w[0][1], w[0][2]]) - axis[0]) @ axis[1], [0, .43], d["armmid"])); s = [z[1] - mid for z in w]; e.seam = bool(under and s[0] * s[1] < 0)
bm.to_mesh(me); bm.free(); only(all_); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.unwrap(method="MINIMUM_STRETCH", iterations=40, margin=0.0) if not A.fast else bpy.ops.uv.unwrap(method="ANGLE_BASED", margin=0.0); bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode="OBJECT")
u = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get("uv", u); u = u.reshape(-1, 2); poly = np.repeat(np.arange(len(T)), 3); size = d["scale"]; f = np.array([size[1] if c in (4, 5, 6, 7) else size[2] if c in (2, 3) else size[0] for c in C]); f = np.where(C >= 100, d["pscale"][np.clip((C - 100) // 10, 0, None)] if int(d["pieces"]) else 1, f)
u *= f[poly][:, None]; me.uv_layers[0].data.foreach_set("uv", u.ravel()); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=.0035, shape_method="CONCAVE" if not A.fast else "AABB"); bpy.ops.object.mode_set(mode="OBJECT"); me.uv_layers[0].data.foreach_get("uv", u := u.ravel()); u = u.reshape(-1, 2); print("KALIP", "nokta", len(V), "ucgen", len(T), "dolu", round(float(np.abs(np.cross(u[1::3] - u[0::3], u[2::3] - u[0::3])).sum() / 2), 2), "sn", round(time.time() - t0, 1), flush=True)
nl = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("normal", nl); nl = nl.reshape(-1, 3); np.savez_compressed(f"{A.dir}/{A.cut}_{A.body}_kumas.npz", v=V.astype(np.float32), t=T, k=K, x=X.astype(np.float32), c=C, u=u, n=nl)
# ---- the folds of the fine cloth as a picture
sc.render.engine = "CYCLES"; sc.cycles.samples = 1; sc.cycles.use_denoising = False
try: pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "METAL"; pr.get_devices(); [setattr(x, "use", True) for x in pr.devices]; sc.cycles.device = "GPU"
except Exception as e: print("CPU", e)
S = 2048; im = bpy.data.images.new("n", S, S); im.colorspace_settings.name = "Non-Color"; mt = bpy.data.materials.new("m"); mt.use_nodes = True; k = mt.node_tree.nodes.new("ShaderNodeTexImage"); k.image = im; mt.node_tree.nodes.active = k; me.materials.append(mt); hm = high.modifiers.new("s", "SUBSURF"); hm.render_levels = hm.levels = 1
extra = [mesh(f"p{i}", d[f"v{i}"].astype(float), d[f"t{i}"]) for i in range(int(d["pieces"]))]; only(high, *extra) if extra else only(high); [x.select_set(True) for x in (high, *extra, all_)]; bpy.context.view_layer.objects.active = all_; b = sc.render.bake; b.use_selected_to_active = True; b.cage_extrusion = .004; b.max_ray_distance = .012; b.margin = 14; b.margin_type = "EXTEND"; b.normal_space = "TANGENT"; bpy.ops.object.bake(type="NORMAL"); im.filepath_raw = f"{A.dir}/{A.cut}_{A.body}_normal.png"; im.file_format = "PNG"; im.save()
[bpy.data.objects.remove(x) for x in extra]; sc.world = bpy.data.worlds.new("w"); sc.world.light_settings.distance = .16; sc.cycles.samples = 64; ia = bpy.data.images.new("a", 1024, 1024); ia.colorspace_settings.name = "Non-Color"; k.image = ia; b.margin = 8; [x.select_set(x in (high, all_)) for x in bpy.data.objects]; b.use_selected_to_active = False; only(all_); bpy.data.objects.remove(high); all_.select_set(True); bpy.context.view_layer.objects.active = all_; bpy.ops.object.bake(type="AO"); ia.filepath_raw = f"{A.dir}/{A.cut}_{A.body}_ao.png"; ia.file_format = "PNG"; ia.save(); print("PISTI", A.cut, A.body, "sn", round(time.time() - t0, 1), flush=True)
