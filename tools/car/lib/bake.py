"""Nokta rengi: R = ortam golgesi (Cycles), G = bolge kodu / 16, B = karbon maskesi."""
import re
import bpy
import numpy as np


def zone_attr(o):
    me = o.data
    if "Col" in me.color_attributes or o.get("decal"):
        return
    me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    n = len(me.vertices); c = np.ones((n, 4), np.float32); c[:, 1] = float(o.get("zone", 0)) / 16; c[:, 2] = 0
    me.color_attributes["Col"].data.foreach_set("color", c.ravel()); me.color_attributes.active_color_name = "Col"


def ao(OBJ, samples, log):
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = samples; sc.cycles.use_denoising = False
    try:
        pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "METAL"; pr.get_devices()
        for d in pr.devices:
            d.use = d.type != "CPU"
        sc.cycles.device = "GPU"
    except Exception as e:
        print("GPU yok:", e)
    sc.world = sc.world or bpy.data.worlds.new("W"); sc.world.light_settings.distance = .55
    bpy.ops.mesh.primitive_plane_add(size=14); gp = bpy.context.object; gp.name = "_zemin"
    ph = lambda name: (lambda m: int(m.group(1)) if m else 0)(re.search(r"_(\d)(?:_|$)", name))
    fam = lambda name: "suspension" if name.startswith(("brake_", "cover_", "suspension_")) else re.sub(r"_\d.*", "", name).replace("flapFront", "frontWing").replace("flapRear", "rearWing")
    done = {}
    for name, o in OBJ.items():
        if o.get("decal"):
            o.hide_render = True
    for name, o in OBJ.items():
        if o.get("decal") or o.data.name in done:
            continue
        n, f = ph(name), fam(name)
        for q, p in OBJ.items():
            if p.get("decal"):
                continue
            k = ph(q); p.hide_render = not (k == 0 or (fam(q) == f and n and k == n) or (not (fam(q) == f and n) and k == 3))
        me = o.data; old = np.empty(len(me.vertices) * 4, np.float32); me.color_attributes["Col"].data.foreach_get("color", old); old = old.reshape(-1, 4)
        bpy.ops.object.select_all(action="DESELECT"); o.hide_render = False; o.select_set(True); bpy.context.view_layer.objects.active = o
        me.color_attributes.active_color_name = "Col"
        bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
        new = np.empty_like(old).ravel(); me.color_attributes["Col"].data.foreach_get("color", new); new = new.reshape(-1, 4)
        r = np.clip(new[:, 0], 0, 1)
        # hafif yumusatma: komsu ortalamasi
        E = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get("vertices", E); E = E.reshape(-1, 2)
        for _ in range(2):
            s = r.copy(); c = np.ones_like(r)
            np.add.at(s, E[:, 0], r[E[:, 1]]); np.add.at(s, E[:, 1], r[E[:, 0]]); np.add.at(c, E[:, 0], 1); np.add.at(c, E[:, 1], 1); r = s / c
        old[:, 0] = r
        me.color_attributes["Col"].data.foreach_set("color", old.ravel()); done[me.name] = 1
    bpy.data.objects.remove(gp)
    log("AO", len(done), "mesh")
