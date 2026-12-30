"""Sponsor ve numara yamalari: panele isin dusurup yuzeye oturan, 0..1 UV'li kucuk izgaralar."""
import math
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from .geo import A, norm, material, lerp, pchip
from .body import PODS, cover_net
from .wings import SPOT
from .dims import XS


def bvh_of(obs):
    V, F = [], []
    for o in obs:
        b = len(V); mw = o.matrix_world
        V += [mw @ v.co for v in o.data.vertices]; F += [[b + i for i in p.vertices] for p in o.data.polygons]
    return BVHTree.FromPolygons(V, F)


def patch(name, bv, c, D, U, size, parent, nu=14, nv=5, lift=.0032, rot=0.0, reach=.35, zone=None, share=None):
    """c: tohum, D: yuzeyden disari bakis yonu, U: okuma yonu. share: ayni mesh'e eklenecek onceki yamalar."""
    c, D, U = A(c, float) * A([XS, 1, 1]), norm(D), norm(U)
    U = norm(U - (U @ D) * D); V = np.cross(D, U)      # U x V = D (disari)
    if rot:
        r = math.radians(rot); U, V = U * math.cos(r) + V * math.sin(r), V * math.cos(r) - U * math.sin(r)
    w, h = size; P, N, miss = [], [], 0
    for j in range(nv + 1):
        for i in range(nu + 1):
            q = c + U * (i / nu - .5) * w + V * (j / nv - .5) * h
            hit = bv.ray_cast(Vector(q + D * reach), Vector(-D), reach * 2)
            if hit[0] is None:
                miss += 1; P.append(None); N.append(None); continue
            n = A(hit[1]); n = n if n @ D > 0 else -n
            P.append(A(hit[0])); N.append(n)
    ok = [k for k in range(len(P)) if P[k] is not None]
    if miss:
        print(f"  ! {name}: {miss}/{len(P)} nokta yuzeyi bulamadi")
    if len(ok) < 4:
        return None
    for k in range(len(P)):
        if P[k] is None:
            m = min(ok, key=lambda o: abs(o % (nu + 1) - k % (nu + 1)) + abs(o // (nu + 1) - k // (nu + 1))); P[k] = P[m]; N[k] = N[m]
    P, N = A(P), A(N); Ng = N.reshape(nv + 1, nu + 1, 3)
    # normalleri yumusat, sonra kaldir
    for _ in range(2):
        Q = np.pad(Ng, ((1, 1), (1, 1), (0, 0)), mode="edge"); Ng = (Q[1:-1, 1:-1] * 2 + Q[:-2, 1:-1] + Q[2:, 1:-1] + Q[1:-1, :-2] + Q[1:-1, 2:]) / 6
    P = P + norm(Ng.reshape(-1, 3)) * lift
    F = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]
    uv = [(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    # gercek yuzey uzunlugundan en/boy
    G = P.reshape(nv + 1, nu + 1, 3); sw = np.linalg.norm(np.diff(G, axis=1), axis=2).sum(1).mean(); sh = np.linalg.norm(np.diff(G, axis=0), axis=2).sum(0).mean()
    return dict(name=name, P=P, F=F, uv=uv, parent=parent, aspect=sw / max(sh, 1e-6), zone=zone)


def emit(ps, OBJ):
    ps = [p for p in ps if p]
    if not ps:
        return
    p0 = ps[0]; V, F, UV = [], [], []
    for p in ps:
        b = len(V); V += p["P"].tolist(); F += [[b + i for i in f] for f in p["F"]]; UV += p["uv"]
    me = bpy.data.meshes.new(p0["name"]); par = p0["parent"]; o = bpy.data.objects.new(p0["name"], me); bpy.context.scene.collection.objects.link(o)
    inv = par.matrix_world.inverted()
    me.from_pydata([inv @ Vector(v) for v in V], [], F)
    me.materials.append(material("Decal"))
    l = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        poly.use_smooth = True
        for li in poly.loop_indices:
            l.data[li].uv = UV[me.loops[li].vertex_index]
    o.parent = par; o["zone_name"] = p0["zone"]; o["aspect"] = round(p0["aspect"], 3); o["decal"] = 1
    OBJ[o.name] = o


def build(OBJ, root, parts):
    X, Y, Z = A([1., 0, 0]), A([0, 1., 0]), A([0, 0, 1.])
    tub = bvh_of([OBJ["core_tub"]]); core = OBJ["core_tub"].parent
    nz = norm(A([.36, 0, 1]))
    emit([patch("sponsor_noseTop", tub, (2.235, 0, .40), nz, Y, (.150, .090), core, 8, 4, zone="noseTop")], OBJ)
    emit([patch("number_nose", tub, (1.86, 0, .52), nz, Y, (.185, .175), core, 8, 6, zone="numberNose")], OBJ)
    halo = bvh_of([OBJ["core_halo"]])
    emit([patch("sponsor_halo", halo, (.20, .32, .912), norm(A([-.08, 1, .15])), -X, (.27, .034), core, 14, 3, .0016, rot=-7, reach=.10, zone="halo"),
          patch("sponsor_halo", halo, (.20, -.32, .912), norm(A([-.08, -1, .15])), X, (.27, .034), core, 14, 3, .0016, rot=7, reach=.10, zone="halo")], OBJ)
    mir = bvh_of([OBJ["core_mirrors"]])
    emit([patch("sponsor_mirrors", mir, (.62, s * .640, .800), X, Y, (.120, .036), core, 8, 3, .0014, reach=.08, zone="mirrors") for s in (1, -1)], OBJ)
    for n in range(1, 6):
        if "frontWing" in parts:
            fl = OBJ[f"flapFront_{n}"]; bv = bvh_of([fl])
            q = SPOT[("front", n)]; r = math.radians(q["a"] + 6); D = norm(A([math.sin(r), 0, math.cos(r)])); m = .50 * q["c"]
            c = lambda s: (q["x"] - m * math.cos(math.radians(q["a"])), s * {1: .46, 2: .53, 3: .53, 4: .415, 5: .415}[n], q["z"] + m * math.sin(math.radians(q["a"])))
            emit([patch(f"sponsor_frontWingFlap_{n}", bv, c(s), D, Y, (.27 if n < 4 else .24, q["c"] * .60), fl, 14, 6, .0028, reach=.05, zone="frontWingFlap") for s in (1, -1)], OBJ)
        if "rearWing" in parts:
            fl = OBJ[f"flapRear_{n}"]; bv = bvh_of([fl])
            q = SPOT[("rear", n)]; r = math.radians(q["a"] + 4); m = .50 * q["c"]; D = norm(A([math.sin(r), 0, math.cos(r)])); c = (q["x"] - m * math.cos(math.radians(q["a"])), 0, q["z"] + m * math.sin(math.radians(q["a"])))
            emit([patch(f"sponsor_rearWingMain_{n}", bv, c, D, Y, (.62, q["c"] * .66), fl, 26, 6, .0030, reach=.07, zone="rearWingMain"),
                  patch(f"sponsor_rearWingMain_{n}", bv, c, -D, -Y, (.62, q["c"] * .66), fl, 26, 6, .0030, reach=.07, zone="rearWingMain")], OBJ)
            b = OBJ[f"rearWing_{n}_body"]; bv = bvh_of([b]); E = b.parent
            for sd, s in (("L", 1), ("R", -1)):
                z = {1: .845, 2: .84, 3: .85, 4: .85, 5: .85}[n]
                emit([patch(f"sponsor_rearWingEndplate{sd}_{n}", bv, (-1.945, s * .56, z), Y * s, -X * s, (.26, .13), E, 8, 5, .003, reach=.10, zone=f"rearWingEndplate{sd}")], OBJ)
        if "sidepod" in parts:
            b = OBJ[f"sidepod_{n}_body"]; bv = bvh_of([b]); E = b.parent; r = A(PODS[n])
            cx = .02; zz = pchip(r[:, 0], r[:, 8], A([cx + .3, cx, cx - .3])); tilt = math.degrees(math.atan2(zz[0] - zz[2], .6))
            for sd, s in (("L", 1), ("R", -1)):
                emit([patch(f"sponsor_sidepod{sd}_{n}", bv, (cx, s * .66, zz[1] - .012), norm(A([0, s, .42])), -X * s, (.72, .128), E, 26, 10, .0045, rot=-tilt * s, reach=.30, zone=f"sidepod{sd}")], OBJ)
        if "powerUnit" in parts:
            b = OBJ[f"powerUnit_{n}_body"]; bv = bvh_of([b]); E = b.parent
            for sd, s in (("L", 1), ("R", -1)):
                emit([patch(f"sponsor_engineCover{sd}_{n}", bv, (-.66, s * .15, .885), norm(A([0, s, .45])), -X * s, (.38, .095), E, 16, 8, .004, rot=-14 * s, reach=.30, zone=f"engineCover{sd}")], OBJ)
                emit([patch(f"number_cover{sd}_{n}", bv, (-.33, s * .15, .930), norm(A([0, s, .30])), -X * s, (.115, .110), E, 7, 6, .003, rot=-4 * s, reach=.30, zone=f"numberCover{sd}")], OBJ)
