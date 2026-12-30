"""Face warp: one smooth space field that turns the base head into any face type (numpy only).

The same field is applied to every part of a look (head, scalp, hair, hats, glasses), so nothing has
to be re-fitted and no gap can open: two points that touch before the warp still touch after it.

    L  = landmarks(co, col)            # bald head: world points (N,3) and their sRGB base colour (N,3)
    nw = warp(points, L, params)       # new world points
    nw, nn = warp_normals(points, normals, L, params)

How the field is built
  1. Head shape: half-width curve over height, length of the lower face, cheek fullness, chin, crown.
     It is masked by the real neck crease (found per direction around the neck axis), so everything
     below the jaw stays where it is and the underside of the jaw blends from the fixed neck to the
     moved jaw line. Outside the head the displacement is that of the nearest skin: hair is carried
     along, not stretched.
  2. Features (eyes, brows, nose, mouth, ears): each one is moved as a whole by its own scale,
     rotation and shift around its own centre, so eyes stay round on a wide face and ears keep their
     shape while they follow the point where they attach. Between the features the skin takes the
     smoothest possible in-between (radial basis solution): no creases, no lumps, nothing tears.
  3. Normals go through the Jacobian of the field, so shading has no seam between moved and still parts.

Units: U = eye line to chin. Width values are fractions of the local half-width, scales are 1 + value,
shifts are fractions of U, angles are degrees (positive tilt = outer end up), browarch is a fraction of
the brow's own arch (-1 straight, +1 twice as arched).
"""
import numpy as np

PARAMS = dict(
    # head shape
    top=0, temple=0, cheek=0, jaw=0, chin=0,          # width change by height: crown, temples, cheekbones, jaw, chin
    round=0, square=0,                                # lower face outline toward an ellipse / a squircle (0..1)
    crown=0, length=0, puff=0, chinf=0,               # skull up, chin down, cheek fullness, chin forward (U)
    # eyes
    eye=0, eyew=0, eyeh=0, eyetilt=0, spread=0, eyez=0,
    # brows
    brow=0, browtilt=0, browth=0, browl=0, browarch=0,
    # nose
    nose=0, nosew=0, nosep=0, nosez=0,
    # mouth
    mouthw=0, mouthz=0, smile=0, lips=0,
    # ears
    ear=0, earh=0, earout=0, eartilt=0,
)
KNOTS = dict(top=-1.05, temple=-0.25, cheek=0.34, jaw=0.74, chin=1.0)   # heights in t = (eye line - z) / U


def sm(x):
    """Quintic smooth step (C2) from 0 to 1."""
    x = np.clip(x, 0, 1)
    return x * x * x * (x * (6 * x - 15) + 10)


# ---------------------------------------------------------------- landmarks

def _bins(z, y, lo, hi, step, f):
    """Per-bin reduction of y over z; returns bin centres and values (nan-filled bins interpolated)."""
    e = np.arange(lo, hi + step, step); i = np.digitize(z, e) - 1; c = e[:-1] + step / 2
    v = np.array([f(y[i == k]) if (i == k).any() else np.nan for k in range(len(c))])
    ok = ~np.isnan(v)
    return c, np.interp(c, c[ok], v[ok])


def _gauss(v, s):
    k = np.exp(-0.5 * (np.arange(-int(4 * s) - 1, int(4 * s) + 2) / s) ** 2); k /= k.sum(); h = len(k) // 2
    return np.convolve(np.pad(v, h, mode="edge"), k, mode="valid")


def _frame(q):
    """Tangent frame of a patch of surface points: u to +x, v up, n outward (toward -Y)."""
    n = np.linalg.eigh(np.cov((q - q.mean(0)).T))[1][:, 0]
    if n[1] > 0: n = -n
    u = np.cross(n, [0, 0, 1.0]); u /= np.linalg.norm(u)
    if u[0] < 0: u = -u
    v = np.cross(u, n); v = v if v[2] > 0 else -v
    return u, v, n


def landmarks(co, col):
    co = np.asarray(co, float); col = np.asarray(col, float)
    v = col.max(1); s = (v - col.min(1)) / np.maximum(v, 1e-6)
    top = co[:, 2].max()
    # eyes: the bright, unsaturated patches of the upper head
    w = (v > .75) & (s < .2) & (co[:, 2] > top - .25) & (co[:, 1] < np.percentile(co[co[:, 2] > top - .2, 1], .5) + .09) & (np.abs(co[:, 0]) > .008)
    zc = np.median(co[w, 2]); w &= np.abs(co[:, 2] - zc) < .05
    eyes = {}
    for side, sg in (("r", 1), ("l", -1)):
        q = co[w & (sg * co[:, 0] > 0)]; c0 = np.median(q, 0); q = q[np.linalg.norm(q - c0, axis=1) < .05]
        u, vv, n = _frame(q); a, b = (q - c0) @ u, (q - c0) @ vv
        al, ah, bl, bh = np.percentile(a, 1.5), np.percentile(a, 98.5), np.percentile(b, 1.5), np.percentile(b, 98.5)
        c = c0 + u * (al + ah) / 2 + vv * (bl + bh) / 2
        c = c + n * np.median((q - c) @ n)
        eyes[side] = dict(c=c, u=u, v=vv, n=n, rx=(ah - al) / 2, rz=(bh - bl) / 2)
    for k in ("rx", "rz"):                                       # one noisy side must not make the eyes uneven
        m = (eyes["r"][k] + eyes["l"][k]) / 2; eyes["r"][k] = eyes["l"][k] = m
    ez = (eyes["r"]["c"][2] + eyes["l"]["c"][2]) / 2; D = eyes["r"]["c"][0] - eyes["l"]["c"][0]
    # midline profile
    mid = (np.abs(co[:, 0]) < .006) & (co[:, 1] < eyes["r"]["c"][1] + .09)
    pz, py = _bins(co[mid, 2], co[mid, 1], ez - 2.3 * D, ez + .5 * D, .002, np.min)
    k = (pz > ez - .9 * D) & (pz < ez - .1 * D); nz = float(pz[k][np.argmin(py[k])]); ny = float(py[k].min())
    # chin: the lowest skin that is clearly in front of the neck
    k = (pz < nz - .25 * D) & (pz > nz - .75 * D); yn = float(np.median(py[(pz > nz - 1.4 * D) & (pz < nz - 1.05 * D)])); yc = float(np.median(py[k]))
    k = (np.abs(co[:, 0]) < .012) & (co[:, 1] < yn + .55 * (yc - yn)) & (co[:, 2] > nz - 1.4 * D) & (co[:, 2] < nz); chin = float(np.percentile(co[k, 2], .5))
    U = ez - chin; T = lambda z: (ez - z) / U
    chy = float(np.interp(ez - .92 * U, pz, py))
    # brows: dark patch above the lashes, separated from them by the largest empty gap
    brows = {}
    for side, sg in (("r", 1), ("l", -1)):
        e = eyes[side]
        d = (v < .4) & (sg * co[:, 0] > .004) & (np.abs(co[:, 0] - e["c"][0]) < 1.7 * e["rx"]) & (co[:, 1] < e["c"][1] + .05) & (co[:, 2] > e["c"][2]) & (co[:, 2] < e["c"][2] + 3.2 * e["rz"] + .01)
        q = co[d]; core = np.abs(q[:, 0] - e["c"][0]) < .5 * e["rx"]
        h = np.sort(q[core, 2]); h = h[h > e["c"][2] + .55 * e["rz"]]; g = np.diff(h); cut = h[np.argmax(g)] + g.max() / 2
        e["top"] = float(max(h[np.argmax(g)], e["c"][2] + e["rz"]))              # top of the lashes
        # the gap follows the arch of the lid: outer lashes hang lower than the middle of the lid
        b = q[q[:, 2] > cut - .35 * np.clip(np.abs(q[:, 0] - e["c"][0]) - .5 * e["rx"], 0, None)]
        med = np.median(b[:, 2]); b = b[np.abs(b[:, 2] - med) < .03]
        for _ in range(4):
            x = (b[:, 0] - e["c"][0]) / e["rx"]; f = np.polyfit(x, b[:, 2], 2); r = b[:, 2] - np.polyval(f, x)
            keep = np.abs(r) < max(2.6 * np.std(r), .004)
            if keep.all(): break
            b = b[keep]
        x0, x1 = np.percentile(b[:, 0], [1, 99]); u, vv, n = _frame(b)
        cx = (x0 + x1) / 2; f = np.polyfit(b[:, 0] - cx, b[:, 2], 2); r = b[:, 2] - np.polyval(f, b[:, 0] - cx)
        brows[side] = dict(c=np.array([cx, np.median(b[:, 1]), np.polyval(f, 0)]), u=u, v=vv, n=n, half=(x1 - x0) / 2,
                           th=float(np.percentile(np.abs(r), 95)), fit=[float(f[0]), float(f[1])])
    for k in ("half", "th"):
        m = (brows["r"][k] + brows["l"][k]) / 2; brows["r"][k] = brows["l"][k] = m
    # nose half-width: where the front surface at the nose tip stops receding fast
    k = (np.abs(co[:, 2] - nz) < .004) & (co[:, 1] < ny + .06) & (np.abs(co[:, 0]) < .5 * D)
    xb, yb = _bins(np.abs(co[k, 0]), co[k, 1], 0, .45 * D, .002, np.min); yb = _gauss(yb, 1.5); sl = np.gradient(yb, xb)
    j = int(np.argmax(sl)); j2 = j + int(np.argmax(sl[j:] < .45 * sl[j])) if (sl[j:] < .45 * sl[j]).any() else j + 4
    nose = dict(c=np.array([0, ny, nz]), rx=float(xb[j2]), base=float(yb[j2]))
    # mouth: reddest line between nose and chin
    k = (np.abs(co[:, 0]) < .55 * D) & (co[:, 1] < chy + .05) & (T(co[:, 2]) > T(nz) + .1) & (T(co[:, 2]) < .85)
    q, c = co[k], (col[k, 1] / np.maximum(col[k, 0], 1e-3)); ref = np.median(c)
    q0 = q[(np.abs(q[:, 0]) < .1 * D)]; c0 = c[np.abs(q[:, 0]) < .1 * D]; mz = float(np.median(q0[np.argsort(c0)[:max(8, len(c0) // 14)], 2]))
    xs = np.arange(.0, .5 * D, .004); con = []
    for x in xs:
        kk = (np.abs(np.abs(q[:, 0]) - x) < .003) & (np.abs(q[:, 2] - mz - .1 * x) < .012)
        con.append(ref - np.percentile(c[kk], 8) if kk.sum() > 6 else 0)
    con = np.array(con); on = con > .4 * con[:5].max(); mw = float(xs[np.argmin(on)] if not on.all() else xs[-1])
    k = (np.abs(co[:, 0]) < .004) & (np.abs(co[:, 2] - mz) < .004) & (co[:, 1] < chy + .05)
    mouth = dict(c=np.array([0, float(np.min(co[k, 1])), mz]), rx=float(np.clip(mw, .26 * D, .48 * D)))
    # neck: axis and radius at its narrowest slice under the chin, crease height per direction
    best = None
    for tt in np.arange(1.1, 1.4, .04):
        k = (np.abs(T(co[:, 2]) - tt) < .025) & (np.abs(co[:, 0]) < .9 * D) & (s > .25)      # skin only, no collar
        if k.sum() < 30: continue
        q = co[k]; yf = q[np.abs(q[:, 0]) < .01, 1]
        if len(yf) and (best is None or np.percentile(np.abs(q[:, 0]), 98) < best[0]): best = (float(np.percentile(np.abs(q[:, 0]), 98)), float(np.percentile(yf, 2)))
    R, yfr = best; cy = yfr + R
    r = np.hypot(co[:, 0], co[:, 1] - cy); phi = np.arctan2(np.abs(co[:, 0]), -(co[:, 1] - cy))        # 0 front, pi back
    ph, cr = [], []
    for a in np.linspace(0, np.pi, 13):
        k = (np.abs(phi - a) < .18) & (T(co[:, 2]) < 1.2) & (T(co[:, 2]) > .2)
        if k.sum() < 40: continue
        z_, r_ = _bins(co[k, 2], r[k], ez - 1.2 * U, ez - .2 * U, .004, np.max); r0 = r_[:3].mean()
        out = r_ > r0 + .22 * R
        if out.any(): ph.append(a); cr.append(z_[np.argmax(out)])
    ph, cr = np.array(ph), np.array(cr)
    if len(ph) < 6 or ph.max() < 2.4:                            # open head (no nape): assume the usual rise toward the back
        ph = np.array([0, np.pi / 2, np.pi]); cr = chin + U * np.array([.06, .2, .4])
    A = np.stack([np.ones_like(ph), np.cos(ph), np.cos(2 * ph)], 1); cz = np.linalg.lstsq(A, cr, rcond=None)[0]
    # skull next to the ears: quadric for x^2 over (y, z) that hugs the inner envelope, so the ears stay outside it
    ty = T(co[:, 2]); k = (ty > -.35) & (ty < .6); ax = np.abs(co[:, 0]); tip = co[k & (ax > np.percentile(ax[k], 99))]; ty0, tz0 = np.median(np.abs(tip), 0)[0], np.median(tip, 0)
    k = (np.abs(co[:, 1] - tz0[1]) < .62 * U) & (np.abs(co[:, 2] - tz0[2]) < .62 * U) & (ax > .55 * ty0) & (r > 1.2 * R)
    q = co[k]; B = lambda p: np.stack([np.ones(len(p)), p[:, 1], p[:, 1] ** 2, p[:, 2] - ez, (p[:, 2] - ez) ** 2, p[:, 1] * (p[:, 2] - ez), (p[:, 2] - ez) ** 3], 1)
    X = B(q); wt = np.ones(len(q))
    for it in range(40):
        sw = np.sqrt(wt)[:, None]; sk = np.linalg.lstsq(X * sw, q[:, 0] ** 2 * sw[:, 0], rcond=None)[0]
        res = np.abs(q[:, 0]) - np.sqrt(np.clip(X @ sk, 1e-6, None)); wt = np.where(res > .0015, .01 if it < 25 else 1e-4, 1.)
    ears = {}
    for side, sg in (("r", 1), ("l", -1)):
        m = (res > .005) & (sg * q[:, 0] > 0) & (np.abs(q[:, 1] - np.median(q[res > .012, 1])) < .25 * U) & (np.abs(q[:, 2] - np.median(q[res > .012, 2])) < .42 * U)
        e = q[m]; lo, hi = np.percentile(e, 1, axis=0), np.percentile(e, 99, axis=0); base = e[res[m] < .014]
        ears[side] = dict(a=np.array([0., np.median(base[:, 1]), (lo[2] + hi[2]) / 2]), lo=lo, hi=hi)
    for key in ("a", "lo", "hi"):                                # mirror-average: both ears get the same field
        for ax in (1, 2):
            m = (ears["r"][key][ax] + ears["l"][key][ax]) / 2; ears["r"][key][ax] = ears["l"][key][ax] = m
    ear_out = (ears["r"]["hi"][0] - ears["l"]["lo"][0]) / 2
    for side, sg in (("r", 1), ("l", -1)):
        ears[side]["a"][0] = sg * float(np.sqrt(np.clip(B(ears[side]["a"][None]) @ sk, 1e-6, None))[0])
        ears[side].update(out=float(ear_out), ry=float((ears[side]["hi"][1] - ears[side]["lo"][1]) / 2), rz=float((ears[side]["hi"][2] - ears[side]["lo"][2]) / 2), my=float((ears[side]["hi"][1] + ears[side]["lo"][1]) / 2))
    # head half-width without ears, over t; monotone outside the head so hair above/below keeps a value
    tg = np.arange(-1.6, 1.6, .02); noear = np.ones(len(co), bool)
    zz = (co[:, 2] > ears["r"]["lo"][2] - .01) & (co[:, 2] < ears["r"]["hi"][2] + .01); noear[zz] = (np.abs(co[zz, 0]) - np.sqrt(np.clip(B(co[zz]) @ sk, 1e-6, None))) < .004
    noear |= co[:, 1] < ears["r"]["lo"][1] - .002                 # the face in front of the ears always counts
    k = noear & (ty > -1.6) & (ty < 1.02) & (r > 1.1 * R)
    tb, wb = _bins(ty[k], np.abs(co[k, 0]), -1.6, 1.02, .04, lambda a: np.percentile(a, 99)); W = np.interp(tg, tb, wb); im = int(np.argmax(np.where(tg < .3, W, 0))); W[:im] = W[im]
    head = co[(ty < .6) & noear]
    L = dict(U=float(U), eye=float(ez), nose=nz, chin=chin, cx=0.0, D=float(D), chy=chy, cy=float(cy), R=R, crease=[float(c) for c in cz],
             eyes=eyes, brows=brows, nosef=nose, mouth=mouth, ears=ears, ear_y=float(ears["r"]["a"][1]), back=float(np.percentile(head[:, 1], 99.5)),
             top=float(top), W=[float(x) for x in _gauss(W, 3)], tg=[float(tg[0]), float(tg[1] - tg[0]), len(tg)], skull=[float(x) for x in sk])
    # width change that would turn this head's own lower outline into an ellipse (n=2) or a squircle (n=3.2)
    w0 = np.interp(.3, tg, L["W"]); L["lower"] = {}
    for name, n in (("round", 2.), ("square", 3.2)):
        want = w0 * (1 - np.clip((np.minimum(tg, .97) - .3) / .72, 0, 1) ** n) ** (1 / n); q_ = np.where(tg > .3, want / np.interp(np.minimum(tg, .97), tg, L["W"]), 1)
        L["lower"][name] = [float(x) for x in _gauss(np.clip(q_, 1, 2.3) - 1, 3)]
    k = (np.abs(ty - .5) < .05) & (np.abs(np.abs(co[:, 0]) - .6 * np.interp(.5, tg, W)) < .006) & (co[:, 1] < L["ear_y"])
    L["cheek_y"] = float(np.median(co[k, 1]))
    # forehead as a smooth surface y(x, z): brows slide on it instead of leaving it along a flat plane
    k = (ty > -1.1) & (ty < -.2) & (np.abs(co[:, 0]) < .95 * U) & (co[:, 1] < L["ear_y"] - .25 * U)
    for b_ in brows.values(): k &= ~((np.abs(co[:, 0] - b_["c"][0]) < 1.1 * b_["half"]) & (np.abs(_brow_h(co - b_["c"], b_)) < 1.3 * b_["th"]))
    L["fore"] = np.linalg.lstsq(_fore_basis(co[k, 0], co[k, 2], L), co[k, 1], rcond=None)[0]
    # face surface around each eye (depth along its normal over its own plane): the eyes slide on it, so a bigger or
    # wider-set eye bends around the temple instead of lifting off it
    for side, sg in (("r", 1), ("l", -1)):
        e = eyes[side]; d = co - e["c"]; a, b, h = d @ e["u"], d @ e["v"], d @ e["n"]; q = np.hypot(a / e["rx"], b / e["rz"])
        k = (q < 1.75) & (np.abs(h) < .035) & (sg * a > -1.25 * e["rx"]) & (np.abs(_brow_h(co - brows[side]["c"], brows[side])) > 1.2 * brows[side]["th"])
        a, b, h = a[k], b[k], h[k]; w = np.ones(len(a))
        for _ in range(12):
            sw = np.sqrt(w)[:, None]; f = np.linalg.lstsq(_quad(a, b) * sw, h * sw[:, 0], rcond=None)[0]; r = h - _quad(a, b) @ f; w = 1 / (1 + (r / .0012) ** 2)
        e["bend"] = f
        # lashes that reach beyond the eye outline (outer flick) belong to the eye and move with it
        a, b, h = d @ e["u"], d @ e["v"], d @ e["n"]; B_ = brows[side]
        k = (v < .4) & (sg * a > 1.1 * e["rx"]) & (sg * a < 2 * e["rx"]) & (np.abs(b) < 1.2 * e["rz"]) & (np.abs(h) < .04) & (_brow_h(co - B_["c"], B_) < -1.6 * B_["th"])
        e["lash"] = _thin(co[k], .004)
    L["ctrl"], L["tags"] = _controls(co, L)
    return L


def jsonable(o):
    if isinstance(o, dict): return {k: jsonable(v) for k, v in o.items() if not k.startswith("_")}
    if isinstance(o, np.ndarray): return o.tolist() if o.dtype.kind in "iu" else np.round(o, 6).tolist()
    if isinstance(o, (list, tuple)): return [jsonable(x) for x in o]
    return float(o) if isinstance(o, (np.floating, np.integer)) else o


# ---------------------------------------------------------------- the field

_TG = np.arange(-3.0, 3.0, .01)


def _curve(xs, ys, s):
    """Smooth curve through knots: linear interpolation blurred by a Gaussian (no overshoot, no lumps)."""
    return _gauss(np.interp(_TG, xs, ys), s / .01)


def _shape(p, L, P):
    """Head-shape displacement (no features)."""
    U, ez = L["U"], L["eye"]
    t = (ez - p[:, 2]) / U; x, y = p[:, 0], p[:, 1]
    tg = L["tg"][0] + L["tg"][1] * np.arange(L["tg"][2]); W = np.interp(t, tg, L["W"]) + .006
    ax = np.abs(x); xe = -.003 * np.logaddexp(-ax / .003, -W / .003) + .003 * np.log1p(np.exp(-W / .003)); xe = np.sign(x) * np.maximum(xe, 0)   # carried, not stretched, outside the skin
    # the neck stays: weight 0 on the neck, 1 on the jaw line, by height above the crease and distance from the neck axis
    dx, dy = x, y - L["cy"]; r = np.hypot(dx, dy); c1 = -dy / np.maximum(r, 1e-6); c = L["crease"]
    zc = c[0] + c[1] * c1 + c[2] * (2 * c1 * c1 - 1)
    a = np.clip((r - L["R"]) / (.62 * U), 0, 1); a = a * a / (a + .05) * 1.05        # starts at the neck, eases out toward the chin: the underside of the jaw stays straight
    wn = 1 - (1 - a) ** 2 * (1 - sm((p[:, 2] - zc) / (.5 * U)))
    front = 1 - sm((y - L["ear_y"]) / max(.9 * (L["back"] - L["ear_y"]), .03))   # the lower back of the head is not face
    k = KNOTS
    skull = np.interp(t, _TG, _curve([k["top"], k["temple"], k["cheek"], k["jaw"]], [P["top"], P["temple"], .35 * P["temple"], 0], .16))
    face = np.interp(t, _TG, _curve([k["temple"], k["cheek"], k["jaw"], k["chin"], 1.3], [0, P["cheek"] - .35 * P["temple"], P["jaw"], P["chin"], P["chin"]], .12))
    face = face + np.interp(t, tg, P["round"] * np.array(L["lower"]["round"]) + P["square"] * np.array(L["lower"]["square"]))
    out = np.zeros_like(p)
    out[:, 0] = xe * (skull + face * front)
    out[:, 2] = -P["length"] * U * np.interp(t, _TG, _curve([-.1, 1.0], [0, 1.0], .1)) * front
    out[:, 2] += P["crown"] * U * np.interp(-t, _TG, _curve([.1, max((L["top"] - ez) / U, .8)], [0, 1.0], .15))
    if P["puff"]:
        cz, cx = ez - .56 * U, .6 * np.interp(.56, tg, L["W"])
        for sg in (1, -1):
            d2 = ((x - sg * cx) / (.36 * U)) ** 2 + ((y - L["cheek_y"]) / (.42 * U)) ** 2 + ((p[:, 2] - cz) / (.3 * U)) ** 2
            b = P["puff"] * U * np.exp(-.5 * d2 * 1.6)
            out[:, 0] += sg * .62 * b; out[:, 1] -= .75 * b; out[:, 2] -= .12 * b
    if P["chinf"]:
        d2 = (x / (.3 * U)) ** 2 + ((y - L["chy"]) / (.35 * U)) ** 2 + ((t - .92) / .2) ** 2
        out[:, 1] -= P["chinf"] * U * np.exp(-.5 * d2)
    return out * (wn * _low(t))[:, None]


def _low(t):
    return 1 - sm((t - 1.04) / .34)                               # nothing below the chin moves


def _rot(a, b, deg):
    c, s = np.cos(np.radians(deg)), np.sin(np.radians(deg)); return a * c - b * s, a * s + b * c


# --- features: where each one is (control points on the skin) and how it moves

ANCHOR, EYE, BROW, EAR, NOSE, MOUTH, GUIDE = 0, 1, 3, 5, 7, 8, 9  # tags; +1 = left side
MQ = .008                                                         # softness of the radial basis (m)
REG = 2e-3                                                        # how much a control point may miss its target for a smoother field


def _brow_h(d, k):
    x = np.clip(d[:, 0], -1.25 * k["half"], 1.25 * k["half"]); return d[:, 2] - (k["fit"][0] * x ** 2 + k["fit"][1] * x)


def _fore_basis(x, z, L):
    X, Z = (x / L["U"]) ** 2, (z - L["eye"]) / L["U"]; return np.stack([np.ones(len(X)), X, X * X, Z, Z * Z, Z ** 3, X * Z, X * Z * Z], 1)


def _quad(a, b):
    return np.stack([np.ones(len(a)), a, b, a * a, a * b, b * b], 1)


def _skull_out(p, L):
    y, z = p[:, 1], p[:, 2] - L["eye"]
    return np.abs(p[:, 0]) - np.sqrt(np.clip(np.stack([np.ones(len(p)), y, y ** 2, z, z ** 2, y * z, z ** 3], 1) @ np.array(L["skull"]), 1e-6, None))


def _thin(p, s):
    """One point per voxel of size s."""
    _, i = np.unique(np.floor(p / s).astype(np.int64), axis=0, return_index=True); return p[i]


def _snap(p, uv, want):
    """The points of p whose surface coordinates uv are nearest to the wanted ones (each at most once)."""
    return p[np.unique([int(np.argmin(((uv - w) ** 2).sum(1))) for w in want])]


def _far(p, q, d):
    """Points of p farther than d from every point of q."""
    if not len(q): return p
    return p[np.min(np.linalg.norm(p[:, None] - q[None], axis=2), axis=1) > d]


def _controls(co, L):
    U = L["U"]; t = (L["eye"] - co[:, 2]) / U; pts, tags = [], []
    def add(q, tag): pts.append(q); tags.append(np.full(len(q), tag))
    skin = co[t < 1.6]
    for j, (side, sg) in enumerate((("r", 1), ("l", -1))):
        # Points on smooth curves (rings around the eye, rows along the brow), so lash line and brow edge stay smooth.
        # Both carry a border of skin with them: the soft edge of lashes and hairs is moved, not stretched. Where they
        # nearly touch, each border gets a fifth of the gap and the rest of it takes up the difference (see _moves).
        k, e = L["brows"][side], L["eyes"][side]; lift = e["top"] - e["c"][2]
        wide = lambda a: e["rx"] * np.where(sg * a > 0, 1.2, 1.02)
        def gap(x):
            dx = x - k["c"][0]; low = k["c"][2] + k["fit"][0] * dx ** 2 + k["fit"][1] * dx - k["th"]; a = x - e["c"][0]
            return np.where(np.abs(dx) < 1.1 * k["half"], np.maximum(low - e["c"][2] - lift * np.sqrt(np.clip(1 - (a / wide(a)) ** 2, 0, 1)), 0), 1.)
        want = []
        for s in (1., .74, .48, .2):
            n = max(int(round(5.6 * s * e["rx"] / .0055)), 5); th = np.arange(n) * 2 * np.pi / n; ca, sa = np.cos(th), np.sin(th); a = s * wide(ca) * ca; b = s * np.where(sa > 0, lift, 1.04 * e["rz"]) * sa
            if s == 1.: m = np.where(sa > 0, np.minimum(.035 * U, .2 * gap(e["c"][0] + a)), .015 * U); a, b = a + ca * np.minimum(m, .02 * U), b + sa * m
            want.append(np.stack([a, b], 1))
        d = skin - e["c"]; near = np.abs(d @ e["n"]) < .03; d = d[near]
        ring = _snap(skin[near], np.stack([d @ e["u"], d @ e["v"]], 1), np.concatenate(want))
        add(np.concatenate([ring, _far(np.asarray(e["lash"]).reshape(-1, 3), ring, .003)]), EYE + j)
        x = np.linspace(-1, 1, max(int(round(2 * k["half"] / .0055)), 6)) * (k["half"] + .02 * U); m = np.minimum(.022 * U, .2 * gap(k["c"][0] + x))
        want = np.concatenate([np.stack([x, h], 1) for h in (-k["th"] - m, np.full(len(x), -.45 * k["th"]), np.full(len(x), .45 * k["th"]), np.full(len(x), k["th"] + .022 * U))])
        d = skin - k["c"]; near = (np.abs(d @ k["n"]) < .03) & (sg * skin[:, 0] > .003); d = d[near]
        add(_snap(skin[near], np.stack([d[:, 0], d[:, 2] - k["fit"][0] * d[:, 0] ** 2 - k["fit"][1] * d[:, 0]], 1), want), BROW + j)
        r = L["ears"][side]
        add(_thin(skin[(_skull_out(skin, L) > .004) & (sg * skin[:, 0] > 0) & (np.abs(skin[:, 1] - r["my"]) < 1.15 * r["ry"]) & (np.abs(skin[:, 2] - r["a"][2]) < 1.12 * r["rz"])], .01), EAR + j)
    mid = skin[(np.abs(skin[:, 0]) < .01) & (skin[:, 1] < L["cy"])]; h = np.linspace(-.2, .2, 5) * U + .5 * (L["brows"]["r"]["c"][2] + L["brows"]["l"]["c"][2])
    guide = _snap(mid, mid[:, [0, 2]], np.stack([0 * h, h], 1))                # bare skin between the brows (see _solve)
    N = L["nosef"]; d = skin - N["c"]
    q = np.sqrt((d[:, 0] / (.92 * N["rx"])) ** 2 + (d[:, 2] / (.8 * N["rx"])) ** 2)      # the bridge is left free: it follows both nose and eyes
    add(_thin(skin[(q < 1) & (d[:, 1] < N["base"] - N["c"][1] + .01)], .006), NOSE)
    M = L["mouth"]; d = skin - M["c"]
    add(_thin(skin[(np.sqrt((d[:, 0] / (1.12 * M["rx"])) ** 2 + (d[:, 2] / (.1 * U)) ** 2) < 1) & (np.abs(d[:, 1]) < .035)], .0065), MOUTH)
    f = np.concatenate([q for q, g in zip(pts, tags) if len(g) and g[0] not in (EAR, EAR + 1)]); e = np.concatenate([q for q, g in zip(pts, tags) if len(g) and g[0] in (EAR, EAR + 1)])
    add(_far(_far(_thin(skin[t[t < 1.6] < 1.35], .022), f, .3 * U), e, .17 * U), ANCHOR)          # skin away from the features keeps the head shape
    c = np.array([0, .5 * (L["ear_y"] + L["cheek_y"]) + .02, L["eye"] + .1 * U]); q = _thin(co[t < .95], .05); n = q - c
    add(q + n / np.linalg.norm(n, axis=1)[:, None] * .5 * U, ANCHOR)            # hair hanging away from the face is not pulled by the features
    add(guide, GUIDE)
    return np.concatenate(pts), np.concatenate(tags)


def _moves(L, P):
    """Displacement every control point needs, on top of the head shape."""
    U = L["U"]; pts, tags = np.asarray(L["ctrl"]), np.asarray(L["tags"]); out = np.zeros_like(pts)
    at = lambda c: _shape(np.asarray(c, float)[None], L, P)[0]
    for j, (side, sg) in enumerate((("r", 1), ("l", -1))):
        e = L["eyes"][side]; m = tags == EYE + j; d = pts[m] - e["c"]; a, b = d @ e["u"], d @ e["v"]
        sw, sh = (1 + P["eye"]) * (1 + P["eyew"]), (1 + P["eye"]) * (1 + P["eyeh"])
        a2, b2 = _rot(a * sw, b * sh, sg * P["eyetilt"])
        a2, b2 = a2 + sg * P["spread"] * U, b2 + P["eyez"] * U; dh = (_quad(a2, b2) - _quad(a, b)) @ np.asarray(e["bend"])
        out[m] = at(e["c"]) + np.outer(a2 - a, e["u"]) + np.outer(b2 - b, e["v"]) + np.outer(dh, e["n"])
        # a lowered or thicker brow may use at most part of the free skin above the lashes
        k = L["brows"][side]; m = tags == BROW + j; d = pts[m] - k["c"]; un = d[:, 0] / k["half"]; h = _brow_h(d, k)
        arch = max(-k["fit"][0] * k["half"] ** 2, .03 * U)        # own arch height: -1 makes this brow straight, +1 doubles its arch
        dz = h * P["browth"] + P["brow"] * U + P["browarch"] * arch * (1 - np.clip(un, -1.1, 1.1) ** 2) + d[:, 0] * sg * np.tan(np.radians(P["browtilt"]))
        lx = (pts[m][:, 0] - e["c"][0]) / (1.25 * e["rx"]); lid = (e["top"] - e["c"][2]) * np.sqrt(np.clip(1 - lx ** 2, .15, 1)); free = pts[m][:, 2] - e["c"][2] - lid
        over = (np.abs(lx) < 1) & (free > 0) & (np.abs(h) < 1.15 * k["th"])
        if over.any(): dz += max(float(np.max(-.3 * free[over] - (dz[over] - lid[over] * (sh - 1) - P["eyez"] * U))), 0)
        x, z = pts[m][:, 0], pts[m][:, 2]; dx = d[:, 0] * P["browl"] + sg * .55 * P["spread"] * U
        out[m] = at(k["c"]) + np.stack([dx, (_fore_basis(x + dx, z + dz, L) - _fore_basis(x, z, L)) @ np.asarray(L["fore"]), dz], 1)
        r = L["ears"][side]; m = tags == EAR + j; d = pts[m] - r["a"]; off = sg * d[:, 0]; s = 1 + P["ear"]
        lx, ly = _rot(off * s, d[:, 1] * s, -P["earout"])         # flare: the back edge of the ear swings out
        ly, lz = _rot(ly, d[:, 2] * s * (1 + P["earh"]), -P["eartilt"])
        out[m] = at(r["a"]) + np.stack([sg * (lx - off), ly - d[:, 1], lz - d[:, 2]], 1)
    N = L["nosef"]; m = tags == NOSE; d = pts[m] - N["c"]; yb = np.minimum(pts[m][:, 1] - N["base"], 0); s = 1 + P["nose"]
    out[m] = at([0, N["base"], N["c"][2]]) + np.stack([d[:, 0] * (s * (1 + P["nosew"]) - 1), yb * (s * (1 + P["nosep"]) - 1), d[:, 2] * (s - 1) - P["nosez"] * U], 1)
    M = L["mouth"]; m = tags == MOUTH; d = pts[m] - M["c"]; un = d[:, 0] / M["rx"]
    out[m] = at(M["c"]) + np.stack([d[:, 0] * P["mouthw"], 0 * un, (P["smile"] * np.minimum(un ** 2, 1.3) - P["mouthz"]) * U + d[:, 2] * P["lips"]], 1)
    f = tags != ANCHOR; out[f] -= _shape(pts[f], L, P)
    return out


def _solve(L, P):
    """Weights of the smoothest field (multiquadric basis + constant) that makes every feature move as asked."""
    c = np.asarray(L["ctrl"]); g = np.asarray(L["tags"]) == GUIDE
    if "_inv" not in L: L["_inv"], L["_free"] = _inverse(c), _inverse(c[~g])
    m = _moves(L, P)
    # Thickness and tilt are slopes across a brow; the smoothest field would continue them into the bare skin between
    # the brows and crease it. There the skin does what it would do with equally thick, half as tilted brows.
    w = L["_free"] @ np.vstack([_moves(L, {**P, "browth": 0, "browtilt": .5 * P["browtilt"]})[~g], np.zeros(3)])
    m[g] = w[-1] - np.sqrt(((c[g][:, None] - c[~g][None]) ** 2).sum(2) + MQ ** 2) @ w[:-1]
    return L["_inv"] @ np.vstack([m, np.zeros(3)])


def _inverse(c):
    n = len(c); K = np.zeros((n + 1, n + 1)); K[:n, :n] = -np.sqrt(((c[:, None] - c[None]) ** 2).sum(2) + MQ ** 2); K[:n, :n] += REG * np.eye(n); K[:n, n] = K[n, :n] = 1
    return np.linalg.inv(K)


def _features(p, L, w, jac=False):
    """Feature displacement at p (and its derivative d out_i / d in_j)."""
    c = np.asarray(L["ctrl"]); n = len(c); out = np.empty((len(p), 3)); J = np.empty((len(p), 3, 3)) if jac else None
    o = c.mean(0); c = (c - o).astype(np.float32); W = w[:n].astype(np.float32)      # single precision around the head centre: hair has millions of points
    wc = np.einsum("ki,kj->kij", W, c).reshape(n, 9); c2 = (c ** 2).sum(1)
    for i in range(0, len(p), 8000):
        q = (p[i:i + 8000] - o).astype(np.float32); f = q @ c.T; f *= -2; f += (q ** 2).sum(1)[:, None]; f += c2; np.maximum(f, 0, out=f); f += MQ ** 2; np.sqrt(f, out=f)
        out[i:i + 8000] = w[n] - f @ W
        if jac: g = np.reciprocal(f, out=f); J[i:i + 8000] = (g @ wc).reshape(-1, 3, 3) - (g @ W)[:, :, None] * q[:, None, :]
    return (out, J) if jac else out


def _reach(p, L):
    """1 around the head, 0 on the body and far away (long hair over the shoulders)."""
    U = L["U"]; d = np.stack([p[:, 0] / (1.9 * U), (p[:, 1] - .5 * (L["ear_y"] + L["cheek_y"])) / (2.1 * U), (p[:, 2] - L["eye"] - .2 * U) / (2.1 * U)], 1)
    return _low((L["eye"] - p[:, 2]) / U) * (1 - sm((np.linalg.norm(d, axis=1) - .85) / .4))


def _prep(L, params):
    bad = set(params) - set(PARAMS)
    if bad: raise KeyError(f"unknown face parameters: {sorted(bad)}")
    P = {**PARAMS, **params}; return P, _solve(L, P)


def _near(p, L):
    return p[:, 2] > L["chin"] - .45 * L["U"]                      # everything lower is untouched by construction


def warp(p, L, params):
    """Move world points (N,3) by the face type `params` (missing names = unchanged)."""
    p = np.asarray(p, float); out = p.copy(); m = _near(p, L)
    if params and m.any():
        P, w = _prep(L, params); q = p[m]; out[m] = q + _shape(q, L, P) + _features(q, L, w) * _reach(q, L)[:, None]
    return out


def jacobian(p, L, params, h=2e-4):
    """d(warp)/dp: (N,3,3), J[:, i, j] = d out_i / d in_j."""
    p = np.asarray(p, float); J = np.tile(np.eye(3), (len(p), 1, 1)); m = _near(p, L)
    if not params or not m.any(): return J
    P, w = _prep(L, params); q = p[m]; f, Jf = _features(q, L, w, True); r = _reach(q, L); Jq = np.eye(3) + Jf * r[:, None, None]
    for j in range(3):
        e = np.zeros(3); e[j] = h
        Jq[:, :, j] += (_shape(q + e, L, P) - _shape(q - e, L, P) + f * (_reach(q + e, L) - _reach(q - e, L))[:, None]) / (2 * h)
    J[m] = Jq; return J


def normal_matrix(p, L, params):
    """Cofactor matrix of the Jacobian: multiplies normals (needs normalising afterwards)."""
    J = jacobian(p, L, params); a, b, c = J[:, :, 0], J[:, :, 1], J[:, :, 2]
    return np.stack([np.cross(b, c), np.cross(c, a), np.cross(a, b)], 2)


def warp_normals(p, nrm, L, params):
    N = normal_matrix(np.asarray(p, float), L, params); n = np.einsum("nij,nj->ni", N, nrm)
    return warp(p, L, params), n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
