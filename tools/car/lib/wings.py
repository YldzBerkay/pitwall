"""On ve arka kanat, 5 evre. Flaplar ayri dugum: mil noktasi hucum kenarinda."""
import math
import numpy as np
from .geo import *
from .dims import *
from .core import shell, tub_side, sup


SPOT = {}      # (kanat, evre) -> reklam icin tek elemanin (x, z, veter, aci) bilgisi


def spot(st, y):
    r = pchip(st[:, 0], st[:, 1:], A([y]))[0]; return dict(x=r[0], z=r[1], c=r[2], a=r[3])


def nxt(st, c, a, gap=.013, lap=.018, t=10, m=-7, ys=None):
    """Yiginin bir sonraki elemani: oncekinin firar kenarina gore yuva birakir."""
    out = []
    for k, (y, x, z, cc, aa, _, _) in enumerate(st):
        r = math.radians(aa)
        out.append([y, x - cc * math.cos(r) + lap, z + cc * math.sin(r) + gap, c[k], a[k], t, m])
    return A(out)


def clip_in(st, y0):
    """Istasyonlari y0'dan basla (ic uc)."""
    ys = [y0] + [y for y in st[:, 0] if y > y0 + .02]
    return np.concatenate([A(ys)[:, None], pchip(st[:, 0], st[:, 1:], A(ys))], 1)


def te_of(st, y):
    r = pchip(st[:, 0], st[:, 1:], A([y]))[0]; a = math.radians(r[3])
    return A([r[0] - r[2] * math.cos(a), y, r[1] + r[2] * math.sin(a)])


FW = {
    #        y     x     z     c     a   t  m
    1: dict(main=[[0, 2.535, .128, .27, 3, 9, -5], [.40, 2.52, .118, .27, 4, 9, -5], [.80, 2.47, .108, .26, 4, 9, -5]],
            f=[([.17, .17, .16], [20, 20, 18])]),
    2: dict(main=[[0, 2.575, .134, .28, 2, 9, -5], [.20, 2.565, .122, .28, 3, 10, -6], [.50, 2.52, .098, .27, 5, 10, -6], [.81, 2.445, .100, .23, 4, 9, -5]],
            f=[([.15, .15, .15, .13], [16, 17, 18, 15]), ([.13, .13, .125, .10], [30, 31, 31, 26])]),
    3: dict(main=[[0, 2.595, .140, .29, 1, 9, -5], [.16, 2.585, .128, .29, 3, 10, -6], [.42, 2.535, .090, .28, 6, 11, -7], [.64, 2.475, .088, .25, 6, 10, -7], [.81, 2.415, .108, .20, 2, 9, -5]],
            f=[([.16, .16, .155, .14, .115], [15, 17, 19, 18, 12]), ([.14, .145, .14, .115, .08], [28, 32, 34, 31, 20])]),
    4: dict(main=[[0, 2.610, .146, .29, 0, 9, -5], [.15, 2.600, .132, .29, 2, 10, -6], [.38, 2.550, .084, .285, 7, 11, -8], [.62, 2.475, .080, .25, 7, 11, -8], [.76, 2.415, .100, .205, 3, 9, -6], [.82, 2.385, .118, .18, 0, 9, -5]],
            f=[([.165, .165, .165, .145, .12, .105], [14, 17, 20, 19, 13, 9]), ([.145, .155, .155, .125, .085, .07], [27, 33, 37, 34, 23, 16])]),
    5: dict(main=[[0, 2.620, .150, .28, -1, 9, -5], [.13, 2.610, .136, .285, 1, 10, -6], [.34, 2.565, .080, .29, 8, 12, -9], [.58, 2.490, .074, .255, 8, 11, -9], [.74, 2.415, .096, .205, 4, 10, -6], [.82, 2.375, .124, .17, -1, 9, -5]],
            f=[([.13, .135, .14, .125, .10, .085], [12, 16, 20, 20, 13, 7]), ([.125, .135, .14, .115, .085, .07], [23, 28, 32, 30, 20, 12]),
               ([.095, .115, .12, .092, .060, .05], [36, 44, 49, 45, 30, 18])]),
}


def front_wing(p):
    """-> (sabit Geo, flap Geo, flap mili)"""
    g = Geo(f"frontWing_{p}", zone=3, sharp=42); d = FW[p]
    fl = Geo(f"flapFront_{p}", zone=3.5, sharp=42)
    st = A(d["main"], float)
    yE = st[-1, 0]
    g.wing(st, 12, 26 if p > 2 else 18, top="Paint" if p >= 3 else "Carbon", bot="Carbon")
    cur, flaps = st, []
    for c, a in d["f"]:
        cur = nxt(cur, c, a); flaps.append(cur)
    SPOT[("front", p)] = spot(max(flaps[:2], key=lambda q: q[1, 3]), .47)
    for k, s in enumerate(flaps):
        y0 = tub_side(min(2.5, s[0, 1] - .05), max(.24, min(.33, s[0, 2] + .02))) - .028
        s2 = clip_in(s, max(.075, y0)); s2[-1, 0] -= .004
        fl.wing(s2, 10, 13 if p > 2 else 9, both=False)
        if p >= 4 and k == len(flaps) - 1:      # gurney
            tes = A([te_of(s, y) for y in np.linspace(s2[0, 0] + .02, yE - .1, 12)])
            shell(fl, np.stack([tes - A([-.002, 0, .002]), tes + A([-.004, 0, .013])], 1), .003, "Carbon")
    # flap ayar kovanlari
    if p >= 2:
        for y in ((.34,) if p < 4 else (.27, .56)):
            t0 = pchip(flaps[0][:, 0], flaps[0][:, 1:], A([y]))[0]; e = te_of(flaps[-1], y)
            fl.tube(curve([[t0[0] - .01, y, t0[1] + .012], [lerp(t0[0], e[0], .5), y, lerp(t0[1], e[2], .5) + .018], [e[0] + .015, y, e[2] + .006]], 8),
                    lambda s: (.0045, .007 * (math.sin(math.pi * lerp(.12, .9, s)) + .15)), 6, "Carbon")
    # burun ayaklari
    yp = .068
    for x0, x1 in ((2.545, 2.43),):
        zt = .205; t0 = pchip(st[:, 0], st[:, 1:], A([yp]))[0]
        M = [[[lerp(x0, x1, u) + .012 * (1 - v), yp + .012 * (1 - v), lerp(t0[1] + .004 + (x0 - lerp(x0, x1, u)) * .02, zt + .02, v)] for v in np.linspace(0, 1, 5)] for u in np.linspace(0, 1, 7)]
        shell(g, M, .013, "Carbon")
    # ---- uc levhasi
    xf, xr = st[-1, 1] + .045, 2.012
    zt = {1: .255, 2: .30, 3: .335, 4: .355, 5: .372}[p]
    if p == 1:
        o = rounded([(xf, .055, .02), (xf - .02, .150, .04), (xr + .12, zt, .05), (xr, zt, .02), (xr, .055, .02)])
        fn = lambda x, z: (x, yE + .004, z)
    elif p == 2:
        o = rounded([(xf + .01, .045, .02), (xf - .01, .125, .05), (2.22, .245, .1), (2.09, zt, .05), (xr, zt - .01, .025), (xr + .01, .045, .02)])
        fn = lambda x, z: (x, yE + .004 + .030 * smooth(2.25, 2.02, x) * smooth(.06, .3, z), z)
    elif p == 3:
        o = rounded([(xf + .02, .042, .02), (xf, .120, .05), (2.24, .235, .12), (2.12, zt, .06), (xr, zt - .012, .03), (xr + .012, .20, .1), (xr + .03, .042, .03)])
        fn = lambda x, z: (x, yE + .004 + .052 * smooth(2.28, 2.01, x) * smooth(.05, .30, z) - .012 * smooth(2.3, 2.45, x), z)
    elif p == 4:
        o = rounded([(xf + .03, .040, .02), (xf + .01, .110, .05), (2.27, .215, .12), (2.15, zt - .01, .08), (xr + .02, zt, .03), (xr, zt - .055, .03), (xr + .035, .22, .08), (xr + .015, .15, .05), (xr + .03, .040, .03)])
        fn = lambda x, z: (x, yE + .004 + .068 * smooth(2.30, 2.01, x) * smooth(.05, .30, z) - .020 * smooth(2.28, 2.45, x) + .016 * math.sin(math.pi * min(1, max(0, (z - .04) / .30))) * smooth(2.4, 2.1, x), z)
    else:
        o = rounded([(xf + .035, .038, .02), (xf + .015, .105, .05), (2.29, .195, .12), (2.17, zt - .02, .09), (xr + .03, zt, .03), (xr, zt - .060, .03), (xr + .045, .235, .07), (xr + .010, .160, .05), (xr + .035, .038, .03)])
        fn = lambda x, z: (x, yE + .002 + .082 * smooth(2.32, 2.01, x) * smooth(.05, .30, z) - .026 * smooth(2.26, 2.45, x) + .024 * math.sin(math.pi * min(1, max(0, (z - .04) / .32))) * smooth(2.42, 2.08, x), z)
    holes = []
    if p == 5:      # dikey yarik
        holes = [rounded([(2.115, .245, .01), (2.125, .325, .01), (2.110, .327, .008), (2.098, .245, .008)], 3)]
    g2 = Geo("t")
    g2.plate(o, fn, .009, "Paint", .045, holes=holes, edge="Carbon", side_mats=("Carbon", "Paint"))
    # ayak tabani: yuvarlanan tunel
    if p >= 2:
        n = 14; w = {2: .070, 3: .100, 4: .112, 5: .118}[p]; h = {2: .006, 3: .030, 4: .040, 5: .046}[p]
        M = []
        for u in np.linspace(0, 1, n):
            x = lerp(xf - .05, xr - .005, u); y0 = fn(x, .05)[1]; k = smooth(0, .35, u); ww = w * lerp(.30, 1, k)
            M.append([[x, y0 - .004 + ww * v, .046 + h * k * math.sin(math.pi * min(1, v * 1.02)) ** 1.3 + (.010 * smooth(.8, 1, v) if p >= 3 else 0)] for v in np.linspace(0, 1, 11)])
        shell(g2, M, .007, "Carbon")
    # dalis kanatciklari
    def dive(x0, x1, z0, z1, w, sw=.02):
        M = []
        for u in np.linspace(0, 1, 9):
            x = lerp(x0, x1, u); z = z0 + (z1 - z0) * u ** 1.7; y0 = fn(x, z)[1]
            M.append([[x - sw * v, y0 - .003 + w * v * math.sin(math.pi * lerp(.16, .62, u)), z + .006 * v * v] for v in np.linspace(0, 1, 5)])
        shell(g2, M, .0055, "Paint" if p >= 4 else "Carbon")
    if p == 3:
        dive(2.30, 2.03, .135, .225, .055)
    if p == 4:
        dive(2.33, 2.04, .120, .205, .064); dive(2.24, 2.035, .205, .285, .050)
    if p == 5:
        dive(2.36, 2.045, .108, .200, .072); dive(2.25, 2.035, .200, .292, .054)
    # kanat alti kanatciklar
    if p >= 3:
        for y in {3: (.60,), 4: (.50, .68), 5: (.44, .58, .70)}[p]:
            t0 = pchip(st[:, 0], st[:, 1:], A([y]))[0]
            M = [[[lerp(t0[0] - .06, t0[0] - .21, u), y + .035 * u * u, lerp(t0[1] - .004 + .05 * u * (t0[3] / 12), .040, v)] for v in np.linspace(0, 1, 4)] for u in np.linspace(0, 1, 7)]
            shell(g2, M, .005, "Carbon")
    # burun alti pelerin
    if p == 5:
        M = [[[lerp(2.50, 2.20, u) - .05 * v, .055 + .085 * v, .172 - .022 * math.sin(math.pi * v) + .012 * u] for v in np.linspace(0, 1, 7)] for u in np.linspace(0, 1, 7)]
        shell(g2, M, .006, "Carbon")
    g2.mirror()
    g.merge(g2)
    # sol/sag flap + pilon
    p2 = Geo("t"); p2.v, p2.f, p2.m = list(fl.v), list(fl.f), list(fl.m); fl.mirror()
    pil = Geo("t")
    M = None
    g.v, g.f, g.m = _dup_pylons(g)
    pv = pchip(flaps[0][:, 0], flaps[0][:, 1:], A([.45]))[0]
    return g, fl, (pv[0], 0, pv[1])


def _dup_pylons(g):
    return g.v, g.f, g.m


# --------------------------------------------------------------- arka kanat
YE = .545
RW = {
    1: dict(main=[[0, -1.755, .800, .27, 8, 10, -7], [.30, -1.755, .800, .27, 8, 10, -7], [YE, -1.755, .800, .27, 8, 10, -7]],
            f=[([.15] * 3, [30] * 3)]),
    2: dict(main=[[0, -1.735, .782, .29, 8, 11, -8], [.28, -1.740, .792, .28, 8, 11, -8], [YE, -1.755, .808, .25, 6, 10, -7]],
            f=[([.165, .16, .145], [32, 32, 28])]),
    3: dict(main=[[0, -1.725, .765, .29, 7, 11, -9], [.22, -1.730, .775, .285, 8, 11, -9], [.42, -1.745, .800, .26, 7, 10, -8], [YE, -1.765, .822, .22, 4, 9, -6]],
            f=[([.14, .14, .13, .115], [22, 24, 24, 19]), ([.12, .12, .115, .10], [42, 44, 43, 35])]),
    4: dict(main=[[0, -1.715, .752, .30, 6, 12, -10], [.18, -1.720, .762, .295, 8, 12, -10], [.38, -1.740, .796, .265, 9, 11, -9], [YE, -1.775, .832, .20, 3, 9, -6]],
            f=[([.145, .145, .135, .11], [22, 25, 26, 18]), ([.13, .13, .125, .10], [44, 47, 46, 34])]),
    5: dict(main=[[0, -1.700, .738, .31, 4, 12, -11], [.15, -1.706, .750, .305, 7, 12, -11], [.34, -1.732, .792, .275, 10, 12, -10], [.47, -1.765, .826, .225, 7, 10, -8], [YE, -1.795, .844, .175, 1, 9, -5]],
            f=[([.15, .15, .14, .12, .10], [22, 26, 28, 23, 15]), ([.14, .14, .135, .11, .09], [46, 50, 50, 41, 30])]),
}


def rear_wing(p):
    g = Geo(f"rearWing_{p}", zone=4, sharp=42); fl = Geo(f"flapRear_{p}", zone=4.5, sharp=42)
    st = A(RW[p]["main"], float)
    g.wing(st, 12, 22 if p > 1 else 10, top="Paint" if p >= 3 else "Carbon", bot="Carbon")
    cur, flaps = st, []
    for c, a in RW[p]["f"]:
        cur = nxt(cur, c, a, .016, .020, 10, -8); flaps.append(cur)
    for k, s in enumerate(flaps):
        s2 = s.copy(); s2[-1, 0] -= .006
        fl.wing(s2, 11, 20 if p > 1 else 8, bot="Paint" if p >= 2 and k == len(flaps) - 1 else "Carbon")
    last = flaps[-1]; SPOT[("rear", p)] = spot(last, .16)
    if p >= 3:
        ys = np.linspace(-YE + .03, YE - .03, 23); tes = A([te_of(last, abs(y)) * A([1, np.sign(y) if y else 1, 1]) for y in ys])
        shell(fl, np.stack([tes - A([-.002, 0, .003]), tes + A([-.005, 0, .014 if p < 5 else .018])], 1), .003, "Carbon")
    # flap araligi destekleri
    e = Geo("t")
    zt = {1: .955, 2: .965, 3: .972, 4: .980, 5: .988}[p]
    te = te_of(last, YE); xr = te[0] - .012; xf = st[-1, 1] + {1: .045, 2: .050, 3: .06, 4: .065, 5: .07}[p]
    base = lambda z: YE + .006 - .055 * smooth(.62, .30, z)
    if p == 1:
        o = rounded([(xf, .70, .03), (xf, zt - .03, .04), (xf - .05, zt, .03), (xr, zt, .02), (xr, .70, .03)])
        fn = lambda x, z: (x, YE + .006, z)
    elif p == 2:
        o = rounded([(xf - .01, .60, .05), (xf, .80, .1), (xf - .05, zt, .05), (xr, zt, .03), (xr - .01, .62, .04), (xr + .06, .50, .05), (xr + .20, .50, .06)])
        fn = lambda x, z: (x, base(z), z)
    elif p == 3:
        o = rounded([(-1.985, .30, .05), (-1.985, .50, .15), (xf, .76, .12), (xf - .015, zt - .03, .06), (xf - .09, zt, .05), (xr - .005, zt, .035), (xr - .02, .72, .1), (xr + .015, .62, .06), (xr - .005, .30, .05)])
        fn = lambda x, z: (x, base(z) + .012 * smooth(.8, zt, z), z)
    elif p == 4:
        o = rounded([(-1.985, .275, .05), (-1.985, .50, .15), (xf + .005, .745, .12), (xf - .015, zt - .055, .07), (xf - .11, zt, .06), (xr + .06, zt, .02), (xr + .045, zt - .040, .02), (xr - .015, zt - .046, .03), (xr - .025, .70, .1), (xr + .020, .60, .07), (xr - .010, .275, .05)])
        fn = lambda x, z: (x, base(z) + .020 * smooth(.78, zt, z) - .014 * smooth(-1.98, xf, x) * smooth(.75, .85, z), z)
    else:
        o = rounded([(-1.985, .26, .05), (-1.985, .49, .15), (xf + .01, .735, .12), (xf - .015, zt - .075, .08), (xf - .13, zt, .07), (xr + .095, zt, .02), (xr + .080, zt - .048, .02), (xr + .010, zt - .056, .02), (xr - .020, zt - .10, .04), (xr - .035, .68, .1), (xr + .025, .58, .07), (xr - .018, .26, .05)])
        fn = lambda x, z: (x, base(z) + .030 * smooth(.76, zt, z) - .022 * smooth(-1.98, xf, x) * smooth(.72, .85, z) + .012 * math.sin(math.pi * min(1, max(0, (z - .3) / .4))), z)
    holes = []
    if p >= 4:          # yatay solungaclar (firar kenarina yakin)
        for k in range(3 if p == 4 else 4):
            z0 = .700 - .040 * k; x0, x1 = xr + .115, xr + .020 + .006 * k
            holes.append(rounded([(x0, z0, .006), (x0 - .01, z0 + .012, .006), (x1, z0 + .022, .006), (x1, z0 + .010, .006)], 3))
    e.plate(o, fn, .010, "Paint", .05, holes=holes, edge="Carbon", side_mats=("Carbon", "Paint"))
    # dis yuzde ucus serifleri / kanatciklar
    if p >= 3:
        for k in range({3: 1, 4: 2, 5: 3}[p]):
            z0 = .415 + .065 * k
            M = [[[lerp(-2.00, xr + .01, u), fn(-2.05, z0)[1] - .002 + .036 * v * math.sin(math.pi * lerp(.2, .75, u)), z0 + .040 * u ** 1.6 + .006 * v] for v in np.linspace(0, 1, 4)] for u in np.linspace(0, 1, 8)]
            shell(e, M, .005, "Carbon")
    # levha isigi (ERS)
    zl = .60 if p > 1 else .74
    e.box((xr + (.045 if p in (3, 4, 5) else .02), fn(xr, zl)[1] + .003, zl + (.0 if p < 3 else .02)), (.008, .016, .10), "Light", .003)
    e.mirror(); g.merge(e)
    # ---- dikmeler
    def swan(y, top, w=.075, th=.013):
        t0 = pchip(st[:, 0], st[:, 1:], A([abs(y)]))[0]
        q = curve([[-1.93, y * .8, .345], [-1.80, y * .9, .50], [t0[0] + .020, y, .64], [t0[0] + .048, y, t0[1] - .01], [t0[0] + .022, y, t0[1] + .052], [t0[0] - .040, y, t0[1] + .062], [t0[0] - .105, y, t0[1] + .030]], 18)
        T = norm(np.gradient(q, axis=0))
        g.tube(q, lambda s: (th / 2 * lerp(1.1, .8, s), w / 2 * lerp(1.2, .52, smooth(.1, .8, s))), 10, "Carbon", up=np.cross(np.repeat(A([[0, 1., 0]]), len(q), 0), T))
        g.box((t0[0] - .115, y, t0[1] + .022), (.10, .020, .014), "Carbon", .005)
    if p == 1:
        g.tube(curve([[-1.96, 0, .34], [-1.93, 0, .55], [-1.88, 0, .80]], 10), (.009, .055), 12, "Carbon", up=(1, 0, 0))
    elif p == 2:
        swan(0.0, .90, .085, .018)
    else:
        for s in (-1, 1):
            swan(s * {3: .065, 4: .085, 5: .10}[p], {3: .872, 4: .868, 5: .862}[p])
    # aktif aero kovani
    if p >= 2:
        c0 = pchip(flaps[0][:, 0], flaps[0][:, 1:], A([0.0]))[0]; zc = .895
        S = [sup(x, 0, zc + dz, w, h, 2.6, 14) for x, dz, w, h in ((-1.700, -.022, .006, .006), (-1.715, -.02, .016, .015), (-1.76, -.006, .021, .022), (-1.86, .004, .020, .020), (-1.93, .010, .012, .012), (-1.955, .012, .004, .004))]
        g.grid(bs(S, seg(len(S), 3)), "Carbon", closed_v=True, caps=(True, True))
        g.tube([[-1.80, 0, zc - .01], [-1.815, 0, c0[1] - .02]], (.006, .022), 8, "Carbon", up=(1, 0, 0))
        g.tube([[-1.93, 0, zc + .008], [te_of(last, 0)[0] + .07, 0, te_of(last, 0)[2] - .05]], .0055, 8, "Metal", up=(0, 1, 0))
    pv = pchip(flaps[0][:, 0], flaps[0][:, 1:], A([.2]))[0]
    return g, fl, (pv[0], 0, pv[1])
