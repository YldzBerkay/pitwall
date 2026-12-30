"""Taban, yan kutu, guc unitesi (airbox + motor kapagi), suspansiyon; hepsi 5 evre."""
import math
import numpy as np
from .geo import *
from .dims import *
from .core import shell, sup, tub_side, tub_top, build_nut

# ===================================================================== TABAN
EDGE = {   # x -> yari genislik
    1: [(1.02, .30), (.98, .44), (.86, .56), (.60, .62), (.0, .64), (-.60, .64), (-1.00, .60), (-1.16, .53), (-1.30, .515), (-2.0, .50)],
    2: [(1.06, .30), (1.02, .46), (.90, .60), (.62, .67), (.0, .69), (-.60, .69), (-.98, .66), (-1.13, .55), (-1.26, .52), (-2.0, .505)],
    3: [(1.08, .30), (1.04, .48), (.92, .64), (.64, .70), (.0, .715), (-.60, .71), (-.94, .68), (-1.10, .56), (-1.22, .52), (-2.0, .505)],
    4: [(1.10, .30), (1.06, .50), (.94, .66), (.66, .715), (.0, .73), (-.60, .725), (-.92, .69), (-1.08, .57), (-1.20, .52), (-2.0, .505)],
    5: [(1.12, .30), (1.08, .52), (.96, .68), (.68, .725), (.0, .74), (-.60, .735), (-.90, .70), (-1.07, .575), (-1.18, .52), (-2.0, .505)],
}
DIF = {1: .16, 2: .20, 3: .235, 4: .262, 5: .285}


def floor(p):
    g = Geo(f"floor_{p}", zone=1, sharp=40)
    E = A(EDGE[p]); H = DIF[p]
    ew = lambda x: float(pchip(E[:, 0], E[:, 1], A([x]))[0])
    rise = lambda x: H * smooth(-1.02, -2.10, x) ** 1.0 * 1.0
    xe = -1.985
    xs = np.r_[np.linspace(E[0, 0], .60, 9), np.linspace(.40, -.90, 7), np.linspace(-.98, xe, 12)]
    M = []
    for x in xs:
        w = ew(x); r = rise(x); row = []
        for v in (0, .2, .4, .6, .78, .9, 1):
            z = .046 + r
            if p >= 3 and .9 > x > -.9:            # kenar kivrimi
                z += (.010 + .006 * (p - 3)) * smooth(.80, 1, v) * smooth(.95, .5, x) * smooth(-.95, -.6, x)
            row.append([x, w * v, z + .012 * smooth(.95, 1.1, x)])
        M.append(row)
    shell(g, M, .014, "Carbon")
    # tahta (plank)
    g.box((-.25, 0, .036), (2.3, .24, .012), "Dark", .004)
    # difuzor yan duvarlari + seritler
    yw = .500
    def wall(y, x0, x1, th=.006, sk=0.0, zb=.040, top=0.0, k=.66, dg=.05):
        M = [[[lerp(x0, x1, u) + dg * (1 - v) * u, y + sk * u * u, lerp(zb + k * rise(lerp(x0, x1, u)), .046 + rise(lerp(x0, x1, u)) + top, v)] for v in (0, 1)] for u in np.linspace(0, 1, 6)]
        shell(g, M, th, "Carbon")
    wall(yw, -1.16, xe - (.0 if p < 4 else .02), k=.22, dg=.09)
    for y in {1: (), 2: (.17,), 3: (.13, .31), 4: (.10, .22, .34), 5: (.085, .185, .285, .39)}[p]:
        wall(y, -1.40, xe - .004, .005, .035)
    if p >= 3:     # difuzor dudagi (gurney)
        ys = np.linspace(0, .50, 9); z = .046 + rise(xe)
        shell(g, [[[xe + .004, y, z + .002], [xe - .006, y, z + (.014 if p < 5 else .026)]] for y in ys], .004, "Carbon")
    if p >= 4:     # difuzor dis kanatciklari (lastik ici)
        for k in range(p - 3):
            z0 = .12 + .075 * k
            M = [[[lerp(-1.90, -2.03, u), yw + .002 + .035 * v, z0 + .040 * u ** 1.5 + .004 * v] for v in (0, .5, 1)] for u in np.linspace(0, 1, 6)]
            shell(g, M, .004, "Carbon")
    # ---- on tabanlik seritleri (tunel girisi)
    for y, sk in {1: (), 2: ((.40, .05),), 3: ((.30, .04), (.44, .07)), 4: ((.27, .04), (.38, .05), (.48, .07)), 5: ((.25, .03), (.33, .04), (.41, .06), (.49, .07))}[p]:
        x0 = E[0, 0] - .02 - .10 * max(0, y - .30); M = []
        for u in np.linspace(0, 1, 6):
            x = lerp(x0, x0 - .26, u)
            M.append([[x + .03 * v, y + sk * u * u * (1.0) + .02 * v * v, lerp(.050, .050 + .115 * math.sin(math.pi * lerp(.30, .96, u)) + .008, v)] for v in np.linspace(0, 1, 3)])
        shell(g, M, .005, "Carbon")
    # ---- taban tahtalari (inwash boards)
    def board(x0, x1, z0, z1, y0, sk, th=.007, mat="Carbon", lean=0.0, r=.03, z1r=None):
        o = rounded([(x0, z0, r * .5), (x1, z0, r * .5), (x1 - .01, z1r or z1, r), (x0 - .015, z1, r)])
        fn = lambda x, z: (x, y0 + sk * max(0.0, (x - x0) / (x1 - x0)) ** 1.6 + lean * (z - z0) - .018 * math.sin(math.pi * min(1, max(0, (z - z0) / max(.01, z1 - z0)))), z)
        g.plate(o, fn, th, mat, .05, edge="Carbon", side_mats=("Carbon", mat))
        return fn
    if p == 1:
        pass
    if p == 2:
        board(.90, .52, .05, .230, .628, .035, mat="Carbon", z1r=.17)
    if p == 3:
        board(.96, .50, .05, .330, .655, .040, mat="Paint", z1r=.20)
        M = [[[lerp(.95, .46, u), lerp(.655, .700, u ** 1.6) + .040 * v, .135 + .012 * u] for v in (0, .5, 1)] for u in np.linspace(0, 1, 8)]
        shell(g, M, .005, "Carbon")
    if p >= 4:
        # dikey on levha + arkasinda ust uste yatay lameller
        n = 3 if p == 4 else 5
        board(1.00, .86, .05, .372 if p == 5 else .350, .648, .016, th=.010, mat="Paint", r=.02)
        for k in range(n):
            z0 = .072 + (.27 / n) * k; hh = .25 / n
            M = []
            for u in np.linspace(0, 1, 7):
                x = lerp(.852, .47 - .02 * k + (.10 * k / n if p == 4 else .06 * k / n), u); yb = .646 + .052 * u ** 1.5
                M.append([[x - .012 * v, yb + .008 - .030 * v, z0 + hh * v * lerp(1.0, .62, u) + .018 * u * u] for v in np.linspace(0, 1, 3)])
            shell(g, M, .0055, "Carbon")
        for x in (.72, .54):      # lamel baglari
            y = .646 + .052 * ((.852 - x) / .38) ** 1.5
            g.tube([[x, y - .004, .056], [x, y - .006, .30 if x > .6 else .24]], (.010, .0035), 8, "Carbon", up=(0, 1, 0))
        if p == 5:                # ustte kucuk boomerang
            M = [[[lerp(1.02, .80, u), .640 + .030 * u - .10 * v * math.sin(math.pi * lerp(.25, .75, u)), .374 + .014 * u + .012 * v] for v in np.linspace(0, 1, 5)] for u in np.linspace(0, 1, 7)]
            shell(g, M, .0055, "Paint")
        # destek cubugu govdeye
        g.tube(curve([[.92, .640, .30], [.90, .50, .335], [.88, tub_side(.88, .36) - .02, .36]], 8), (.013, .0045), 8, "Carbon", up=(0, 0, 1))
    if p == 3:
        g.tube(curve([[.88, .636, .27], [.88, .50, .30], [.88, tub_side(.88, .33) - .02, .33]], 8), (.012, .0045), 8, "Carbon", up=(0, 0, 1))
    # ---- kenar kanadi (edge wing)
    if p >= 2:
        xa, xb = {2: (.30, -.45), 3: (.38, -.72), 4: (.40, -.80), 5: (.40, -.86)}[p]
        rows = 1 if p < 5 else 2
        for q in range(rows):
            M = []
            for u in np.linspace(0, 1, 12):
                x = lerp(xa, xb, u); w = ew(x) + .012 + .020 * q; h = .066 + .010 * smooth(0, .2, u) + .022 * q
                cw = (.030 + .008 * (p - 2)) * min(1, 4 * u + .2, 4 * (1 - u) + .2)
                M.append([[x, w - cw * .4 + cw * v, h + .014 * v * v + (.010 if p >= 3 else 0) * v] for v in np.linspace(0, 1, 3)])
            shell(g, M, .005, "Carbon" if q == 0 else "Paint")
        for x in np.linspace(xa - .08, xb + .08, {2: 2, 3: 4, 4: 5, 5: 7}[p]):
            w = ew(x)
            g.box((x, w + .002, .062), (.028, .006, .034 + (.020 if rows == 2 else 0)), "Carbon", .002)
    # ---- arka lastik onu kesikleri (spat)
    if p >= 3:
        for k in range({3: 2, 4: 3, 5: 5}[p]):
            x0 = -.86 - .055 * k
            w = ew(x0)
            M = [[[x0 - .075 * u - .02 * v, w - .012 - .05 * u + .030 * v, .056 + .030 * u + .045 * v * (1 + .35 * k / 4)] for v in np.linspace(0, 1, 3)] for u in np.linspace(0, 1, 4)]
            shell(g, M, .0045, "Carbon")
    g.mirror()
    return g


# ================================================================== YAN KUTU
# x, ic ust (y,z), oluk (y,z), ust ic (y,z), omuz (y,z), dis (y,z), alt dudak (y,z), oyuk (y,z), etek (y,z)
PODS = {
    1: [(.620, .20, .60, .28, .640, .46, .668, .632, .650, .690, .545, .640, .390, .600, .230, .570, .060),
        (.400, .19, .62, .30, .660, .47, .676, .640, .654, .694, .545, .665, .375, .630, .215, .600, .055),
        (.050, .17, .74, .33, .680, .46, .676, .632, .650, .686, .535, .668, .345, .645, .195, .620, .052),
        (-.350, .14, .72, .30, .668, .45, .660, .618, .628, .668, .500, .654, .320, .638, .185, .620, .052),
        (-.750, .11, .66, .26, .615, .38, .600, .528, .565, .580, .455, .575, .300, .566, .178, .555, .052),
        (-1.100, .09, .58, .18, .510, .25, .490, .350, .460, .395, .390, .400, .280, .400, .180, .400, .055),
        (-1.450, .07, .50, .13, .440, .17, .425, .225, .400, .250, .350, .250, .270, .245, .200, .240, .120),
        (-1.720, .05, .44, .09, .395, .115, .385, .145, .370, .160, .335, .160, .280, .155, .230, .150, .180)],
    2: [(.650, .20, .60, .28, .640, .46, .674, .645, .656, .702, .560, .645, .430, .500, .280, .500, .060),
        (.420, .19, .62, .30, .660, .47, .682, .655, .660, .708, .560, .675, .410, .530, .250, .560, .055),
        (.060, .17, .74, .31, .675, .45, .670, .640, .644, .700, .535, .684, .375, .560, .215, .600, .052),
        (-.340, .14, .72, .27, .632, .41, .608, .588, .574, .656, .470, .648, .325, .560, .192, .600, .052),
        (-.740, .11, .66, .21, .560, .32, .515, .455, .480, .525, .395, .525, .285, .470, .180, .505, .052),
        (-1.090, .09, .58, .155, .485, .22, .440, .315, .410, .370, .345, .370, .260, .345, .180, .375, .055),
        (-1.450, .07, .50, .115, .425, .15, .395, .200, .370, .225, .325, .225, .260, .215, .200, .215, .120),
        (-1.740, .05, .44, .085, .385, .105, .368, .130, .352, .145, .322, .145, .275, .140, .230, .135, .180)],
    3: [(.690, .20, .60, .28, .645, .47, .682, .655, .668, .712, .580, .645, .470, .390, .330, .440, .060),
        (.450, .19, .62, .29, .660, .48, .690, .668, .670, .720, .575, .675, .450, .400, .290, .500, .055),
        (.080, .16, .74, .285, .662, .45, .668, .652, .645, .718, .540, .684, .405, .430, .240, .555, .052),
        (-.320, .13, .72, .235, .605, .39, .578, .592, .548, .672, .455, .652, .340, .450, .205, .560, .052),
        (-.720, .10, .66, .175, .520, .29, .455, .440, .425, .520, .350, .515, .270, .400, .180, .465, .052),
        (-1.080, .085, .58, .130, .450, .195, .375, .285, .350, .340, .300, .335, .240, .300, .175, .345, .055),
        (-1.450, .065, .50, .100, .405, .135, .355, .180, .335, .205, .300, .205, .250, .190, .200, .195, .120),
        (-1.760, .05, .44, .078, .375, .096, .350, .120, .335, .134, .308, .134, .268, .130, .230, .125, .180)],
    4: [(.735, .20, .60, .28, .645, .48, .690, .665, .678, .720, .600, .640, .510, .350, .370, .400, .060),
        (.480, .19, .62, .285, .656, .48, .696, .680, .682, .732, .600, .672, .490, .355, .315, .455, .055),
        (.100, .16, .74, .260, .636, .44, .655, .664, .646, .734, .552, .692, .440, .375, .255, .510, .052),
        (-.300, .125, .72, .205, .565, .37, .542, .592, .532, .684, .445, .656, .348, .385, .210, .510, .052),
        (-.700, .095, .66, .150, .470, .27, .400, .425, .380, .515, .315, .505, .255, .330, .180, .415, .052),
        (-1.070, .080, .58, .112, .405, .175, .325, .260, .305, .315, .268, .310, .225, .245, .170, .305, .055),
        (-1.450, .060, .50, .088, .380, .120, .322, .160, .305, .185, .278, .185, .240, .165, .195, .175, .120),
        (-1.770, .048, .44, .070, .362, .088, .334, .108, .320, .122, .296, .122, .262, .118, .230, .115, .180)],
    5: [(.785, .20, .60, .28, .650, .49, .700, .674, .690, .726, .618, .636, .545, .325, .395, .370, .060),
        (.520, .185, .62, .280, .652, .47, .700, .690, .694, .742, .615, .672, .515, .330, .335, .420, .055),
        (.130, .155, .74, .235, .606, .42, .640, .678, .656, .750, .568, .702, .462, .340, .265, .470, .052),
        (-.270, .120, .72, .180, .520, .33, .495, .592, .532, .696, .440, .662, .352, .335, .215, .465, .052),
        (-.670, .090, .66, .130, .425, .235, .342, .400, .348, .505, .285, .490, .238, .275, .178, .370, .052),
        (-1.050, .075, .58, .100, .370, .155, .282, .230, .268, .290, .238, .284, .208, .200, .165, .265, .055),
        (-1.450, .056, .50, .078, .358, .106, .294, .142, .280, .166, .258, .166, .228, .142, .190, .155, .120),
        (-1.780, .045, .44, .064, .350, .080, .318, .098, .305, .110, .284, .110, .255, .106, .230, .105, .180)],
}


def pod_net(p):
    body = []
    for r in PODS[p]:
        x = r[0]
        q = [[x, r[1], r[2]], [x, r[3], r[4]], [x, r[5], r[6]], [x, r[7], r[8]], [x, r[9], r[10]], [x, r[11], r[12]], [x, r[13], r[14]], [x, r[15], r[16]], [x, r[15] - .20 if x > -1.2 else .02, r[16] - .004]]
        body.append(q)
    body = A(body)
    f = body[0].copy()                           # agiz dudagi
    # plandaki kavis: omuz geriye kacar; 3+ evrede ust dudak alttan one cikar (overbite)
    ob = {1: .05, 2: .02, 3: -.05, 4: -.095, 5: -.135}[p]
    off = {0: .03, 1: .02, 2: .0, 3: -.035, 4: -.095 + ob * .35, 5: -.075 + ob}
    for j, d in off.items():
        f[j, 0] += d
    cy = (f[2, 1] + f[4, 1]) / 2; cz = (f[2, 2] + f[5, 2]) / 2

    def lipset(dx, inset, tuck):
        q = f.copy()
        for j in range(9):
            if 2 <= j <= 5:
                d = A([0, cy - f[j, 1], cz - f[j, 2]]); L = np.linalg.norm(d); q[j] = f[j] + d / L * min(inset, L * .8); q[j, 0] = f[j, 0] + dx
            elif j <= 1:
                q[j] = f[j] + A([dx, -.05 * tuck, -.05 * tuck])
            else:
                q[j] = f[j] + A([.02 + max(0, dx), -.14 * tuck - .02, 0])
        return q
    fr = f.copy()
    for j in (6, 7, 8):
        fr[j, 0] += .06; fr[j, 1] -= .05
    duct1 = lipset(-.34, .060, 1.0); duct0 = lipset(-.12, .040, 1.0); lip1 = lipset(.012, .030, 1.0); lip0 = lipset(.030, .012, .8)
    return np.concatenate([duct1[None], duct0[None], lip1[None], lip0[None], fr[None], body[1:]])


def sidepod(p):
    g = Geo(f"sidepod_{p}", zone=2, sharp=50)
    N = pod_net(p); nu = [1, 2, 2, 2, 4, 4, 4, 4, 4, 3, 2]
    kv = [2, 3, 3, 4, 4, 3, 3, 2, 1]
    S = surf(N, nu, kv[:N.shape[1] - 1])
    cu = np.cumsum([0] + nu); cv = np.cumsum([0] + kv)
    def mat(i, j):
        if i < cu[2]:
            return "Dark"
        return "Paint"
    g.grid(S, "Paint", matfn=mat)
    # radyator yuzu
    ring = S[1, cv[2]:cv[5] + 1]
    fc = np.concatenate([ring, [[ring[0, 0], .28, ring[-1, 2]], [ring[0, 0], .28, ring[0, 2]]]])
    c = fc.mean(0)
    g.grid(np.stack([fc, np.repeat(c[None], len(fc), 0)]), "Dark", closed_v=True)
    # agiz ici dikey lameller: on kenari ust dudaktan alt dudaga yatar
    F = N[4]; nv = {1: 0, 2: 1, 3: 2, 4: 3, 5: 4}[p]
    pb = _bvh(S)

    def under(x, y, z):            # ust deriyi delmesin
        h = pb.ray_cast(Vector((x, y, 1.2)), Vector((0, 0, -1)))[0]
        return min(z, h.z - .016) if h else z
    for k in range(nv):
        y = lerp(.37, F[4, 1] - .05, (k + 1) / (nv + 1))
        xt, xb = np.interp(y, F[2:5, 1], F[2:5, 0]) - .07, np.interp(y, [.35, F[5, 1], F[4, 1]], [F[5, 0], F[5, 0], F[4, 0]]) - .05
        zt, zb = np.interp(y, F[2:5, 1], F[2:5, 2]) - .006, F[5, 2] + .004
        shell(g, [[[lerp(xb, xt, v) - .11 * u, y, under(lerp(xb, xt, v) - .11 * u, y, lerp(zb, zt, v))] for v in (0, .5, 1)] for u in (0, .5, 1)], .006, "Carbon")
    # sogutma solungaclari (kutunun ustunde) -- yuzeye oturan kaldirilmis lameller
    if p >= 2:
        n = {2: 3, 3: 4, 4: 5, 5: 6}[p]
        for k in range(n):
            x = -.34 - .092 * k
            yc = pchip([-1.1, -.7, -.3, .1], [.20, .28, .37, .43], A([x]))[0] * {2: 1.04, 3: 1, 4: .98, 5: .95}[p]
            w = {2: .055, 3: .066, 4: .076, 5: .084}[p] * lerp(1, .66, k / max(1, n - 1))
            gill(g, pb, x, yc, w, .040, .015)
    g.mirror()
    return g


def _bvh(S):
    from mathutils.bvhtree import BVHTree
    nu, nv = S.shape[:2]; V = [Vector(p) for p in S.reshape(-1, 3)]
    F = [(i * nv + j, (i + 1) * nv + j, (i + 1) * nv + j + 1, i * nv + j + 1) for i in range(nu - 1) for j in range(nv - 1)]
    return BVHTree.FromPolygons(V, F)


def gill(g, bvh, x, yc, w, ch, lift, top=True, zc=None, side=False, sk=.030):
    """Yuzeyden kalkan egik lamel; arkasinda karanlik yarik."""
    rows, dark = [], []
    V = (-1, -.55, .55, 1)
    for v in V:
        row, dr = [], []
        for u in (0, .5, 1):
            for tgt, uu in ((row, u), (dr, .30 + 1.02 * u)):
                px = x - ch * uu - sk * v * (1 if side else -1)
                h = bvh.ray_cast(Vector((px, 1.2, zc + w * v)), Vector((0, -1, 0))) if side else bvh.ray_cast(Vector((px, yc + w * v, 1.3)), Vector((0, 0, -1)))
                if h[0] is None:
                    return
                n = A(h[1])
                if n @ (A([0, 1, 0]) if side else A([0, 0, 1])) < 0:
                    n = -n
                q = A(h[0]); e = 1 - abs(v) ** 4
                tgt.append(q + n * ((-.003 + lift * u ** 1.3 * (.35 + .65 * e)) if tgt is row else .0014))
        rows.append(row); dark.append(dr)
    shell(g, rows, .0035, "Paint")
    g.grid(dark, "Dark")


# ============================================================ GUC UNITESI
def cover_net(p):
    """Motor kapagi yarim kesiti: 0 tepe ... 7 kutunun icine gomulu alt."""
    P = {
        #  agiz: yari gen, tepe, taban ; govde sisligi ; kuyruk yuksekligi
        1: dict(mw=.082, mt=.972, mb=.846, k=1.10, tail=.500, bl=.0),
        2: dict(mw=.086, mt=.982, mb=.844, k=1.04, tail=.485, bl=.0),
        3: dict(mw=.092, mt=.988, mb=.842, k=1.0, tail=.470, bl=.012),
        4: dict(mw=.100, mt=.992, mb=.842, k=.94, tail=.455, bl=.022),
        5: dict(mw=.108, mt=.998, mb=.838, k=.88, tail=.440, bl=.034),
    }[p]
    k, t, b = P["k"], P["tail"], P["bl"]; mw, mt, mb = P["mw"], P["mt"], P["mb"]
    # x, tepe z, sonra (y,z) x6
    R = [
        (-.300, mt + .008, (.050, mt), (mw * 1.02, mt - .050), (.118 * k + b * .3, .880), (.165 * k, .800), (.235, .735), (.262, .600)),
        (-.550, mt - .035, (.046, mt - .045), (.090, .960), (.128 * k + b, .850), (.180 * k + b, .740), (.230, .650), (.245, .520)),
        (-.850, mt - .125, (.040, mt - .140), (.078, .860), (.120 * k + b, .755), (.170 * k + b, .640), (.205, .540), (.215, .430)),
        (-1.150, lerp(mt, t, .52), (.034, lerp(mt, t, .55)), (.066, .725), (.102 * k + b * .7, .630), (.138 * k + b * .5, .530), (.160, .440), (.165, .350)),
        (-1.450, lerp(mt, t, .84), (.028, lerp(mt, t, .87)), (.052, .560), (.078 * k, .500), (.104, .430), (.118, .365), (.120, .300)),
        (-1.720, t - .02, (.022, t - .035), (.040, t - .065), (.056, t - .10), (.072, .345), (.080, .310), (.080, .270)),
        (-1.860, t - .075, (.018, t - .082), (.030, t - .095), (.042, t - .115), (.050, .325), (.056, .300), (.056, .280)),
    ]
    net = []
    for r in R:
        x = r[0]
        net.append([[x, 0, r[1]], [x, r[2][0], r[2][1]], [x, r[3][0], r[3][1]], [x, r[4][0], r[4][1]], [x, r[5][0], r[5][1]], [x, r[6][0], r[6][1]], [x, r[7][0], r[7][1]]])
    net = A(net)
    # on: agiz halkasi + bas arkasi omuzlari
    front = A([[-.085, 0, mt], [-.085, mw * .62, mt - .004], [-.092, mw * 1.02, mt - .060], [-.110, mw * .86, mb + .010], [-.060, .175, .806], [-.075, .262, .765], [-.075, .292, .640]])
    f2 = A([[-.150, 0, mt + .007], [-.150, .058, mt + .001], [-.155, mw * 1.10, mt - .056], [-.165, .106 + b * .2, .872], [-.130, .182, .806], [-.150, .262, .752], [-.150, .290, .620]])
    return np.concatenate([front[None], f2[None], net]), P


def power_unit(p):
    g = Geo(f"powerUnit_{p}", zone=5, sharp=46)
    N, P = cover_net(p); mw, mt, mb = P["mw"], P["mt"], P["mb"]
    S = surf(N, [2, 3, 4, 4, 4, 3, 3, 2], [2, 3, 3, 3, 3, 2], v0="mirror")
    H = Geo("t"); H.grid(S, "Paint"); H.mirror(); g.merge(H)
    # agiz: on kenar 0..3 + alt yay
    fr = S[0][:2 + 3 + 3 + 1]; half = fr
    bot = curve(A([half[-1], [half[-1][0] - .002, mw * .45, mb - .006], [half[-1][0] - .002, 0, mb - .010]]), 5)[1:]
    ring = np.concatenate([half, bot]); L = np.concatenate([ring, (ring[1:-1] * A([1, -1, 1]))[::-1]])
    Lc = curve(L, 36, closed=True)
    g.tube(Lc, .0075, 6, "Carbon", closed=True)
    c = Lc.mean(0)
    rings = [Lc]
    for dx, s in ((-.02, .93), (-.10, .84), (-.20, .74)):
        rings.append((Lc - c) * A([.2, s, s]) + c + A([dx, 0, -.01 * (1 - s)]))
    rings.append(np.repeat(rings[-1].mean(0)[None], 36, 0))
    g.grid(rings, "Dark", closed_v=True)
    # agzin alti: roll-bar kaplamasi
    e = S[0][8:]                      # agiz kosesinden omuza inen kenar
    K = []
    for t in np.linspace(0, 1, len(e)):
        q = e[int(round(t * (len(e) - 1)))]
        K.append([[q[0] + .030 * (1 - s * s) * (1 - t * .3), q[1] * s, q[2] - (.010 if t == 0 else 0) * (1 - s * s)] for s in np.linspace(-1, 1, 11)])
    g.grid(K, "Paint")
    # agiz bolmeleri
    if p >= 3:
        for y in ((0,) if p < 5 else (-.036, .036)):
            g.box((-.115, y, (mt + mb) / 2 - .002), (.05, .006, (mt - mb) * .96), "Carbon", .002)
    if p >= 4:      # yan kulaklar
        for s in (-1, 1):
            w = .030 if p == 4 else .038
            S2 = [sup(x, s * (mw + dy), z, w * k, .040 * k, 2.6, 14) for x, dy, z, k in ((-.105, .022, .928, 1.0), (-.18, .022, .924, 1.05), (-.34, .010, .902, .95), (-.56, -.018, .860, .5))]
            g.grid(bs(S2, seg(4, 3)), "Paint", closed_v=True)
            g.tube(S2[0], .0045, 6, "Carbon", closed=True)
            a = A(S2[0]); cc = a.mean(0)
            g.grid(np.stack([a, (a - cc) * .8 + cc - A([.05, 0, 0]), np.repeat((cc - A([.06, 0, 0]))[None], len(a), 0)]), "Dark", closed_v=True)
    # T-kamera
    zt = mt + .003
    g.tube([[-.155, 0, zt - .01], [-.158, 0, zt + .042]], (.010, .024), 10, "Dark", up=(1, 0, 0))
    a = np.linspace(-.098, .098, 9)
    g.grid([sup(0, 0, 0, .024 * (1 if abs(y) < .09 else .75), .0165 * (1 if abs(y) < .09 else .7), 2.6, 14)[:, [1, 0, 2]] + A([-.152, y, zt + .052]) for y in a], "TyreBand" if False else "Dark", closed_v=True, caps=(True, True))
    # ---- kopekbaligi yuzgeci
    bv = _bvh(S)
    def topz(x):
        u = np.linspace(0, 1, 60); xs = bs(N[:, 0, 0], u * (len(N) - 1)); zs = bs(N[:, 0, 2], u * (len(N) - 1))
        return float(np.interp(-x, -xs, zs))
    if p >= 2:
        x0, x1, h1, tr = {2: (-.95, -1.55, .085, .10), 3: (-.70, -1.62, .150, .16), 4: (-.48, -1.655, .235, .16), 5: (-.36, -1.670, .330, .20)}[p]
        M = []
        for u in np.linspace(0, 1, 20):
            x = lerp(x0, x1, u); zb = topz(x) - .012
            ztop = topz(x0) + .004 - (topz(x0) + .004 - (topz(x1) + h1)) * u ** {2: 1, 3: 1.05, 4: 1.12, 5: 1.35}[p]
            ztop = max(ztop, zb + .014)
            back = tr * smooth(.72, 1, u) * .5
            M.append([[x + back * (v if p < 5 else v ** 1.6) * (1 if p != 3 else .6) - (0 if p < 5 else .03 * math.sin(math.pi * v) * smooth(.8, 1, u)), 0, lerp(zb, ztop, v)] for v in np.linspace(0, 1, 8)])
        th = np.ones((20, 8)) * .010; th[:, 0] = .034; th[:, 1] = .018
        shell(g, M, th, "Paint", edge="Carbon")
    # ---- egzoz
    ex = {1: (.036, -1.93), 2: (.040, -1.94), 3: (.045, -1.95), 4: (.049, -1.96), 5: (.054, -1.97)}[p]
    r, xe = ex; z0 = P["tail"] - .075
    prof = [(-1.62, r * .9), (-1.80, r), (xe, r * 1.02)]
    pts = [[-1.55, 0, z0 - .02], [-1.75, 0, z0 + .000], [xe, 0, z0 + .018]]
    g.tube(curve(pts, 8), r, 22, "Metal", caps=False, up=(0, 0, 1))
    q = curve(pts, 8); T = norm(q[-1] - q[-2])
    g.tube([q[-1], q[-1] - T * .004, q[-1] - T * .16], lambda s: r * .90, 22, "Dark", caps=(True))
    g.tube([q[-1] - T * .003, q[-1] + T * .002], lambda s: r * .985, 22, "Metal")
    g.tube([q[-1] + T * .0025, q[-1] + T * .003], lambda s: r * .86, 22, "Dark")
    if p >= 3:       # wastegate
        for s in (-1, 1):
            g.tube([[-1.70, s * (r + .020), z0 - .015], [xe + .02, s * (r + .018), z0 + .005]], .014, 12, "Metal")
            g.tube([[xe + .0195, s * (r + .018), z0 + .005], [xe + .019, s * (r + .018), z0 + .005]], .0115, 12, "Dark")
    if p >= 4:       # egzoz kanatcigi
        for k in range(p - 3):
            M = [[[-1.90 - .045 * v - .02 * k, y, z0 + .088 + .045 * k + .020 * v + .02 * (abs(y) / .13) ** 2] for v in np.linspace(0, 1, 4)] for y in np.linspace(-.13 + .02 * k, .13 - .02 * k, 11)]
            shell(g, M, .005, "Carbon")
            for s in (-1, 1):
                g.tube([[-1.90, s * .05, z0 + .03], [-1.915 - .02 * k, s * .055, z0 + .092 + .045 * k]], (.003, .016), 6, "Carbon", up=(1, 0, 0))
    # ---- solungaclar (motor kapaginin yani)
    G = Geo("t")
    n = {1: 0, 2: 2, 3: 3, 4: 5, 5: 6}[p]
    for k in range(n):
        x = -.70 - .090 * k; zc = pchip([-1.3, -1.0, -.6], [.585, .665, .775], A([x]))[0]
        gill(G, bv, x, 0, {2: .045, 3: .055, 4: .060, 5: .066}[p] * lerp(1, .62, k / max(1, n - 1)), .040, .015, zc=zc - .035, side=True)
    if G.v:
        G.mirror(); g.merge(G)
    # arka sicak hava cikisi (top): 5. evre genis agiz
    return g


# =============================================================== SUSPANSIYON
def arm(g, a, b, ch=.060, t=.012, mat="Carbon", tw=0.0):
    a, b = A(a, float), A(b, float)
    P = np.linspace(a, b, 4); n = 12; ang = np.linspace(0, 2 * math.pi, n, endpoint=False)
    pr = np.stack([np.cos(ang), np.sin(ang) * (.62 + .38 * np.cos(ang))], 1)
    T = norm(b - a); f = A([1.0, 0, tw]); s = norm(f - (f @ T) * T); u = norm(np.cross(s, T))
    if u[2] < 0:
        u = -u
    G = [p + pr[:, :1] * ch / 2 * s + pr[:, 1:] * t / 2 * u for p in P]
    g.grid(G, mat, closed_v=True, caps=(True, True))


def suspension(p):
    """-> gövdeye bagli kollar, {teker: fren tamburu Geo}, {teker: jant kapagi Geo}"""
    g = Geo(f"suspension_{p}", zone=6, sharp=40)
    ch = {1: .034, 2: .050, 3: .064, 4: .082, 5: .098}[p]; t = {1: .020, 2: .015, 3: .015, 4: .016, 5: .017}[p]
    ad = {1: 0, 2: .012, 3: .030, 4: .048, 5: .066}[p]       # anti-dive egimi
    yo = .640
    ins = lambda x, z: [x, tub_side(x, z) - .03, z]
    # on ust salincak
    arm(g, ins(1.80, .462 + ad * .35), [1.590, yo, .520 + DZ], ch, t); arm(g, ins(1.36, .585 - ad), [1.560, yo, .520 + DZ], ch, t)
    # on alt salincak
    arm(g, ins(1.83, .330 + ad * .3), [1.590, yo, .262 + DZ], ch, t); arm(g, ins(1.32, .345 - ad), [1.555, yo, .262 + DZ], ch * 1.1, t)
    # direksiyon kolu + itme cubugu
    arm(g, ins(1.70, .420), [1.700, yo, .390 + DZ], ch * .62, t * .9)
    arm(g, ins(1.52, .560), [1.560, yo - .035, .285 + DZ], ch * .52, t)
    # arka
    r = lambda x: .07 + .05 * smooth(-1.9, -1.2, x)
    arm(g, [-1.28, .10, .455 + ad * .3], [-1.555, .565, .525 + DZ], ch, t); arm(g, [-1.80, .04, .400], [-1.60, .565, .525 + DZ], ch, t)
    arm(g, [-1.20, .10, .235 - ad * .2], [-1.560, .565, .235 + DZ], ch * 1.1, t); arm(g, [-1.84, .05, .285], [-1.590, .565, .235 + DZ], ch, t)
    arm(g, [-1.80, .05, .325], [-1.745, .565, .345 + DZ], ch * .6, t)
    arm(g, [-1.36, .10, .42], [-1.52, .540, .265 + DZ], ch * .5, t)
    g.tube([[-1.575, .04, .355], [-1.575, .20, .365], [-1.575, .56, .383 + DZ]], .024, 14, "Metal" if p < 3 else "Carbon")
    if p >= 4:       # tahrik mili kaportasi
        arm(g, [-1.575, .10, .362], [-1.575, .56, .383 + DZ], .120 if p == 4 else .150, .058)
    g.mirror()
    br, cov = {}, {}
    for w, x, yc, wd in (("F", XF, YF, WF), ("R", XR, YR, WR)):
        h = wd / 2
        b = Geo(f"brake_{p}_{w}", zone=6, sharp=40)      # yerel: +y disari, merkez goebekte
        yi = -h - (.028 if w == "F" else .012)
        rr = .215 if p > 1 else .175
        b.revolve([[yi, .02], [yi - .002, rr * .62], [yi + .004, rr * .93], [yi + .016, rr], [h - .115, rr + .004], [h - .112, rr - .01], [h - .110, .02]], 34, mat="Carbon")
        if p == 1:     # gorunen disk
            b.revolve([[-.004, .06], [-.004, .195], [.022, .195], [.022, .06]], 44, mat="Metal")
            b.box((.02, 0.0, .165), (.11, .07, .055), "Metal", .012)
        fwd = 1
        # hava girisleri
        def scoop(z, hw, hh, ln, dep):
            S = [sup(0, 0, 0, hw * k, hh * k, 3.2, 14) + A([xx, yi - dep * d, z]) for xx, k, d in ((ln, 1.0, 1), (ln - .012, 1.08, 1), (ln * .45, 1.0, .75), (-.02, .8, .1), (-.09, .45, -.3))]
            b.grid(bs(S, seg(5, 2)), "Carbon", closed_v=True)
            a = A(S[0]); c = a.mean(0)
            b.grid(np.stack([a, (a - c) * .86 + c - A([.012, 0, 0]), (a - c) * .7 + c - A([.07, 0, 0]), np.repeat((c - A([.07, 0, 0]))[None], len(a), 0)]), "Dark", closed_v=True)
        if p >= 2:
            sc = {2: (.018, .040, .14), 3: (.022, .055, .165), 4: (.026, .072, .185), 5: (.028, .090, .20)}[p]
            scoop(.045 if w == "F" else .060, *sc[:2], sc[2], sc[0] + .010)
        # ic yuz kanatciklari
        for k in range({1: 0, 2: 1, 3: 3, 4: 5, 5: 7}[p]):
            zz = -.165 + .055 * k if w == "F" else -.14 + .052 * k
            wv = min(.055, .030 + .006 * p) * (1 if w == "F" else .62)
            if abs(zz) < .20 and not (p >= 2 and -.05 < zz - .05 < .05 and False):
                M = [[[lerp(.10, -.15, u), yi + .006 - wv * v * math.sin(math.pi * lerp(.15, .8, u)), zz + .035 * u ** 1.6 + .008 * v] for v in np.linspace(0, 1, 3)] for u in np.linspace(0, 1, 6)]
                shell(b, M, .0045, "Carbon")
        if p >= 4 and w == "F":      # dikey uc plakasi
            M = [[[lerp(.13, -.12, u), yi - .050 - .006 * v, lerp(-.17, .17 if p == 5 else .06, v) + .02 * u] for v in np.linspace(0, 1, 7)] for u in np.linspace(0, 1, 5)]
            shell(b, M, .005, "Carbon")
        br[w] = b
        # ---- jant kapagi (evre 2+)
        c = Geo(f"cover_{p}_{w}", zone=7, sharp=36)
        if p >= 2:
            y0 = h - .010
            m = "Rim" if p < 4 else "Paint"
            if p == 2:       # duz kapak, ortasi acik
                c.revolve([[y0 - .014, .243], [y0 - .004, .236], [y0 - .006, .205], [y0 - .022, .120], [y0 - .040, .072], [y0 - .058, .066], [y0 - .060, .050]], 48, mat="Rim")
            if p == 3:       # canak kapak + renkli halka
                c.revolve([[y0 - .014, .243], [y0 - .003, .236], [y0 - .002, .222], [y0 - .010, .212]], 48, mat="Paint")
                c.revolve([[y0 - .010, .212], [y0 - .014, .200], [y0 - .036, .110], [y0 - .050, .066], [y0 - .058, .048]], 48, mat="Rim")
            if p >= 4:       # turbin kapak: kivrik kanatlar
                nb = 9 if p == 4 else 14
                c.revolve([[y0 - .014, .243], [y0 - .002, .237], [y0 - .001, .224], [y0 - .007, .214], [y0 - .026, .208]], 48, mat="Paint")
                c.revolve([[y0 - .034, .212], [y0 - .044, .150], [y0 - .054, .060]], 40, mat="Dark")
                c.revolve([[y0 - .040, .088], [y0 - .022, .080], [y0 - .020, .066], [y0 - .026, .056], [y0 - .050, .046]], 48, mat="Paint" if p == 5 else "Rim")
                for k in range(nb):
                    a0 = 2 * math.pi * k / nb; M = []
                    for t2 in np.linspace(0, 1, 5):
                        rrr = lerp(.078, .218, t2); hw = (math.pi / nb) * (.80 if p == 4 else .74)
                        tw = a0 + (.55 if p == 5 else .30) * t2 ** 1.2
                        M.append([[math.cos(tw + hw * s) * rrr, y0 - lerp(.024, .008, t2) - (.018 if p == 5 else .010) * (s + 1) / 2, math.sin(tw + hw * s) * rrr] for s in np.linspace(-1, 1, 3)])
                    shell(c, M, .004, "Rim" if p == 4 or k % 1 else "Rim")
            build_nut(c, y0 - .052)
        cov[w] = c
    return g, br, cov
