"""Ortak govde: monokok + burun, kokpit, halo, pilot, aynalar, kuyruk, tekerlekler."""
import math
import numpy as np
from .geo import *
from .dims import *

# x, zt, wt, ws, zs, wm, zm, wb, zb
TUB = A([
    [2.640, .236, .014, .026, .232, .030, .218, .014, .200],
    [2.632, .272, .044, .078, .260, .088, .226, .050, .184],
    [2.590, .304, .062, .104, .286, .114, .234, .068, .178],
    [2.450, .356, .074, .124, .330, .132, .256, .078, .186],
    [2.200, .440, .092, .150, .410, .156, .312, .090, .214],
    [1.900, .538, .116, .180, .504, .186, .382, .102, .258],
    [1.575, .630, .148, .214, .594, .218, .442, .116, .288],
    [1.250, .692, .180, .250, .656, .256, .464, .134, .272],
    [0.980, .720, .212, .292, .686, .300, .456, .166, .190],
    [0.720, .728, .238, .326, .698, .336, .444, .214, .090],
    [0.400, .732, .246, .340, .706, .350, .434, .250, .050],
    [0.100, .756, .240, .338, .722, .350, .430, .260, .046],
    [-0.12, .790, .220, .318, .742, .345, .430, .260, .046],
    [-0.40, .760, .160, .270, .700, .320, .430, .250, .046],
    [-0.80, .600, .110, .200, .560, .250, .400, .200, .050],
    [-1.20, .480, .080, .140, .450, .170, .340, .130, .080],
])


def tub_net():
    rows = []
    for x, zt, wt, ws, zs, wm, zm, wb, zb in TUB:
        rows.append([[x, 0, zt + .008], [x, wt * .62, zt + .005], [x, wt, zt], [x, lerp(wt, ws, .80), lerp(zt, zs, .30)], [x, ws, zs],
                     [x, lerp(ws, wm, .85), lerp(zs, zm, .50)], [x, wm, zm],
                     [x, lerp(wm, wb, .55), lerp(zm, zb, .72)], [x, wb, zb], [x, 0, zb]])
    return A(rows)


NET = tub_net()
U = np.linspace(0, len(NET) - 1, 600)
XU = bs(NET[:, 0, 0], U)


def tub_row(x, vs):
    """x kesitindeki monokok derisi (yarim halka)."""
    u = np.interp(-x, -XU, U)
    row = bs(NET, [u])[0]
    return bs(row, vs, "mirror", "mirror")


_V = np.linspace(0, 9, 451)


def tub_side(x, z):
    """x, z yuksekligindeki govde yan yuzeyi y'si (sagdan disari)."""
    r = tub_row(x, _V)
    k = np.argmax(r[:, 1]); a = r[:k + 1] if z > r[k, 2] else r[k:]
    a = a[np.argsort(a[:, 2])]
    return float(np.interp(z, a[:, 2], a[:, 1]))


def tub_top(x, y=0):
    r = tub_row(x, _V); k = np.argmax(r[:, 1]); a = r[:k + 1]
    return float(np.interp(y, a[:, 1], a[:, 2]))


# ------------------------------------------------------------------- kokpit
CX0, CX1, CW = -0.055, 0.845, 0.232


def open_w(x):
    if x <= CX0 or x >= CX1:
        return 0.0
    f = max(0, (x - .36) / (CX1 - .36)); b = max(0, (.10 - x) / (.10 - CX0))
    return CW * (1 - f ** 2.3) ** .62 * (1 - b ** 2.6) ** .5


def build_tub(g):
    # x ornekleri: egriligin ve acikligin yogun oldugu yerlerde sik
    xs = [2.64, 2.6385, 2.635, 2.628, 2.615, 2.595, 2.565, 2.52] + list(np.linspace(2.44, .93, 20)) \
        + [.89, .865, .851]
    fr = CX1 - (np.linspace(0, 1, 9)[1:] ** 2) * .30
    xs += [CX1 - .0004] + list(fr) + list(np.linspace(.50, .12, 9)) + list(CX0 + .155 * (np.linspace(1, 0, 8)[1:-1] ** 2)) \
        + [CX0 + .0004] + [CX0 - .01, -.12, -.2, -.3, -.42, -.55, -.7, -.85, -1.0, -1.1, -1.2]
    xs = np.array(sorted(set(np.round(xs, 5)), reverse=True))
    vs0 = A([0, .6, 1.2, 1.7, 2.1, 2.45, 2.8, 3.1, 3.4, 3.7, 4.1, 4.6, 5.3, 6.1, 6.7, 7.1, 7.5, 7.9, 8.4, 9])
    G, edge = [], []
    for x in xs:
        w = open_w(x); r = tub_row(x, _V)
        k = np.argmax(r[:, 1]); v0 = float(np.interp(w, r[:k + 1, 1], _V[:k + 1])) if w > 0 else 0
        # parametreyi [v0, 9] araligina ez; omuzdan sonrasi sabit
        vv = np.where(vs0 < 4.1, v0 + vs0 / 4.1 * (4.1 - v0), vs0)
        row = tub_row(x, vv)
        G.append(row)
        if w > 0:
            edge.append(row[0])
    g.grid(G, "Paint")
    r0 = G[0]; c = A([r0[:, 0].max() + .0015, 0, (r0[0, 2] + r0[-1, 2]) / 2])      # burun ucunu kapat
    g.tris(np.concatenate([r0, c[None]]), [[k + 1, k, len(r0)] for k in range(len(r0) - 1)], "Paint")
    return A(edge)


def build_cockpit(g, edge):
    """Acikligin kenar pedi, ic duvar, koltuk arkasi, direksiyon."""
    e = edge[np.argsort(-edge[:, 0])]
    L = np.concatenate([e, (e * A([1, -1, 1]))[::-1]])
    P = curve(L, 60, closed=True)
    # kenar: ince karbon fitil
    out = norm(P * A([1, 1, 0]) - A([.38, 0, 0]))
    lip = P + A([0, 0, .002])
    g.tube(np.concatenate([lip]), .0085, 6, "Carbon", closed=True)
    ctr = A([.38, 0, 0])
    rings = [P - out * .004 - A([0, 0, .004]), P - out * .016 - A([0, 0, .05]), P - out * .03 - A([0, 0, .16]),
             (P - ctr) * A([.88, .82, 0]) + ctr + A([0, 0, .40])]
    g.grid(rings, "Dark", closed_v=True)
    # taban
    b = rings[-1]; g.grid(np.stack([b, (b - ctr) * A([.05, .05, 1]) + ctr]), "Dark", closed_v=True)
    # bas destegi (nal seklinde)
    k = A([[.33, .175, .755], [.20, .188, .775], [.08, .180, .792], [-.005, .125, .806], [-.03, 0, .812]])
    k = np.concatenate([k, (k[:-1] * A([1, -1, 1]))[::-1]])
    path = curve(k, 34)
    a = np.linspace(0, 2 * math.pi, 14, endpoint=False)
    sq = np.stack([np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .6, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .6], 1)
    g.tube(path, lambda s: (.034 * min(1, .55 + 3 * min(s, 1 - s)), .040 * min(1, .4 + 4 * min(s, 1 - s))), prof=sq, mat="Suit")
    # direksiyon + gosterge
    c = A([.555, 0, .665]); ax = norm(A([-.86, 0, .5]))   # ekran normali pilota bakar
    up = norm(np.cross(ax, A([0, 1, 0]))); up = up if up[2] > 0 else -up
    sd = A([0, 1, 0])
    Rm = np.stack([ax, sd, up], 1)
    g.box(c, (.03, .15, .10), "Carbon", .012, Rm)
    g.box(c + ax * .016, (.004, .085, .05), "Light", .002, Rm)
    for s in (-1, 1):
        g.tube(curve([c + sd * s * .07 + up * .045, c + sd * s * .125 + up * .05, c + sd * s * .14, c + sd * s * .12 - up * .055,
                      c + sd * s * .07 - up * .045], 14), .015, 8, "Rubber")


def build_halo(g):
    h = A([[-.205, .250, .690], [-.150, .264, .762], [-.095, .276, .812], [.030, .286, .858], [.190, .284, .893], [.350, .260, .912], [.480, .202, .921],
           [.565, .108, .925], [.590, 0, .926]])
    P = np.concatenate([h, (h[:-1] * A([1, -1, 1]))[::-1]])
    path = curve(P, 52)
    a = np.linspace(0, 2 * math.pi, 14, endpoint=False)
    # damla kesit: disi yuvarlak, ici daha ince
    pr = np.stack([np.cos(a), np.sin(a) * (1 - .22 * np.cos(a))], 1)

    def rr(s):
        e = min(s, 1 - s) * 2
        return (lerp(.026, .037, smooth(0, .3, e)), lerp(.022, .028, smooth(0, .3, e)))
    g.tube(path, rr, prof=pr, mat="Carbon")
    # on dikme: ince bicak, iki ucta yayilir
    q = curve([[.578, 0, .925], [.640, 0, .890], [.725, 0, .826], [.800, 0, .760], [.862, 0, .690]], 16)
    g.tube(q, lambda s: (lerp(.015, .030, smooth(.35, 0, s)) + .010 * smooth(.75, 1, s), lerp(.030, .042, smooth(.6, 1, s))), 14, "Carbon")


def shell(g, M, th, mat="Carbon", mat2=None, edge=None):
    """Orta yuzey izgarasindan (nu,nv,3) kapali ince kabuk; kenarlar pahli."""
    M = np.asarray(M, float)
    du = np.gradient(M, axis=0); dv = np.gradient(M, axis=1)
    N = norm(np.cross(du, dv)); t = (th / 2) if np.isscalar(th) else np.asarray(th)[..., None] / 2
    T, B = M + N * t, M - N * t
    g.grid(T, mat); g.grid(B, mat2 or mat, flip=True)
    ring = lambda X: np.concatenate([X[:, 0], X[-1, 1:], X[-2::-1, -1], X[0, -2:0:-1]])
    o = np.zeros_like(M)
    o[0] -= norm(du[0]); o[-1] += norm(du[-1]); o[:, 0] -= norm(dv[:, 0]); o[:, -1] += norm(dv[:, -1])
    tt = np.broadcast_to(t, M.shape[:2] + (1,)) if not np.isscalar(t) else t
    E = ring(M + o * tt * .7)
    g.grid(np.stack([ring(T), E, ring(B)], 1), edge or mat, closed_u=True)


# -------------------------------------------------------------------- pilot
HC = A([.215, 0, .748])
HS = .90                       # kask: 262 mm genis (gercek olcu)


def _helmet(th, ph, off=0.0):
    """th: arka->on azimut, ph: enlem. Kask kabugu."""
    x, y, z = math.cos(ph) * math.cos(th), math.cos(ph) * math.sin(th), math.sin(ph)
    rx = .162 if x > 0 else .158
    p = A([x * rx, y * .132, z * (.152 if z > 0 else .158)])
    if z < 0:                       # cene: one dogru uzar, boyunda daralir
        k = -z
        p[0] = p[0] * (1 - .20 * k) + .034 * k * max(0, x) + .010 * k
        p[1] *= (1 - .28 * k ** 1.5)
    if z > 0:
        p[0] -= .012 * z
    n = norm(p)
    return p * HS + n * off


def build_driver(gh, gv, gs):
    n, m = 44, 26
    ph = np.linspace(-1.12, math.pi / 2, m)
    G = [[_helmet(t, p) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)] for p in ph]
    gh.grid(A(G) + HC, "Helmet", closed_v=True)
    # vizor: ayni kabugun 3 mm disi, kenari cerceveli
    ta = np.linspace(-1.28, 1.28, 30)
    top = .40 - .10 * (ta / 1.28) ** 2; bot = -.30 + .10 * (ta / 1.28) ** 4
    V = A([[_helmet(t, lerp(b, a, s), .0035) for s in np.linspace(0, 1, 9)] for t, a, b in zip(ta, top, bot)]) + HC
    gv.grid(V, "Visor")
    ring = np.concatenate([V[:, 0], V[-1, 1:], V[-2::-1, -1], V[0, -2:0:-1]])
    gh.tube(curve(ring, 70, closed=True), .0042, 6, "Dark", closed=True)
    # tepe spoyleri + hava girisi
    for s in (-1, 1):
        gh.tube(curve(A([[.055, s * .030, .148], [.0, s * .036, .163], [-.06, s * .036, .158], [-.12, s * .032, .118]]) * HS + HC, 10),
                (.008, .006), 8, "Helmet")
    sp = A([[[-.075, y, .146], [-.125, y * 1.02, .132], [-.172, y * .96, .120]] for y in np.linspace(-.075, .075, 9)])
    sp[:, :, 2] -= (np.linspace(-1, 1, 9) ** 2)[:, None] * .030
    shell(gh, sp * HS + HC, .006, "Helmet")
    # HANS + boyun + omuzlar + gogus + kollar
    neck = [[.205, 0, .655], [.20, 0, .60]]
    gs.tube(curve(neck, 4), (.085, .085), 18, "Suit", up=(1, 0, 0))
    sh = []
    for x, hw, zt, d in ((-.02, .17, .60, .03), (.06, .205, .640, .06), (.14, .215, .650, .075), (.24, .205, .630, .08), (.34, .18, .575, .08), (.42, .15, .50, .08)):
        a = np.linspace(0, 2 * math.pi, 20, endpoint=False)
        sh.append(np.stack([np.full(20, x), hw * np.cos(a), zt - .10 + (.10 if x < .3 else .09) * np.sin(a) * 1.0], 1))
    gs.grid(sh, "Suit", closed_v=True, caps=(True, True))
    for s in (-1, 1):
        c = curve(A([[.14, s * .17, .615], [.27, s * .200, .575], [.40, s * .175, .585], [.515, s * .135, .640]]), 14)
        gs.tube(c, lambda t: lerp(.058, .036, t), 12, "Suit", up=(0, 0, 1))
        gs.tube(curve(A([[.50, s * .138, .632], [.545, s * .128, .668], [.560, s * .110, .690]]), 6), (.034, .030), 10, "Rubber")
        # HANS askilari
        gs.tube(curve(A([[.05, s * .085, .690], [.10, s * .09, .678], [.20, s * .092, .655], [.30, s * .085, .60]]), 10), (.026, .012), 8, "Dark", up=(0, 0, 1))


# -------------------------------------------------------------------- aynalar
MIR = A([.560, .640, .800])


def build_mirrors(g):
    a = np.linspace(0, 2 * math.pi, 18, endpoint=False)
    ex = 5.0
    ring = np.stack([np.sign(np.cos(a)) * np.abs(np.cos(a)) ** (2 / ex), np.sign(np.sin(a)) * np.abs(np.sin(a)) ** (2 / ex)], 1)
    S = []
    for dx, w, h, dz in ((.066, .052, .014, -.004), (.062, .070, .022, -.003), (.044, .086, .031, 0), (0.0, .094, .037, 0), (-.034, .096, .038, 0), (-.038, .094, .036, 0), (-.030, .087, .030, 0)):
        S.append(np.stack([dx - ring[:, 0] * .020 * (1 if dx > 0 else .4), ring[:, 0] * w * .92, ring[:, 1] * h * .88 * (1 - .14 * ring[:, 0]) + dz], 1) + MIR)
    g.grid(S, closed_v=True, caps=(True, True), matfn=lambda i, j: "Paint" if i < 5 else "Dark")
    # cam
    g.grid(np.stack([A(S[-1]) * 1 - A([.0008, 0, 0]), np.repeat(A(S[-1]).mean(0)[None], 18, 0) - A([.0008, 0, 0])]), "Metal", closed_v=True)
    # ayaklar
    y0 = tub_side(.60, .665)
    P = curve([[.60, y0 - .03, .668], [.590, .43, .722], [.580, .52, .766], [.572, .585, .790]], 14)
    g.tube(P, (.022, .0055), 10, "Carbon", up=(0, -.5, 1))
    P = curve([[.40, tub_side(.40, .69) - .03, .690], [.44, .44, .748], [.50, .53, .782], [.545, .60, .795]], 14)
    g.tube(P, (.012, .005), 8, "Carbon", up=(0, -.5, 1))
    g.mirror()


# --------------------------------------------------------------------- kuyruk
def sup(x, y, z, w, h, e, n=22):
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    c, s = np.cos(a), np.sin(a)
    return np.stack([np.full(n, x), y + w * np.sign(c) * np.abs(c) ** (2 / e), z + h * np.sign(s) * np.abs(s) ** (2 / e)], 1)


def build_tail(g, gl):
    S = [sup(x, 0, z, w, h, e) for x, z, w, h, e in (
        (-1.00, .30, .150, .170, 3), (-1.30, .30, .120, .130, 3), (-1.60, .305, .098, .100, 3), (-1.85, .318, .076, .074, 3),
        (-2.05, .330, .058, .056, 3), (-2.150, .336, .050, .048, 3), (-2.160, .336, .046, .044, 3))]
    g.grid(bs(S, seg(len(S), 3)), "Carbon", closed_v=True, caps=(False, True))
    # yagmur isigi
    g.box((-2.166, 0, .336), (.018, .078, .078), "Dark", .006)
    for k in range(3):
        gl.box((-2.177, 0, .336 + (k - 1) * .022), (.006, .060, .013), "Light", .002)


def build_details(g):
    """T-kamera (airbox ustune gelen kisim powerUnit'te), pitot, burun kameralari, sensor."""
    # pitot
    g.tube([[1.30, 0, tub_top(1.30) - .01], [1.30, 0, tub_top(1.30) + .085], [1.312, 0, tub_top(1.30) + .10]], .0042, 7, "Metal", up=(1, 0, 0))
    g.tube([[1.305, 0, tub_top(1.30) + .10], [1.37, 0, tub_top(1.30) + .10]], .0050, 7, "Metal")
    # yay anteni
    g.tube([[1.06, .0, tub_top(1.06) - .01], [1.045, .0, tub_top(1.06) + .15]], .0028, 6, "Dark", up=(1, 0, 0))
    # burun yan kameralari
    for s in (-1, 1):
        y = tub_side(2.02, .40)
        g.tube(curve([[2.03, s * (y - .02), .395], [2.028, s * (y + .035), .402]], 4), (.016, .005), 8, "Carbon", up=(0, 0, 1))
        S = [sup(2.03 + dx * .8, s * (y + .044), .403, .016 * k, .013 * k, 3, 12) for dx, k in ((.045, .55), (.040, .85), (.02, 1), (-.03, 1), (-.045, .8))]
        g.grid(S, "Dark", closed_v=True, caps=(True, True))


# ----------------------------------------------------------------- tekerlekler
def tyre_profile(w):
    h = w / 2
    P = A([[-h + .030, .246], [-h + .012, .252], [-h - .002, .274], [-h - .007, .306], [-h - .002, .336], [-h + .014, .362],
           [-h + .042, .3775], [-h + .085, .3835], [-h * .3, .3855]])
    return np.concatenate([P, (P * A([-1, 1]))[::-1]])


def side_at(w, r):
    """Dis yanak yuzeyinin eksen konumu (+ taraf)."""
    q = bs(tyre_profile(w), seg(18, 12)); q = q[len(q) // 2:]; k = np.argsort(q[:, 1]); q = q[k]
    q = q[q[:, 0] > 0]
    return float(np.interp(r, q[:, 1], q[:, 0]))


def build_tyre(name, w):
    g = Geo(name, sharp=60)
    pr = tyre_profile(w)
    g.revolve(bs(pr, seg(18, [1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1])), 56, mat="Rubber")
    # renkli yanak bandi: ince halka + uc kalin yay (kendi markamiz)
    def arc(r0, r1, a0, a1, n, sk=0.0):
        rs = np.linspace(r0, r1, 3 if r1 - r0 > .01 else 2)
        G = []
        for t in np.linspace(0, 1, n + 1):
            row = []
            for k, r in enumerate(rs):
                a = lerp(a0, a1, t) + sk * (k / (len(rs) - 1) - .5)
                row.append([math.cos(a) * r, side_at(w, r) + .0014, math.sin(a) * r])
            G.append(row)
        g.grid(G, "TyreBand")
    arc(.3475, .3535, 0, 2 * math.pi, 56)
    for k in range(3):
        c = math.pi / 2 + k * 2 * math.pi / 3
        arc(.296, .330, c - .62, c + .40, 16, .16)
        arc(.296, .330, c + .47, c + .56, 2, .16)
    return g


def build_spokes(name, w):
    """10 ciftli ince kol: yalnizca kapaksiz (evre 1) jantta gorunur."""
    g = Geo(name, sharp=35); h = w / 2
    d0, d1 = h - .040, h - .075
    for k in range(10):
        a = k * math.pi / 5
        for s in (-1, 1):
            Q = []
            for t in np.linspace(0, 1, 6):
                r = lerp(.050, .232, t); aa = a + s * lerp(.06, .135, t ** 1.4)
                y = lerp(d1, d0, t ** 1.6) - .012 * math.sin(t * math.pi)
                c = A([math.cos(aa) * r, y, math.sin(aa) * r]); tg = A([-math.sin(aa), 0, math.cos(aa)])
                hw = lerp(.0125, .0100, t)
                Q.append([c + tg * hw, c + tg * hw * .55 + A([0, .006, 0]), c - tg * hw * .55 + A([0, .006, 0]), c - tg * hw, c - A([0, .022, 0])])
            g.grid(Q, "Rim", closed_v=True)
    g.revolve([[-h + .06, .07], [d1 - .03, .066], [d1, .060], [d1 + .010, .052], [d1 + .012, .036], [d1 + .012, 0.0005]], 28, mat="Rim")
    build_nut(g, d1 + .012)
    return g


def build_rim(name, w, rear=False):
    """Jant: flans, cember, 10 ince kol, gobek, bijon."""
    g = Geo(name, sharp=35); h = w / 2
    P = [[-h + .02, .235], [-h + .018, .252], [h - .030, .2535], [h - .012, .2555], [h - .006, .252], [h - .007, .244], [h - .016, .238],
         [h - .045, .234], [h - .10, .226], [-h + .05, .222], [-h + .02, .235]]
    g.revolve(P, 52, mat="Rim")
    return g


def build_nut(g, y):
    g.revolve([[y - .004, .034], [y + .010, .034], [y + .014, .031], [y + .014, .024]], 24, mat="Metal")
    g.revolve([[y + .012, .026], [y + .034, .024], [y + .040, .020], [y + .040, .0004]], 6, mat="TyreBand")
