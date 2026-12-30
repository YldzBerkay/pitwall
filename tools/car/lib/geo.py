"""Pit Wall 3B arac -- geometri cekirdegi (numpy + Blender mesh).

Koordinatlar: metre, +X ileri (burun), +Y sol, +Z yukari. Zemin z = 0.
Butun yuzeyler ya kubik B-spline kontrol aglari ya da kanat kesitleri olarak
tarif edilir; hicbir sey elle poligon poligon cizilmez.
"""
import math
import numpy as np
import bpy
import bmesh
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

A = np.array
MATS = ["Paint", "Carbon", "Metal", "Rubber", "TyreBand", "Rim", "Helmet",
        "Visor", "Suit", "Light", "Dark", "Decal"]


# --------------------------------------------------------------------- spline
def _phantom(P, end, first):
    a, b = (P[0], P[1]) if first else (P[-1], P[-2])
    if end == "mirror":
        c = np.array(b, copy=True)
        c[..., 1] *= -1
        return c
    return 2 * a - b


def bs(P, ts, e0="open", e1="open", closed=False):
    """Duzgun kubik B-spline; P (n,...,d), uclarda uc noktadan gecer."""
    P = np.asarray(P, float)
    n = len(P)
    if closed:
        Q = np.concatenate([P[-1:], P, P[:2]])
        nseg = n
    else:
        Q = np.concatenate([_phantom(P, e0, True)[None], P,
                            _phantom(P, e1, False)[None]])
        nseg = n - 1
    ts = np.asarray(ts, float)
    i = np.clip(np.floor(ts).astype(int), 0, nseg - 1)
    t = ts - i
    w = np.stack([(1 - t) ** 3, 3 * t ** 3 - 6 * t ** 2 + 4,
                  -3 * t ** 3 + 3 * t ** 2 + 3 * t + 1, t ** 3], 1) / 6
    out = 0
    for k in range(4):
        out = out + Q[i + k] * w[:, k].reshape((-1,) + (1,) * (P.ndim - 1))
    return out


def seg(n, k, closed=False):
    """n kontrol noktasi icin ornek parametreleri; k sayi ya da dilim listesi."""
    m = n if closed else n - 1
    ks = [k] * m if np.isscalar(k) else list(k)
    assert len(ks) == m, (len(ks), m)
    out = []
    for i, kk in enumerate(ks):
        out += [i + j / kk for j in range(kk)]
    if not closed:
        out.append(m)
    return A(out, float)


def surf(net, ku, kv, v0="open", v1="open", closed_v=False, u0="open", u1="open"):
    net = np.asarray(net, float)
    S = bs(net, seg(net.shape[0], ku), u0, u1)
    S = np.swapaxes(S, 0, 1)
    S = bs(S, seg(net.shape[1], kv, closed_v), v0, v1, closed_v)
    return np.swapaxes(S, 0, 1)


def pchip(xs, ys, x):
    """Sekil koruyan kubik ara deger (tasma yapmaz)."""
    xs = np.asarray(xs, float); ys = np.asarray(ys, float); x = np.asarray(x, float)
    if xs[0] > xs[-1]:
        xs = xs[::-1]; ys = ys[::-1]
    h = np.diff(xs); d = np.diff(ys, axis=0) / h.reshape((-1,) + (1,) * (ys.ndim - 1))
    m = np.zeros_like(ys)
    if len(xs) == 2:
        m[:] = d[0]
    else:
        for k in range(1, len(xs) - 1):
            w1, w2 = 2 * h[k] + h[k - 1], h[k] + 2 * h[k - 1]
            a, b = d[k - 1], d[k]
            ok = (a * b) > 0
            with np.errstate(divide="ignore", invalid="ignore"):
                v = (w1 + w2) / (w1 / a + w2 / b)
            m[k] = np.where(ok, v, 0)
        m[0] = d[0]; m[-1] = d[-1]
    i = np.clip(np.searchsorted(xs, x) - 1, 0, len(xs) - 2)
    s = ((x - xs[i]) / h[i]).reshape((-1,) + (1,) * (ys.ndim - 1))
    hh = h[i].reshape(s.shape)
    return ((2 * s ** 3 - 3 * s ** 2 + 1) * ys[i] + (s ** 3 - 2 * s ** 2 + s) * hh * m[i]
            + (-2 * s ** 3 + 3 * s ** 2) * ys[i + 1] + (s ** 3 - s ** 2) * hh * m[i + 1])


def curve(pts, n, closed=False, interp=True):
    """Noktalardan gecen (Catmull-Rom) ya da yaklasan (B-spline) egri, esit aralikli."""
    P = np.asarray(pts, float)
    if interp:
        if closed:
            Q = np.concatenate([P[-1:], P, P[:2]]); m = len(P)
        else:
            Q = np.concatenate([(2 * P[0] - P[1])[None], P, (2 * P[-1] - P[-2])[None]]); m = len(P) - 1
        t = np.linspace(0, m, m * 24 + 1)
        i = np.clip(t.astype(int), 0, m - 1); u = (t - i)[:, None]
        p0, p1, p2, p3 = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]
        D = 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u ** 2
                   + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3)
    else:
        D = bs(P, np.linspace(0, len(P) if closed else len(P) - 1, len(P) * 24 + 1), closed=closed)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(D, axis=0), axis=1))]
    s = np.linspace(0, L[-1], n + 1 if closed else n)
    out = np.stack([np.interp(s, L, D[:, k]) for k in range(D.shape[1])], 1)
    return out[:-1] if closed else out


def norm(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def lerp(a, b, t):
    return a + (b - a) * t


def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ----------------------------------------------------------------------- mesh
class Geo:
    """Tek bir Blender nesnesi olacak yuz/nokta biriktirici."""

    def __init__(self, name, zone=0.0, sharp=38):
        self.name, self.zone, self.sharp = name, zone, sharp
        self.v, self.f, self.m, self.uv = [], [], [], {}
        self.carbon = {}          # nokta -> karbon maskesi
        self.parts = []           # (ilk, son) yuz araliklari, normal yonu icin

    def _verts(self, P):
        b = len(self.v)
        self.v.extend(np.asarray(P, float).reshape(-1, 3).tolist())
        return b

    def grid(self, P, mat="Paint", closed_u=False, closed_v=False, flip=False,
             caps=(False, False), matfn=None, cap_mat=None):
        P = np.asarray(P, float); nu, nv = P.shape[:2]
        b = self._verts(P); f0 = len(self.f)
        for i in range(nu if closed_u else nu - 1):
            for j in range(nv if closed_v else nv - 1):
                i1, j1 = (i + 1) % nu, (j + 1) % nv
                q = [b + i * nv + j, b + i1 * nv + j, b + i1 * nv + j1, b + i * nv + j1]
                self.f.append(q[::-1] if flip else q)
                self.m.append(matfn(i, j) if matfn else mat)
        for e, on in enumerate(caps):
            if on:
                row = 0 if e == 0 else nu - 1
                c = self._verts(P[row].mean(0))
                for j in range(nv if closed_v else nv - 1):
                    j1 = (j + 1) % nv
                    t = [b + row * nv + j, b + row * nv + j1, c]
                    if (e == 1) != flip:
                        t = t[::-1]
                    self.f.append(t); self.m.append(cap_mat or (matfn(0, j) if matfn else mat))
        self.parts.append((f0, len(self.f)))
        return b

    def tris(self, V, F, mat):
        b = self._verts(V); f0 = len(self.f)
        for t in F:
            self.f.append([b + int(k) for k in t]); self.m.append(mat)
        self.parts.append((f0, len(self.f)))

    def mirror(self):
        """Simdiye kadarki her seyin y -> -y kopyasini ekler."""
        b, n, nf = len(self.v), len(self.v), len(self.f)
        self.v.extend([[x, -y, z] for x, y, z in self.v[:n]])
        self.f.extend([[b + k for k in q[::-1]] for q in self.f[:nf]])
        self.m.extend(self.m[:nf])
        self.parts.extend([(a + nf, c + nf) for a, c in list(self.parts)])
        return self

    def merge(self, o):
        b, nf = len(self.v), len(self.f)
        self.v.extend(o.v); self.f.extend([[b + k for k in q] for q in o.f]); self.m.extend(o.m)
        self.parts.extend([(a + nf, c + nf) for a, c in o.parts])

    def shift(self, d):
        d = np.asarray(d, float)
        self.v = (np.asarray(self.v) + d).tolist()
        return self

    # ---- hazir sekiller
    def tube(self, path, r, n=10, mat="Carbon", up=(0, 0, 1), caps=True, closed=False, prof=None, matfn=None):
        """path boyunca supurme. r: sayi | (a,b) | fn(s)->(a,b). a=yanal, b=up yonu."""
        P = np.asarray(path, float); N = len(P)
        if closed:
            T = norm(np.roll(P, -1, 0) - np.roll(P, 1, 0))
        else:
            T = norm(np.gradient(P, axis=0))
        up = np.asarray(up, float)
        if up.ndim == 1:
            if np.abs(T @ norm(up)).max() > .985 and np.abs(T @ norm(up)).min() > .9:
                up = A([1., 0, 0])
            up = np.repeat(up[None], N, 0)
        S = norm(np.cross(T, up)); U = np.cross(S, T)
        if prof is None:
            a = np.arange(n) / n * 2 * math.pi
            prof = np.stack([np.cos(a), np.sin(a)], 1)
        prof = np.asarray(prof, float)
        G = np.zeros((N, len(prof), 3))
        for i in range(N):
            rr = r(i / (N - 1)) if callable(r) else r
            ra, rb = (rr, rr) if np.isscalar(rr) else rr
            G[i] = P[i] + prof[:, :1] * ra * S[i] + prof[:, 1:] * rb * U[i]
        self.grid(G, mat, closed_u=closed, closed_v=True, caps=(caps and not closed,) * 2, matfn=matfn)
        return G

    def revolve(self, prof, n=48, axis="y", center=(0, 0, 0), mat="Rubber", matfn=None, a0=0, a1=2 * math.pi, warp=None):
        """prof: (eksen boyu, yaricap) listesi; eksen y."""
        prof = np.asarray(prof, float)
        full = abs(a1 - a0 - 2 * math.pi) < 1e-6
        ang = a0 + (a1 - a0) * np.arange(n if full else n + 1) / n
        G = np.zeros((len(ang), len(prof), 3))
        for i, a in enumerate(ang):
            G[i, :, 0] = np.cos(a) * prof[:, 1]
            G[i, :, 1] = prof[:, 0]
            G[i, :, 2] = np.sin(a) * prof[:, 1]
        G += np.asarray(center, float)
        self.grid(G, mat, closed_u=full, matfn=matfn)

    def box(self, c, s, mat="Carbon", bev=0.004, R=None):
        """Pahli kutu."""
        s = np.asarray(s, float) / 2; b = min(bev, s.min() * 0.9)
        V, idx = [], {}
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    for ax in range(3):
                        p = A([sx, sy, sz]) * (s - b); p[ax] = A([sx, sy, sz])[ax] * s[ax]
                        idx[(sx, sy, sz, ax)] = len(V); V.append(p)
        F = []
        for ax in range(3):
            o = [k for k in range(3) if k != ax]
            for sg in (-1, 1):
                q = []
                for a, bb in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    k = [0, 0, 0]; k[ax] = sg; k[o[0]] = a; k[o[1]] = bb
                    q.append(idx[(*k, ax)])
                F.append(q)
            for a in (-1, 1):
                for bb in (-1, 1):
                    k = [0, 0, 0]; k[o[0]] = a; k[o[1]] = bb
                    lo, hi = list(k), list(k); lo[ax], hi[ax] = -1, 1
                    F.append([idx[(*lo, o[0])], idx[(*hi, o[0])], idx[(*hi, o[1])], idx[(*lo, o[1])]])
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    F.append([idx[(sx, sy, sz, k)] for k in range(3)])
        V = np.asarray(V)
        if R is not None:
            V = V @ np.asarray(R).T
        b0 = self._verts(V + np.asarray(c, float)); f0 = len(self.f)
        ctr = np.zeros(3)
        for q in F:
            p = np.asarray([V[k] for k in q]); nn = np.cross(p[1] - p[0], p[2] - p[0])
            if nn @ (p.mean(0) - ctr) < 0:
                q = q[::-1]
            self.f.append([b0 + k for k in q]); self.m.append(mat)
        self.parts.append((f0, len(self.f)))

    def wing(self, st, n=14, ns=24, top="Paint", bot="Carbon", caps=True, both=True, te=0.0025, matfn=None):
        """Aciklik boyunca kesitli kanat elemani.
        st satirlari: y, x(hucum), z(hucum), veter, aci(der, firar yukari), kalinlik%, kamber%"""
        st = np.asarray(st, float)
        if both:
            st = np.concatenate([st[:0:-1] * A([-1, 1, 1, 1, 1, 1, 1]), st]) if st[0, 0] == 0 else st
        # aciklik ornekleri: istasyonlar arasinda yay uzunluguna gore
        ys = _refine(st[:, 0], ns)
        S = pchip(st[:, 0], st[:, 1:], ys)
        G = []
        for y, (x, z, c, a, t, m) in zip(ys, S):
            f = foil(n, t / 100, m / 100, te / max(c, 1e-4)) * c
            ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
            u, w = f[:, 0], f[:, 1]
            G.append(np.stack([x - u * ca + w * sa, np.full(len(u), y), z + u * sa + w * ca], 1))
        G = np.asarray(G); nv = G.shape[1]; h = (nv) // 2
        self.grid(G, closed_v=True, matfn=matfn or (lambda i, j: top if j < h - 1 else bot))
        if caps:
            for row, fl in ((0, True), (-1, False)):
                R = G[row]
                up, lo = R[:h], R[h:][::-1]
                self.grid(np.stack([up, lo]), bot, flip=fl)
        return G

    def plate(self, outline, fn, th, mat="Carbon", step=0.05, holes=(), edge=None, matfn=None, side_mats=None):
        """2B dis hatti (u,v) -> fn ile 3B orta yuzey; th kalinlikta, pahli kenarli levha."""
        loops = [np.asarray(outline, float)] + [np.asarray(h, float) for h in holes]
        lo, hi = loops[0].min(0), loops[0].max(0)
        V = [tuple(p) for L in loops for p in L]
        E, b = [], 0
        for L in loops:
            E += [(b + k, b + (k + 1) % len(L)) for k in range(len(L))]; b += len(L)
        nb = b
        # ic noktalar (egrilik icin)
        ii = []
        for u in np.arange(lo[0] + step / 2, hi[0], step):
            for v in np.arange(lo[1] + step / 2, hi[1], step):
                p = A([u, v])
                if _inside(loops[0], p) and not any(_inside(h, p) for h in loops[1:]) \
                        and min(_dist(L, p) for L in loops) > step * 0.42:
                    ii.append((u, v))
        V += ii
        r = delaunay_2d_cdt([Vector(p) for p in V], E, [], 3 if holes else 1, 1e-7)
        VV = A([[p.x, p.y] for p in r[0]]); FF = [list(f) for f in r[2]]
        # yon: +
        for k, f in enumerate(FF):
            a, bb, c = VV[f[0]], VV[f[1]], VV[f[2]]
            if (bb[0] - a[0]) * (c[1] - a[1]) - (bb[1] - a[1]) * (c[0] - a[0]) < 0:
                FF[k] = f[::-1]
        F3 = lambda q: np.asarray([fn(u, v) for u, v in q], float)
        e = 1e-3
        P = F3(VV)
        N = norm(np.cross(F3(VV + A([e, 0])) - F3(VV - A([e, 0])), F3(VV + A([0, e])) - F3(VV - A([0, e]))))
        # kenar: uygulanan dis halka th/2 disari, kabuklar aynen
        tt = th if np.isscalar(th) else A([th(u, v) for u, v in VV])[:, None]
        T, B = P + N * tt / 2, P - N * tt / 2
        m1, m2 = side_mats or (mat, mat)
        self.tris(T, FF, m1); self.tris(B, [f[::-1] for f in FF], m2)
        # kenar seridi (sinir kenarlari)
        cnt = {}
        for f in FF:
            for k in range(3):
                a, c = f[k], f[(k + 1) % 3]
                cnt[(a, c)] = 1
        bd = [(a, c) for (a, c) in cnt if (c, a) not in cnt]
        nxt = dict(bd); seen = set()
        for s in list(nxt):
            if s in seen:
                continue
            loop, k = [], s
            while k not in seen:
                seen.add(k); loop.append(k); k = nxt[k]
            L = np.asarray(loop); C = VV[L]
            tg = norm(np.roll(C, -1, 0) - np.roll(C, 1, 0))
            out = np.stack([tg[:, 1], -tg[:, 0]], 1)
            tl = tt if np.isscalar(tt) else tt[L]
            M = F3(C + out * (np.asarray(tl).reshape(-1, 1) if not np.isscalar(tl) else tl) * 0.35)
            G = np.stack([T[L], M, B[L]], 1)
            self.grid(G, edge or mat, closed_u=True)


def _refine(y, n):
    y = np.asarray(y, float); d = np.abs(np.diff(y)); tot = d.sum(); out = []
    for a, b, dd in zip(y[:-1], y[1:], d):
        k = max(1, int(round(n * dd / tot)))
        out += [a + (b - a) * i / k for i in range(k)]
    return A(out + [y[-1]])


def _inside(L, p):
    x, y = p; c = False; j = len(L) - 1
    for i in range(len(L)):
        if (L[i][1] > y) != (L[j][1] > y) and x < (L[j][0] - L[i][0]) * (y - L[i][1]) / (L[j][1] - L[i][1]) + L[i][0]:
            c = not c
        j = i
    return c


def _dist(L, p):
    a, b = L, np.roll(L, -1, 0); d = b - a
    t = np.clip(((p - a) * d).sum(1) / np.maximum((d * d).sum(1), 1e-12), 0, 1)
    return np.linalg.norm(a + d * t[:, None] - p, axis=1).min()


def foil(n, t, m, te):
    """Kamberli profil, dongu: ust TE->LE, alt LE->TE. m<0: ters kanat (bastirma)."""
    b = np.linspace(0, math.pi, n); x = (1 - np.cos(b)) / 2
    y = 5 * t * (0.2969 * np.sqrt(x) - 0.126 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1036 * x ** 4) + te / 2 * x
    p = 0.42
    c = np.where(x < p, m / p ** 2 * (2 * p * x - x * x), m / (1 - p) ** 2 * ((1 - 2 * p) + 2 * p * x - x * x))
    up = np.stack([x, c + y], 1)[::-1]; lo = np.stack([x, c - y], 1)
    lo[0, 1] -= 1e-6
    return np.concatenate([up, lo[1:]]) if False else np.concatenate([up, lo])


def rounded(pts, k=5):
    """[(x,y,r),...] cokgenini yuvarlatilmis koseli dis hatta cevirir."""
    out = []; n = len(pts)
    for i in range(n):
        p = A(pts[i][:2], float); r = pts[i][2] if len(pts[i]) > 2 else 0
        a, b = A(pts[i - 1][:2], float), A(pts[(i + 1) % n][:2], float)
        if r <= 0:
            out.append(p); continue
        u, w = norm(a - p), norm(b - p)
        r = min(r, np.linalg.norm(a - p) * 0.49, np.linalg.norm(b - p) * 0.49)
        for t in np.linspace(0, 1, k + 1):
            out.append((1 - t) ** 2 * (p + u * r) + 2 * t * (1 - t) * p + t * t * (p + w * r))
    # uzun kenarlari bol
    res = []
    for i in range(len(out)):
        a, b = out[i], out[(i + 1) % len(out)]; d = np.linalg.norm(b - a); m = max(1, int(d / 0.05))
        for j in range(m):
            res.append(a + (b - a) * j / m)
    return A(res)


# -------------------------------------------------------------------- blender
def material(name):
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        p = m.node_tree.nodes.get("Principled BSDF")
        col = {"Paint": (.35, .36, .38), "Carbon": (.03, .03, .035), "Metal": (.6, .6, .62), "Rubber": (.03, .03, .03),
               "TyreBand": (.9, .1, .1), "Rim": (.1, .1, .11), "Helmet": (.8, .8, .8), "Visor": (.02, .02, .03),
               "Suit": (.8, .8, .8), "Light": (1, .1, .05), "Dark": (.01, .01, .01), "Decal": (1, 1, 1)}[name]
        p.inputs["Base Color"].default_value = (*col, 1)
        p.inputs["Metallic"].default_value = 1.0 if name in ("Metal",) else 0.0
        p.inputs["Roughness"].default_value = 0.4
    return m


def to_object(g, parent=None, origin=(0, 0, 0), carbon=0.0, weld=1e-5, fix=True, xs=1.0, rs=1.0, keep=None):
    """Geo -> Blender nesnesi. origin verilirse mil noktasi oraya tasinir."""
    me = bpy.data.meshes.new(g.name)
    V = np.asarray(g.v, float).copy()
    if keep is not None:             # bicimi bozmadan yalniz yerini tasi (kask)
        V[:, 0] += keep * (xs - 1)
    else:
        V[:, 0] *= xs
    V[:, [0, 2]] *= rs               # tekerlek: yalniz yaricap
    o = A(origin, float) * A([xs, 1, 1]); origin = tuple(o)
    if not np.isfinite(np.asarray(g.v, float)).all():
        raise SystemExit(f"{g.name}: sayi olmayan nokta (NaN) var")
    me.from_pydata((V - o).tolist(), [], g.f)
    used = []
    for m in g.m:
        if m not in used:
            used.append(m)
    for m in used:
        me.materials.append(material(m))
    me.polygons.foreach_set("material_index", [used.index(m) for m in g.m])
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.dissolve_degenerate(bm, dist=1e-6, edges=bm.edges)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=weld)
    if fix:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.set_sharp_from_angle(angle=math.radians(g.sharp))
    ob = bpy.data.objects.new(g.name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = origin
    if parent:
        ob.parent = parent
        ob.location = o - A(parent["_o"]) if "_o" in parent else origin
    ob["zone"] = g.zone
    return ob


def empty(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    e["_o"] = list(map(float, loc))
    e.location = loc
    if parent:
        e.parent = parent
        e.location = A(loc, float) - A(parent["_o"]) if "_o" in parent else loc
    return e
