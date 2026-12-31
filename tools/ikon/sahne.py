"""The icon's scene, filmed in Blender: our own car on a wet night track under the five start lights, and the name in three dimensions.

  Blender -b --factory-startup -P sahne.py -- OUT_DIR [--samples 160] [--size 1100] [--only back,front,wide,name]

back.png  the track, the lights and the car
front.png the outline of the car and the sparks
wide.png  the same track without the car, seen wider: Android moves it behind the rest
name.png  the three letters alone, on nothing (only when asked for)
The person comes from the game's own characters (ikon.mjs) and is put between the two.
Needs tools/car/out/car_raw.glb (tools/car/build_car.py makes it).
"""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
argv = sys.argv[sys.argv.index("--") + 1:]
OUT = Path(argv[0])


def arg(name, default):
    return argv[argv.index(name) + 1] if name in argv else default


SAMPLES, SIZE, ONLY, WORD = int(arg("--samples", 160)), int(arg("--size", 1100)), arg("--only", ""), arg("--word", "RPM")
MID = -2.05  # where the middle lamp hangs, seen from the camera
RED, WHITE, BLACK = (0.62, 0.012, 0.010), (0.86, 0.87, 0.88), (0.006, 0.007, 0.010)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


def material(name, colour, metallic=0.0, rough=0.4, coat=0.0, glow=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if b is None:
        m.node_tree.nodes.clear()
        b = m.node_tree.nodes.new("ShaderNodeBsdfPrincipled")
        o = m.node_tree.nodes.new("ShaderNodeOutputMaterial")
        m.node_tree.links.new(b.outputs[0], o.inputs[0])
    for link in list(m.node_tree.links):
        if link.to_node == b:
            m.node_tree.links.remove(link)
    b.inputs["Base Color"].default_value = (*colour, 1)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.04
    if glow:
        b.inputs["Emission Color"].default_value = (*colour, 1)
        b.inputs["Emission Strength"].default_value = glow
    return m, b


def emitter(name, colour, strength, seen=None):
    """seen: how strong it looks to the camera itself, so that a bright lamp stays red"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    e, o = t.nodes.new("ShaderNodeEmission"), t.nodes.new("ShaderNodeOutputMaterial")
    e.inputs[0].default_value, e.inputs[1].default_value = (*colour, 1), strength
    t.links.new(e.outputs[0], o.inputs[0])
    if seen is not None:
        path, mix = t.nodes.new("ShaderNodeLightPath"), t.nodes.new("ShaderNodeMix")
        mix.inputs[2].default_value, mix.inputs[3].default_value = strength, seen
        t.links.new(path.outputs["Is Camera Ray"], mix.inputs[0])
        t.links.new(mix.outputs[0], e.inputs[1])
    return m


def ball(at, r, mat, seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=at, segments=seg, ring_count=seg // 2)
    o = bpy.context.object
    o.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return o


def box(at, size, mat, turn=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=turn)
    o = bpy.context.object
    o.scale = size
    o.data.materials.append(mat)
    if bevel:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments = bevel, 3
    return o


def area(at, to, size, power, colour):
    d = bpy.data.lights.new("area", "AREA")
    d.shape, d.size, d.size_y, d.energy, d.color = "RECTANGLE", size[0], size[1], power, colour
    o = bpy.data.objects.new("area", d)
    o.location = at
    o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    S.collection.objects.link(o)
    return o


def camera(at, to, lens, roll=0.0, focus=None, stop=2.0):
    d = bpy.data.cameras.new("cam")
    d.lens, d.sensor_width = lens, 36
    o = bpy.data.objects.new("cam", d)
    o.location = at
    q = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y")
    o.rotation_euler = q.to_euler()
    o.rotation_euler.rotate_axis("Z", math.radians(roll))
    if focus:
        d.dof.use_dof = True
        d.dof.focus_distance = (Vector(focus) - Vector(at)).length
        d.dof.aperture_fstop = stop
    S.collection.objects.link(o)
    S.camera = o
    return o


def set_up(clear):
    r = S.render
    r.engine = "CYCLES"
    r.resolution_x = r.resolution_y = SIZE
    r.film_transparent = clear
    r.image_settings.file_format, r.image_settings.color_mode = "PNG", "RGBA" if clear else "RGB"
    c = S.cycles
    c.samples, c.use_denoising, c.max_bounces, c.sample_clamp_indirect = SAMPLES, True, 8, 6
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        c.device = "GPU"
    except Exception as e:  # noqa: BLE001 - a machine without a graphics card still draws, only slower
        print("GPU yok:", e)
    S.view_settings.view_transform = "Khronos PBR Neutral"
    S.view_settings.exposure = 0.0


def world(colour, strength):
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (*colour, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = strength
    S.world = w


# ── the car ──
def car():
    bpy.ops.import_scene.gltf(filepath=str(ROOT / "tools/car/out/car_raw.glb"))
    for o in list(bpy.data.objects):
        n = o.name
        old = any(f"_{k}_" in n or n.endswith(f"_{k}") for k in (1, 2, 3, 4))
        if o.type == "MESH" and (old or n.startswith(("sponsor", "number"))):
            bpy.data.objects.remove(o, do_unlink=True)
    material("Carbon", (0.012, 0.013, 0.016), 0.25, 0.32, 0.6)
    material("Dark", (0.008, 0.008, 0.010), 0.0, 0.5)
    material("Rubber", (0.012, 0.012, 0.013), 0.0, 0.62)
    material("Metal", (0.55, 0.56, 0.58), 1.0, 0.25)
    material("Rim", (0.02, 0.02, 0.024), 0.9, 0.28)
    material("Suit", (0.03, 0.03, 0.035), 0.0, 0.7)
    material("Helmet", WHITE, 0.0, 0.18, 1.0)
    material("Visor", (0.9, 0.35, 0.04), 1.0, 0.08, 1.0)
    material("TyreBand", (0.95, 0.03, 0.02), 0.0, 0.4, 0.0, 0.7)
    material("Light", (1.0, 0.05, 0.03), 0.0, 0.3, 0.0, 14)
    # Paint: red in front, black behind, parted by a slanting white line; a white band over the nose.
    m, b = material("Paint", RED, 0.15, 0.24, 1.0)
    t = m.node_tree
    N = t.nodes.new
    geo, sep = N("ShaderNodeNewGeometry"), N("ShaderNodeSeparateXYZ")
    t.links.new(geo.outputs["Position"], sep.inputs[0])

    def math_node(op, a, c, clamp=False):
        n = N("ShaderNodeMath")
        n.operation, n.use_clamp = op, clamp
        for i, v in enumerate((a, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                t.links.new(v, n.inputs[i])
        return n.outputs[0]

    def mix(f, a, c):
        n = N("ShaderNodeMix")
        n.data_type = "RGBA"
        t.links.new(f, n.inputs[0])
        for i, v in ((6, a), (7, c)):
            if isinstance(v, tuple):
                n.inputs[i].default_value = (*v, 1)
            else:
                t.links.new(v, n.inputs[i])
        return n.outputs[2]

    slant = math_node("ADD", sep.outputs[0], math_node("MULTIPLY", sep.outputs[2], 1.1))
    side = math_node("ABSOLUTE", sep.outputs[1], None)
    back = math_node("LESS_THAN", slant, -0.10)
    line = math_node("MULTIPLY", math_node("LESS_THAN", slant, 0.02), math_node("GREATER_THAN", slant, -0.10))
    band = math_node("MULTIPLY", math_node("LESS_THAN", side, 0.062), math_node("GREATER_THAN", slant, 0.02))
    colour = mix(band, RED, WHITE)
    colour = mix(back, colour, BLACK)
    colour = mix(line, colour, WHITE)
    t.links.new(colour, b.inputs["Base Color"])


# ── the track ──
def track():
    bpy.ops.mesh.primitive_plane_add(size=160, location=(0, 0, 0))
    ground = bpy.context.object
    m, b = material("Asphalt", (0.012, 0.013, 0.017), 0.0, 0.3)
    t = m.node_tree
    N = t.nodes.new
    pos, stretch = N("ShaderNodeNewGeometry"), N("ShaderNodeMapping")
    # Drawn out along the road: the ground flies past.
    stretch.inputs["Scale"].default_value = (0.10, 1.5, 1.0)
    wide, fine, ramp, bump = N("ShaderNodeTexNoise"), N("ShaderNodeTexNoise"), N("ShaderNodeValToRGB"), N("ShaderNodeBump")
    wide.inputs["Scale"].default_value, wide.inputs["Detail"].default_value = 1.4, 4
    fine.inputs["Scale"].default_value, fine.inputs["Detail"].default_value = 34, 3
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.40, (0.05, 0.05, 0.05, 1)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.66, (0.42, 0.42, 0.42, 1)
    bump.inputs["Strength"].default_value = 0.10
    t.links.new(pos.outputs["Position"], stretch.inputs[0])
    for n in (wide, fine):
        t.links.new(stretch.outputs[0], n.inputs["Vector"])
    t.links.new(wide.outputs[0], ramp.inputs[0])
    t.links.new(ramp.outputs[0], b.inputs["Roughness"])
    t.links.new(fine.outputs[0], bump.inputs["Height"])
    t.links.new(bump.outputs[0], b.inputs["Normal"])
    ground.data.materials.append(m)
    white, red = material("KerbW", (0.75, 0.75, 0.75), 0, 0.3, 0.5)[0], material("KerbR", (0.55, 0.02, 0.015), 0, 0.3, 0.5)[0]
    for i in range(-30, 14):
        box((i * 1.1, -3.1, 0.02), (1.1, 0.62, 0.07), red if i % 2 else white)
        box((i * 1.1, 4.4, 0.02), (1.1, 0.62, 0.07), white if i % 2 else red)


# ── the gantry with its five lights, and the grandstands far behind ──
def lights():
    steel, black = material("Steel", (0.08, 0.085, 0.10), 0.8, 0.35)[0], material("Panel", (0.006, 0.006, 0.008), 0, 0.35, 0.6)[0]
    lamp, x, z = emitter("Lamp", (1.0, 0.012, 0.008), 9, 1.15), -4.6, 5.35
    box((x - 0.35, MID, z + 1.02), (0.2, 16, 0.2), steel)
    box((x - 0.35, MID, z - 0.98), (0.16, 16, 0.16), steel)
    for i in range(5):
        y = MID + (i - 2) * 2.02
        box((x - 0.12, y, z), (0.3, 1.72, 1.78), black, bevel=0.14)
        ball((x + 0.02, y, z), 0.66, lamp, 48)
        bpy.ops.mesh.primitive_torus_add(location=(x + 0.05, y, z), rotation=(0, math.pi / 2, 0), major_radius=0.73, minor_radius=0.07)
        bpy.context.object.data.materials.append(steel)
    rnd = random.Random(7)
    cold, warm, hot_red = emitter("Cold", (0.30, 0.62, 1.0), 20, 5), emitter("Warm", (1.0, 0.56, 0.18), 20, 5), emitter("Hot", (1.0, 0.10, 0.05), 20, 4)
    for _ in range(120):
        side = rnd.choice((-1, 1))
        ball((rnd.uniform(-42, -16), side * rnd.uniform(4, 26), rnd.uniform(0.6, 11)), rnd.uniform(0.06, 0.20), rnd.choice((cold, warm, warm, hot_red)), 8)
    # Two rows of streaks along the road.
    for i in range(26):
        y = rnd.choice((-1, 1)) * rnd.uniform(5.2, 9)
        box((rnd.uniform(-22, -3), y, rnd.uniform(0.3, 2.4)), (rnd.uniform(3, 8), 0.02, rnd.uniform(0.012, 0.035)), rnd.choice((cold, warm, hot_red)))


def sparks():
    hot = emitter("Spark", (1.0, 0.42, 0.10), 60)
    rnd = random.Random(3)
    for _ in range(230):
        far = rnd.random() ** 1.5
        out = rnd.choice((-1, 1)) * (0.55 + far * rnd.uniform(0.2, 2.2))
        at = (0.4 - far * 5.0, out, 0.03 + far * rnd.uniform(0.0, 1.5))
        way = Vector((-1.0, out * 0.32, rnd.uniform(0.02, 0.42)))
        bpy.ops.mesh.primitive_cube_add(size=1, location=at)
        o = bpy.context.object
        o.scale = (rnd.uniform(0.05, 0.26), 0.007, 0.007)
        o.rotation_euler = way.to_track_quat("X", "Z").to_euler()
        o.data.materials.append(hot)


def CAM(lens=32):
    camera((4.72, 0.92, 0.70), (0.0, -0.42, 1.24), lens, roll=3, focus=(2.0, 0.2, 0.4), stop=0.7)


def front():
    """The car and the sparks alone: their outline cuts them out of the big picture, so that the person stands behind them."""
    car()
    sparks()
    world((1, 1, 1), 1.0)
    CAM()


def back(wide=False):
    if not wide:
        car()
        sparks()
    track()
    lights()
    world((0.003, 0.008, 0.020), 1.0)
    # From behind and both sides, so that every edge is drawn in light; a soft one in front to read the paint.
    area((-3.0, 4.6, 2.6), (0.4, 0, 0.5), (3.0, 1.2), 1300, (0.20, 0.62, 1.0))
    area((-2.6, -4.4, 2.4), (0.4, 0, 0.5), (3.0, 1.2), 1000, (1.0, 0.10, 0.10))
    area((4.6, 1.0, 5.2), (1.2, 0, 0.3), (4.0, 2.4), 900, (1.0, 0.94, 0.90))
    area((6.4, -2.4, 1.2), (1.6, 0, 0.4), (1.6, 0.8), 120, (1.0, 0.85, 0.78))
    # A little haze takes the light of the lamps.
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-10, 0, 6))
    air = bpy.context.object
    air.scale = (40, 60, 12.2)
    m = bpy.data.materials.new("Air")
    m.use_nodes = True
    m.node_tree.nodes.clear()
    v, o = m.node_tree.nodes.new("ShaderNodeVolumeScatter"), m.node_tree.nodes.new("ShaderNodeOutputMaterial")
    v.inputs["Color"].default_value, v.inputs["Density"].default_value, v.inputs["Anisotropy"].default_value = (0.9, 0.92, 1, 1), 0.0035, 0.55
    m.node_tree.links.new(v.outputs[0], o.inputs[1])
    air.data.materials.append(m)
    CAM(32 * 0.67 if wide else 32)


def name():
    bpy.ops.object.text_add(location=(0, 0, 0), rotation=(math.pi / 2, 0, 0))
    o = bpy.context.object
    d = o.data
    d.body, d.align_x, d.align_y = WORD, "CENTER", "CENTER"
    d.font = bpy.data.fonts.load(str(ROOT / "mobile/assets/fonts/Shoulders-Black.ttf"))
    d.size, d.shear, d.space_character = 2.6, 0.16, 0.99
    d.extrude, d.bevel_depth, d.bevel_resolution = 0.30, 0.045, 5
    face, edge, side = material("Face", (0.90, 0.91, 0.93), 0.0, 0.16, 1.0)[0], material("Edge", (0.80, 0.82, 0.86), 1.0, 0.10)[0], material("Side", (0.70, 0.010, 0.008), 0.35, 0.22, 1.0)[0]
    bpy.ops.object.convert(target="MESH")
    o = bpy.context.object
    for m in (face, edge, side):
        o.data.materials.append(m)
    front = min(v.co.z for v in o.data.vertices), max(v.co.z for v in o.data.vertices)
    for p in o.data.polygons:
        n = p.normal
        p.material_index = 0 if n.z > 0.98 and p.center.z > front[1] - 0.01 else 1 if n.z > 0.08 else 2
    o.rotation_euler = (math.radians(90 - 9), 0, math.radians(-13))
    world((0.03, 0.035, 0.05), 1.0)
    area((-5, -5, 4.5), (0, 0, 0), (4, 2), 620, (1.0, 0.97, 0.94))
    area((5.5, -2.5, 1.0), (0, 0, 0), (1.4, 4), 520, (1.0, 0.20, 0.14))
    area((-6, 1.5, 0.5), (0, 0, 0), (1.4, 4), 460, (0.25, 0.65, 1.0))
    area((0, -3.5, -4.5), (0, 0, 0), (6, 1.4), 260, (1.0, 0.25, 0.10))
    camera((0, -11.5, -1.0), (0, 0, 0), 70)


OUT.mkdir(parents=True, exist_ok=True)
for what in ("back", "front", "wide", "name"):
    if what not in (ONLY.split(",") if ONLY else ("back", "front", "wide")):
        continue
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.materials):
        bpy.data.materials.remove(m)
    {"back": back, "front": front, "wide": lambda: back(True), "name": name}[what]()
    set_up(what in ("front", "name"))
    S.render.filepath = str(OUT / f"{what}.png")
    bpy.ops.render.render(write_still=True)
    print("cizildi", what)
