"""Fewer triangles and a new layout for every KEEPDIR/*_tam.npz (Blender, headless): blender -b -P yalin_blender.py -- KEEPDIR [names]   -> <part>_az.npz: v, t, u (places per corner), n"""
import glob, os, sys, time, numpy as np, bpy
keep, *only = sys.argv[sys.argv.index("--") + 1:]; t0 = time.time()
for f in sorted(glob.glob(f"{keep}/*_tam.npz")):
    name = os.path.basename(f)[:-8]; out = f"{keep}/{name}_az.npz"
    if only and not any(o in name for o in only): continue
    if os.path.exists(out) and os.path.getmtime(out) > os.path.getmtime(f): continue
    bpy.ops.wm.read_factory_settings(use_empty=True); d = np.load(f); kind = str(d["kind"]); v, t = d["v"].astype(float), d["t"]; k = np.unique(t); m = np.full(len(v), -1); m[k] = np.arange(len(k)); v, t, w = v[k], m[t], d["w"][k]; key, first, back = np.unique(np.round(v, 5), axis=0, return_index=True, return_inverse=True); t = back.ravel()[t]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; v, w = v[first], w[first]
    me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], t.tolist()); me.validate(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True); g = o.vertex_groups.new(name="g")
    for q in np.unique(np.round(1 - w * .97, 2)): g.add(np.nonzero(np.round(1 - w * .97, 2) == q)[0].tolist(), float(q), "REPLACE")
    if kind == "hair":                                                             # made anew as one skin: walls that share an edge three times go, and the layers inside that nobody sees
        full, size = me.copy(), sum(p.area for p in me.polygons)
        for closed in (True, False, None):                                         # some cuts vanish when their holes are closed: then without that, and at last as they are
            if closed is None: o.data = full.copy(); break
            o.data = full.copy(); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
            if closed: bpy.ops.mesh.fill_holes(sides=0)
            bpy.ops.object.mode_set(mode="OBJECT"); r = o.modifiers.new("r", "REMESH"); r.mode = "VOXEL"; r.voxel_size = .0030; bpy.ops.object.modifier_apply(modifier="r")
            if sum(p.area for p in o.data.polygons) > .8 * size: break
        me = o.data; print("SAC", name, "kapali" if closed else "acik" if closed is False else "oldugu gibi", flush=True)
    want = int(d["tris"]); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.object.mode_set(mode="OBJECT"); ratio = min(1, want / len(me.polygons))
    if ratio < 1:
        md = o.modifiers.new("d", "DECIMATE"); md.ratio = ratio; md.use_collapse_triangulate = True
        if w.max() > 0: md.vertex_group = "g"; md.vertex_group_factor = 1.2 if kind == "skin" else .6
        bpy.ops.object.modifier_apply(modifier="d")
    if kind != "thing":
        bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.uv.smart_project(angle_limit=np.radians(72 if kind == "hair" else 66), island_margin=.0, area_weight=0., correct_aspect=True); bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=.004, shape_method="CONCAVE"); bpy.ops.object.mode_set(mode="OBJECT")
    me = o.data; me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool)); V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", V); T = np.array([p.vertices[:] for p in me.polygons]); N = np.empty(len(V), np.float32); me.vertices.foreach_get("normal", N); u = np.zeros((len(T) * 3, 2), np.float32)
    if kind != "thing": u = u.ravel(); me.uv_layers[0].data.foreach_get("uv", u); u = u.reshape(-1, 2)
    q = u.reshape(-1, 3, 2); fill = float(np.abs((q[:, 1, 0] - q[:, 0, 0]) * (q[:, 2, 1] - q[:, 0, 1]) - (q[:, 1, 1] - q[:, 0, 1]) * (q[:, 2, 0] - q[:, 0, 0])).sum() / 2); corners = len(np.unique(np.concatenate([T.reshape(-1, 1), np.round(u * 1e4)], 1), axis=0)); np.savez(out, v=V.reshape(-1, 3), t=T, n=N.reshape(-1, 3), u=u); print("AZ", name, len(t), "->", len(T), "nokta", corners, "dolu", round(fill, 2), "sn", round(time.time() - t0, 1), flush=True)
