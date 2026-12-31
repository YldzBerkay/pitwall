"""Garments that are sewn by rule and then really fall: python3 giysi.py taban|ek|giy CUT BODY OUTDIR

  taban   the cut around the body, before cloth is simulated (-> CUT_BODY_taban.npz for dikis.py, which Blender runs)
  parca   the simulated, lightened and unfolded cloth (CUT_BODY_kumas.npz from dikis.py) becomes parca/kiyafet_CUT_BODY.bin and parca/renk_CUT_takim_BODY.bin

Order for a new cut or a change:  giysi.py taban -> dikis.py (Blender) -> giysi.py parca.   ./giysi.sh CUT BODY does all three."""
import sys, os, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H]
from hava import *

# room between skin and cloth in metres. trunk: by height, at the hip joint, waist, chest, shoulder; leg: at hip, thigh, knee, shin, ankle; arm: along the arm, share of its length
CUTS = dict(
    tulum=dict(pull=.005, trunk=(.010, .007, .010, .006), leg=(.010, .012, .013, .013, .012), arm=((0, .007), (.25, .010), (.55, .011), (.88, .009), (1, .0075)), belt=.034, collar=dict(high=.038), straps=True, boots=True, longer=dict(arm=(.032, .11, .09), leg=(.045, .10, .12), trunk=(.018, .11), round=.022)),
    # a smart jacket for television over a roll-neck, with trousers: P the jacket, S what is under it, A the handkerchief. `step`: the hem of the jacket stands off the trousers, `open_`: where the front is open
    sunucu=dict(pull=.002, trunk=(.018, .013, .017, .010), leg=(.009, .011, .014, .018, .022), arm=((0, .011), (.25, .013), (.55, .013), (.9, .010), (1, .0085)), belt=0, collar=dict(high=.040, from_=2), boots=True, step=True, open_=True, longer=dict(arm=(.018, .075, .05), leg=(.012, .035, .03), trunk=(.004, .03), round=.010)),
)


def base(cut, b):
    """-> points, squares, their resting shape (longer than the body, so that the cloth has to fold), how firmly each point is held"""
    m = CUTS[cut]; s = air(b); s.belt = s.waist - .072 * s.size; G = s.G; z = G[..., 2]; A = s.A; L_ = A["cuff"] - .004; w = sm((s.al - .02) / .06) * sm((.115 - s.out) / .03) * (G[..., 0] > .06)
    trunk = np.interp(z, [s.ankle, mix(s.ankle, s.knee, .5), s.knee, mix(s.knee, s.hip, .55), s.hip, s.waist, A["z"] - .09, A["z"] + .02], [*m["leg"][::-1], *m["trunk"][1:]]); trunk = trunk - m.get("pull", 0) * np.exp(-((z - s.belt) / .022) ** 2); ease = mix(trunk, np.interp(np.clip(s.al / L_, 0, 1), *zip(*m["arm"])), w); q_ = np.abs(G[..., 0])
    if m.get("step"): z_hem = s.hip - .045 * s.size; ease = ease + (1 - w) * np.where(z < s.waist, .010 * sm((z - z_hem) / .006) * sm((s.waist + .05 - z) / .10), 0)
    if m.get("open_"): v_ = vee(s, z); ease = ease - .009 * sm((v_ - q_) / .008) * (G[..., 1] < s.my) * (z > button(s)) * (1 - w)
    f = mix(s.slim, s.d, np.maximum(sm((s.al - L_ + .09) / .05) * w, sm((s.ankle + .10 - z) / .06))) - ease; f = ndimage.gaussian_filter(f, .7)
    V, Q = nets(f, s.lo); al = s.along(V); arm = s.at(w.astype(np.float32), V) > .5; V, Q = V, Q; c = V[Q].mean(1); ca = s.along(c); carm = s.at(w.astype(np.float32), c) > .5
    line = neckline(s, c); keep = np.where(carm, ca < L_, (c[:, 2] < line) & (c[:, 2] > s.ankle + .022) & ~((ca > L_ - .03) & (c[:, 0] > .205 * s.size / 1.111))) & (c[:, 0] > 0); V, Q = used(V, Q[keep]); k = biggest(len(V), Q); V, Q = used(V, Q[k])
    V[:, 0] = np.where(V[:, 0] < STEP * .75, 0, V[:, 0]); n = len(V); two = np.arange(n) + n; two[V[:, 0] == 0] = np.nonzero(V[:, 0] == 0)[0]; W = np.concatenate([V, V * [-1, 1, 1]]); Q = np.concatenate([Q, two[Q][:, ::-1]]); V, Q = used(W, Q); Q = Q[np.array([len(set(q)) == 4 for q in Q.tolist()])]; V, Q = used(V, Q)
    # open edges are cut clean: at the wrist, above the ankle, round the neck
    r = np.unique(rim(Q)); q = np.abs(V[r] * [1, 0, 0]) + V[r] * [0, 1, 1]; a_ = s.along(q); ax = rig.arm_axis(1); at_wrist = (np.abs(a_ - L_) < .03) & (q[:, 0] > .15) & (q[:, 2] > s.hip - .25); at_neck = q[:, 2] > s.nz - .06; sg = np.where(V[r, 0] < 0, -1, 1)[:, None] * [1, 0, 0] + [0, 1, 1]; e = V[r].copy(); e = np.where(at_wrist[:, None], e + (L_ - a_)[:, None] * ax * sg, e); e[at_neck, 2] = neckline(s, q[at_neck]); low = ~at_wrist & (q[:, 2] < s.ankle + .06); e[low, 2] = s.ankle + .022; V[r] = e
    # a round of evening out along the surface, edges on their line
    e = np.concatenate([Q[:, [i, (i + 1) % 4]] for i in range(4)]); e = np.concatenate([e, e[:, ::-1]]); r = np.zeros(len(V), bool); r[rim(Q).ravel()] = True; side = np.where(V[:, 0] < 0, -1, 1)[:, None] * [1, 0, 0] + [0, 1, 1]; g = np.stack(np.gradient(f, STEP), -1).astype(np.float32)
    def on(p):
        for _ in range(4): q = p * [1, 1, 1]; q[:, 0] = np.abs(q[:, 0]); N = unit(np.stack([s.at(g[..., k], q) for k in range(3)], -1)); p = p - N * np.clip(s.at(f, q), -.01, .01)[:, None] * np.stack([np.where(p[:, 0] < 0, -1, 1), np.ones(len(p)), np.ones(len(p))], 1)
        return p
    for _ in range(5): S = np.zeros_like(V); np.add.at(S, e[:, 0], V[e[:, 1]]); num = np.bincount(e[:, 0], minlength=len(V))[:, None]; V = np.where(r[:, None], V, on(V + .5 * (S / num - V)))
    # what is held: neck, belt, cuffs, ankles
    q = np.abs(V * [1, 0, 0]) + V * [0, 1, 1]; al = s.along(q); arm = s.at(w.astype(np.float32), q); hold = np.maximum.reduce([sm((q[:, 2] - neckline(s, q) + .030) / .015) * (arm < .5), sm((al - L_ + .034) / .012) * (arm > .5), sm((s.ankle + .050 - q[:, 2]) / .012)]); hold = hold if not m["belt"] else np.maximum(hold, sm((m["belt"] / 2 + .006 - np.abs(q[:, 2] - s.belt)) / .006) * (arm < .3)); hold = np.maximum(hold, .10 * sm((q[:, 2] - A["z"] + .07) / .10) * (arm < .5))      # the shoulders carry it
    if m.get("step"): hold = np.maximum(hold, .9 * sm((.013 - np.abs(q[:, 2] - s.hip + .045 * s.size)) / .006) * (arm < .3))
    if m.get("open_"): hold = np.maximum(hold, .8 * sm((.060 * s.size - q[:, 0]) / .02) * (V[:, 1] < s.my) * sm((q[:, 2] - button(s) + .02) / .03) * (arm < .3))
    # resting shape: longer than arm, leg and trunk, most of all where a limb bends and above a cuff, a little wider all round
    l = m["longer"]; bump = lambda x, c, w: np.exp(-((x - c) / w) ** 2); grid = np.linspace(0, 1.4, 1401); more = lambda k, x: np.interp(x, grid, np.r_[0, np.cumsum(k(grid))[:-1]] * .001); ax = rig.arm_axis(1); c0 = np.array([A["x"], A["y"], A["z"]]); d = q - c0; along = d @ ax; far = d - along[:, None] * ax
    k = l["arm"]; new = c0 + ax * (along + more(lambda x: k[0] + k[1] * bump(x, A["elbow"], .075) + k[2] * bump(x, L_ - .05, .05), np.maximum(along, 0)))[:, None] + far * (1 + l["round"]); k = l["leg"]; body = q.copy(); down = np.maximum(s.hip - q[:, 2], 0); body[:, 2] -= more(lambda x: k[0] + k[1] * bump(x, s.hip - s.knee, .10) + k[2] * bump(x, s.hip - s.ankle - .07, .06), down); k = l["trunk"]; rise = more(lambda x: k[0] + k[1] * bump(x, s.belt - s.hip + .055, .045), np.maximum(q[:, 2] - s.hip, 0)); body[:, 2] += rise; new[:, 2] += more(lambda x: k[0] + k[1] * bump(x, s.belt - s.hip + .055, .045), np.array([A["z"] - s.hip]))[0]
    body[:, 0] *= 1 + l["round"] * .8; body[:, 1] = s.my + (body[:, 1] - s.my) * (1 + l["round"] * .8); R = mix(body, new, arm[:, None]); R[:, 0] *= np.where(V[:, 0] < 0, -1, 1)
    return dict(V=V, Q=Q, R=R, hold=hold, arm=arm, body_v=s.v, body_t=s.t)


def neckline(s, p):
    """height of the seam between collar and trunk, by direction round the neck: where the neck widens into the shoulders. Low in front, high at the sides (measured on both bodies)"""
    a = np.degrees(np.arctan2(np.abs(p[..., 0]), -(p[..., 1] - s.ny + .004))); return s.nz + np.interp(a, [0, 30, 60, 90, 120, 150, 180], [-.008, .0, .014, .029, .032, .028, .025]) * s.size / 1.111


def button(s): return s.belt + .040 * s.size                                     # where a smart jacket closes
def vee(s, z): return np.interp(z, [button(s), s.A["z"] - .02, s.nz], [0, .047 * s.size, .056 * s.size])


def taban(cut, b, out):
    import kumas; d = base(cut, b); s = air(b); m = CUTS[cut]; q = np.abs(d["V"] * [1, 0, 0]) + d["V"] * [0, 1, 1]; far = np.interp(q[:, 2], [s.ankle, s.knee, s.hip, s.waist, s.nz], [.030, .030, .028, .024, .016]); far = mix(far, .024, d["arm"]); d["v"] = kumas.fall(s, d["V"], d["Q"], d["R"], d["hold"], most=far, **m.get("fall", {})); np.savez_compressed(f"{out}/{cut}_{b}_taban.npz", **{k: (x.astype(np.float32) if x.dtype.kind == "f" else x.astype(np.int32)) for k, x in d.items()}); print("TABAN", cut, b, "nokta", len(d["V"]), "kare", len(d["Q"]), "sinir", len(rim(d["Q"])), "tutulan", int((d["hold"] > .5).sum()))


# ------------------------------------------------------------------ pieces sewn onto it: V points, T triangles, X what the painter wants to know (metres across, along, height off the cloth, one number of its own), C which part of the picture
def sheet(P, flip=False):
    a, b = P.shape[:2]; k = np.arange(a * b).reshape(a, b); q = np.stack([k[:-1, :-1], k[:-1, 1:], k[1:, 1:], k[1:, :-1]], -1).reshape(-1, 4); t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); return t[:, ::-1] if flip else t


def look_out(V, T, away):
    """turns the triangles so that they look the way `away` points"""
    c = V[T]; n = np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]); return T if (n * away(c.mean(1))).sum() > 0 else T[:, ::-1]


def ring(s, w, y0, z, a, gap, lo=.015, hi=.16):
    """how far from the upright line x=0, y=y0 the air is `gap` thick, in the directions a (degrees, 0 front) at the heights z"""
    r = np.linspace(lo, hi, 90); sa, ca = np.sin(np.radians(a)), np.cos(np.radians(a)); p = np.stack([np.abs(sa[..., None] * r), y0 - ca[..., None] * r, np.broadcast_to(np.asarray(z)[..., None], (*np.shape(a), 90))], -1); d = s.at(w, p); on = d > gap; k = np.where(on.any(-1), on.argmax(-1), 89); k = np.maximum(k, 1); d1 = np.take_along_axis(d, k[..., None], -1)[..., 0]; d0 = np.take_along_axis(d, k[..., None] - 1, -1)[..., 0]; return r[k - 1] + (r[1] - r[0]) * np.clip((gap - d0) / np.maximum(d1 - d0, 1e-6), 0, 1)


def collar(s, m, V, Q):
    """a band that stands up round the neck; it closes in front with a tab, the left end over the right one. It begins at the edge of the cloth and ends at the clean part of the neck"""
    k = m["collar"]; n = 73; a = np.linspace(k.get("from_", 9), 360 + k.get("to", 14), n); hc = k["high"] * s.size / 1.111 * (1 + .20 * (1 - np.cos(np.radians(a))) / 2); y0 = s.ny - .004
    e = np.unique(rim(Q)); e = e[(V[e, 2] > s.nz - .08) & (np.abs(V[e, 0]) < .12)]; th = np.degrees(np.arctan2(V[e, 0], -(V[e, 1] - y0))) % 360; o = np.argsort(th); wrap = lambda x: np.interp(a % 360, np.r_[th[o] - 360, th[o], th[o] + 360], np.tile(x[o], 3)); even = lambda x, w=2.: ndimage.gaussian_filter1d(x, w, mode="nearest"); R0 = even(wrap(np.hypot(V[e, 0], V[e, 1] - y0))) + .0008; z0 = even(wrap(V[e, 2])) - .0065
    lap = .0030 * sm((a - 352) / 5); rows = []; h = np.r_[0, .25, .5, .75, .94]; P, X = [], []; r1 = np.minimum(even(ring(s, s.d, y0, z0 + hc, a, .0100)), R0 + .002)
    def row(t, off, side): z = z0 + hc * t; r = mix(R0, r1, sm(t) * .6 + t * .4) + off + lap; P.append(np.stack([r * np.sin(np.radians(a)), y0 - r * np.cos(np.radians(a)), z], 1)); X.append(np.stack([np.radians(np.where(a > 180, a - 360, a)) * R0.mean(), np.full(n, t) * hc, a, np.full(n, side)], 1))
    flare = np.clip(even(ring(s, s.d, y0, z0, a, .0125)) - R0, .002, .012) * (0 if m.get("open_") else 1); R0 = R0 - (.0085 if m.get("open_") else 0); h = np.r_[0, .10, .30, .55, .78, .94]
    for t in h: row(t, .0012 + (flare if t == 0 else flare * .25 if t < .2 else 0), 0)
    row(1.0, .0002, 0); row(1.0, -.0026, 1)
    for t in h[::-1][:4]: row(t, -.0036, 1)
    P = np.array(P); X = np.array(X); near = np.abs(V[:, 0]) < .14; near &= V[:, 2] > s.nz - .05; f = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); f = f[near[f].all(1)]; c = V[f]; N = np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]); N = unit(np.stack([np.bincount(f.ravel(), np.repeat(N[:, i], 3), len(V)) for i in range(3)], 1)); N = N * np.sign((N * (V - [0, s.my, s.nz - .1])).sum(1))[:, None]; ids = np.nonzero(near)[0]; tree = cKDTree(V[ids])
    for i in range(0 if m.get("open_") else 3):                                   # the foot of the collar lies on the cloth, never in it
        for _ in range(3): dist, j = tree.query(P[i], 5); w_ = 1 / (dist + 1e-3) ** 2; w_ /= w_.sum(1, keepdims=True); m_ = (V[ids[j]] * w_[..., None]).sum(1); n_ = unit((N[ids[j]] * w_[..., None]).sum(1)); high = ((P[i] - m_) * n_).sum(1); P[i] = P[i] + n_ * (np.clip(.0022 - high, 0, .01) * (dist[:, 0] < .02))[:, None]
    T = sheet(P); v = P.reshape(-1, 3); T = look_out(v, T[(T // n).max(1) < 7], lambda c: (c - [0, y0, 0]) * [1, 1, 0]); q = sheet(P); q = q[(q // n).max(1) >= 7]; I = look_out(v, q, lambda c: -(c - [0, y0, 0]) * [1, 1, 0]); T = np.concatenate([T, I]); C = np.r_[np.zeros(len(T) - len(I), int), np.ones(len(I), int)]; return dict(kind=1, V=v, T=T, X=X.reshape(-1, 4), C=C, scale=1.35)


def belt(s, m, V):
    """a flat band round the waist, on top of the folds"""
    h = m["belt"] / 2; n = 97; a = np.linspace(180, 540, n); near = np.abs(V[:, 2] - s.belt) < h + .004; th = np.degrees(np.arctan2(V[:, 0], -(V[:, 1] - s.my))) % 360; R = np.hypot(V[:, 0], V[:, 1] - s.my); near &= R < .19; r = np.array([np.percentile(R[near & (np.abs((th - q + 180) % 360 - 180) < 4)], 78) for q in a % 360]); r = ndimage.gaussian_filter1d(np.r_[r[:-1], r, r[1:]], 1.5)[n - 1:2 * n - 1]; r[-1] = r[0]; up = [(-1, .0004), (-1, .0036), (-.8, .0046), (0, .0048), (.8, .0046), (1, .0036), (1, .0004)]; P = np.array([np.stack([(r + o) * np.sin(np.radians(a)), s.my - (r + o) * np.cos(np.radians(a)), np.full(n, s.belt + t * h)], 1) for t, o in up]); X = np.array([np.stack([np.radians(a - 360) * r, np.full(n, t * h), a - 360, np.full(n, o)], 1) for t, o in up]); v = P.reshape(-1, 3); T = look_out(v, sheet(P), lambda c: (c - [0, s.my, 0]) * [1, 1, 0]); return dict(kind=2, V=v, T=T, X=X.reshape(-1, 4), C=np.zeros(len(T), int), scale=1.1)


def straps(s, m, V, Q):
    """a strap on each shoulder, from the collar to the end of the shoulder: by it a driver is pulled out of the car"""
    from scipy.interpolate import LinearNDInterpolator
    top = V[:, 2] > s.A["z"] - .07; out = []; f = LinearNDInterpolator(V[top][:, :2], V[top][:, 2]); A = s.A
    for k in (1, -1):
        u = np.linspace(0, 1, 15); w = np.linspace(-1, 1, 7); x0, x1 = .060 * s.size / 1.111, A["x"] + .012; y0, y1 = s.ny + .004, A["y"] - .002; U, W = np.meshgrid(u, w, indexing="ij"); half = (.021 - .005 * U) * s.size / 1.111; round_ = np.sqrt(np.clip(1 - (np.maximum(U - .90, 0) / .10) ** 2, 0, 1)); x = mix(x0, x1, U); y = mix(y0, y1, U) + W * half * round_; z = f(np.stack([k * x, y], -1)); good = ~np.isnan(z).any(1); g0 = np.nonzero(good)[0]; slope = np.polyfit(u[g0[1:6]], z[g0[1:6]].mean(1), 1)[0]; base_ = z[g0[1]]; z = np.stack([z[i] if good[i] and i >= g0[1] else base_ + slope * (u[i] - u[g0[1]]) for i in range(len(u))]); z = ndimage.gaussian_filter(z, (1.2, .6)); g = np.stack([k * x, y, z], -1); du, dv = np.gradient(g, axis=0), np.gradient(g, axis=1); n = unit(np.cross(du, dv)); n = n * np.sign(n[..., 2:]); edge = np.maximum(np.abs(W), np.where(U > .99, 1, 0)); lift = np.where(edge > .99, .0004, .0046); P = g + n * lift[..., None]; P2 = P.copy(); inner = np.abs(W) < .99; X = np.stack([W * half, U * (x1 - x0), np.full_like(U, k), edge], -1)
        rows = [np.concatenate([P[:, :1], (g + n * .0040)[:, :1], P[:, 1:-1], (g + n * .0040)[:, -1:], P[:, -1:]], 1)]; XX = np.concatenate([X[:, :1], X[:, :1], X[:, 1:-1], X[:, -1:], X[:, -1:]], 1); P = rows[0]; v = P.reshape(-1, 3); T = look_out(v, sheet(P), lambda c: np.tile([0, 0, 1.], (len(c), 1))); out.append(dict(kind=3, V=v, T=T, X=XX.reshape(-1, 4), C=np.zeros(len(T), int), scale=1.35))
    return out


def boots(s, m):
    """a thin, soft boot close to the foot, on a flat sole that is a little wider than the foot"""
    step = .0095; lo = np.array([.05, -.22, -.012]); hi = np.array([.25, .13, .175]); G = np.stack(np.meshgrid(*[np.arange(l, h, step) for l, h in zip(lo, hi)], indexing="ij"), -1); z = G[..., 2]; w = ndimage.gaussian_filter(s.raw, .010 / STEP); f = s.at(w, np.maximum(G, [-9, -9, .004])) - np.interp(z, [.02, .06, .14], [.0040, .0034, .0040]); foot = s.at(w, np.stack([G[..., 0], G[..., 1], np.full_like(z, .014)], -1)) - .0105; sole = np.maximum(foot, np.maximum(z - .0125, -.007 - z)); f = np.minimum(f, sole); f = np.maximum(f, -.007 - z); f = ndimage.gaussian_filter(f, .45); V, Q = nets(f, lo, step); c = V[Q].mean(1); k = c[:, 2] < .162; V, Q = used(V, Q[k]); k = biggest(len(V), Q); V, Q = used(V, Q[k]); T = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); mid = np.interp(V[:, 1], [s.L["toe"][1], s.L["ball"][1], s.L["ankle"][1]], [s.L["toe"][0], s.L["ball"][0], s.L["ankle"][0]]); T = look_out(V, T, lambda c: c - [s.L["ankle"][0], s.L["ankle"][1] - .04, .05]); n = V[T]; n = unit(np.cross(n[:, 1] - n[:, 0], n[:, 2] - n[:, 0])); low = (V[T].mean(1)[:, 2] < -.0035) & (n[:, 2] < -.6); side = V[T].mean(1)[:, 0] > mid[T].mean(1); C = np.where(low, 0, np.where(side, 1, 2)); X = np.stack([V[:, 0] - mid, V[:, 1], V[:, 2], V[:, 0] * 0], 1)
    return [dict(kind=4, V=V, T=T, X=X, C=C, scale=.62), dict(kind=4, V=V * [-1, 1, 1], T=T[:, ::-1], X=X, C=C, scale=.62)]


def cuffs(s, V, arm, high=.030, kind=6):
    """a band at the end of every sleeve and leg: it covers the edge of the cloth and goes a little way back inside"""
    out = []; A = s.A; ax = rig.arm_axis(1); L_ = A["cuff"] - .004; k = s.size / 1.111
    for limb in ("arm", "leg"):
        for sg in (1, -1):
            q = V * [sg, 1, 1]
            if limb == "arm": o, d, h, on = np.array([A["x"], A["y"], A["z"]]) + ax * L_, ax, high * k, arm > .5
            else: o, d, h, on = np.array([s.L["ankle"][0], s.L["ankle"][1], s.ankle + .022]), np.array([0, 0, -1.]), .020 * k, q[:, 2] < s.ankle + .10
            on = on & (q[:, 0] > .02); t = (q - o) @ d; p = q[on]; t = t[on]; e = np.abs(np.array([0, 1., 0])); e2 = unit(np.cross(d, e)); mid = p[t > -.006].mean(0); mid = mid - d * ((mid - o) @ d); n = 41; a = np.linspace(-180, 180, n); r = p - mid; r = r - (r @ d)[:, None] * d; th = np.degrees(np.arctan2(r @ e2, r @ e)); R = np.linalg.norm(r, axis=1); rad = lambda lo, hi: ndimage.gaussian_filter1d(np.array([(lambda z: np.percentile(z, 85) if len(z) else np.nan)(R[(t > lo) & (t < hi) & (np.abs((th - x + 180) % 360 - 180) < 14)]) for x in a]), .01, mode="wrap"); whole = lambda x: np.interp(a, a[~np.isnan(x)], x[~np.isnan(x)]); r1, r0 = (ndimage.gaussian_filter1d(whole(x), 1.2, mode="wrap") for x in (rad(-.012, .003), rad(-h - .006, -h + .006))); r1[-1] = r1[0]; r0[-1] = r0[0]; dirs = np.cos(np.radians(a))[:, None] * e + np.sin(np.radians(a))[:, None] * e2
            rows = [(-h - .001, .0002), (-h + .0006, .0026), (-h * .5, .0030), (-.003, .0026), (.0008, .0016), (.0012, -.0006), (.0002, -.0022), (-.014, -.0034)]; P, X = [], []
            for z, off in rows: f = np.clip(-z / h, 0, 1); rr = mix(r1, r0, f) + off; P.append((mid + d * z + dirs * rr[:, None]) * [sg, 1, 1]); X.append(np.stack([np.radians(a) * r1.mean(), np.full(n, z), a, np.full(n, 0. if limb == "arm" else 1.)], 1))
            v = np.array(P).reshape(-1, 3); T = sheet(np.array(P)); m_ = mid * [sg, 1, 1]; dd = d * [sg, 1, 1]; up = T[(T // n).max(1) <= 5]; dn = T[(T // n).max(1) > 5]; away = lambda c: (c - m_) - ((c - m_) @ dd)[:, None] * dd; T = np.concatenate([look_out(v, up, away), look_out(v, dn, lambda c: -away(c))]); out.append(dict(kind=kind, V=v, T=T, X=np.array(X).reshape(-1, 4), C=np.zeros(len(T), int), scale=1.0 if limb == "arm" else .7))
    return out


def ek(cut, b, out):
    m = CUTS[cut]; s = air(b); s.belt = s.waist - .072 * s.size; d = dict(np.load(f"{out}/{cut}_{b}_taban.npz")); V, Q = d["v"].astype(float), d["Q"]; pieces = []
    if "collar" in m: pieces.append(collar(s, m, V, Q))
    if m.get("belt"): pieces.append(belt(s, m, V[d["arm"] < .3]))
    if m.get("straps"): pieces += straps(s, m, V, Q)
    if m.get("boots"): pieces += boots(s, m)
    t3 = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); own = np.zeros(len(V), bool)
    for k in (1, -1):
        got = rig.armpit(d["V"].astype(float), t3, s.A, k)
        if got: own |= got[1]
    d["arm"] = own.astype(np.float32); pieces += cuffs(s, V, own)
    A = s.A; h = next(x for x in s.r["bones"] if x["name"] == "leftHand")["head"]; t = np.linspace(0, .43, 2); o = dict(v=V, q=Q, p=d["V"], arm=d["arm"], axis=np.array([[A["x"], A["y"], A["z"]], rig.arm_axis(1)]), armmid=np.array([A["y"], h[1]]), pit=.12 * s.size / 1.111, shoulder=A["x"] + .012, my=s.my, waist=s.belt, hip=s.hip, scale=np.array(m.get("scale", (1.25, .72, 1.0))), pieces=len(pieces), pscale=np.array([p["scale"] for p in pieces] or [1.]))
    for i, p in enumerate(pieces): o.update({f"v{i}": p["V"], f"t{i}": p["T"], f"x{i}": p["X"], f"c{i}": p["C"], f"k{i}": p["kind"]})
    np.savez_compressed(f"{out}/{cut}_{b}_tam.npz", **o); print("EK", cut, b, [(p["kind"], len(p["T"])) for p in pieces])


# ------------------------------------------------------------------ pictures: which colour, which relief, for every dot of the picture, decided by the place on the body it was cut for (so a line runs on across every seam)
SIZE = 2048
# our own letters, as polygons on a grid 6 high (x, y; y downwards), so that no font file is needed: width, outline(s), holes
LETTERS = dict(R=(4.1, [[(0, 0), (3.2, 0), (4, .8), (4, 2.8), (3.3, 3.6), (4.1, 6), (2.6, 6), (1.9, 3.8), (1.4, 3.8), (1.4, 6), (0, 6)]], [[(1.4, 1.2), (2.6, 1.2), (2.6, 2.6), (1.4, 2.6)]]), M=(5.4, [[(0, 0), (1.6, 0), (2.7, 3.1), (3.8, 0), (5.4, 0), (5.4, 6), (4.05, 6), (4.05, 2.6), (3.1, 5), (2.3, 5), (1.35, 2.6), (1.35, 6), (0, 6)]], []), P=(4, [[(0, 0), (3.2, 0), (4, .8), (4, 3), (3.2, 3.8), (1.4, 3.8), (1.4, 6), (0, 6)]], [[(1.4, 1.2), (2.6, 1.2), (2.6, 2.6), (1.4, 2.6)]]), I=(1.4, [[(0, 0), (1.4, 0), (1.4, 6), (0, 6)]], []), T=(4, [[(0, 0), (4, 0), (4, 1.3), (2.7, 1.3), (2.7, 6), (1.3, 6), (1.3, 1.3), (0, 1.3)]], []), W=(6, [[(0, 0), (1.4, 0), (1.9, 3.9), (2.5, 1), (3.5, 1), (4.1, 3.9), (4.6, 0), (6, 0), (5, 6), (3.6, 6), (3, 3.2), (2.4, 6), (1, 6)]], []), A=(4.4, [[(1.4, 0), (3, 0), (4.4, 6), (3, 6), (2.75, 4.7), (1.65, 4.7), (1.4, 6), (0, 6)]], [[(1.9, 3.5), (2.5, 3.5), (2.2, 1.6)]]), L=(3.6, [[(0, 0), (1.4, 0), (1.4, 4.7), (3.6, 4.7), (3.6, 6), (0, 6)]], []))


def raster(d):
    """for every dot: the triangle, the painter's numbers X, the place in the room P, the chart"""
    from PIL import Image, ImageDraw
    n = SIZE; u = d["u"].reshape(-1, 3, 2) * [1, -1] + [0, 1]; c = u * n - .5; im = Image.new("I", (n, n), 0); D = ImageDraw.Draw(im); [D.polygon([tuple(x) for x in q], fill=i + 1, outline=i + 1) for i, q in enumerate(c.tolist())]; k = np.asarray(im).astype(int) - 1; on = k >= 0; y, x = np.nonzero(on); k = k[on]; a, e, g = c[k, 0], c[k, 1], c[k, 2]; p = np.stack([x, y], 1); w = (e - a)[:, 0] * (g - a)[:, 1] - (e - a)[:, 1] * (g - a)[:, 0]; w = np.where(np.abs(w) < 1e-9, 1e-9, w); b1 = ((p - a)[:, 0] * (g - a)[:, 1] - (p - a)[:, 1] * (g - a)[:, 0]) / w; b2 = ((e - a)[:, 0] * (p - a)[:, 1] - (e - a)[:, 1] * (p - a)[:, 0]) / w; bar = np.clip(np.stack([1 - b1 - b2, b1, b2], 1), -.2, 1.2); bar /= bar.sum(1, keepdims=True); T = d["t"]
    def put(z): o = np.zeros((n, n, z.shape[-1]), np.float32); o[on] = (z[T[k]] * bar[..., None]).sum(1); return o
    tri = np.full((n, n), -1); tri[on] = k; C = np.where(on, d["c"][tri], -1); return dict(on=on, X=put(d["x"].astype(float)), P=put(d["v"].astype(float)), C=C, K=np.where(on, d["k"][T[tri][..., 0]], -1), near=ndimage.distance_transform_edt(~on, return_distances=False, return_indices=True))


step = lambda g, w=.0006: np.clip(g / w + .5, 0, 1)                             # 0 outside, 1 inside, soft over one dot
line = lambda g, w: np.clip((w - np.abs(g)) / .0006 + .5, 0, 1)
dash = lambda t, on=.0032, off=.0020: ((t % (on + off)) < on) * 1.


def text(words, u, v, high, spread=1.0):
    """letters `high` metres high round the middle of (u, v): 1 on a letter"""
    from PIL import Image, ImageDraw
    k = 40; x = 0; put = []
    for c in words:
        if c == " ": x += 2.2; continue
        w, outer, holes = LETTERS[c]; put += [(x, q, 255) for q in outer] + [(x, q, 0) for q in holes]; x += w + .75
    x -= .75; lean = .18; im = Image.new("L", (int((x + 6 * lean) * k) + 8, 6 * k + 8), 0); D = ImageDraw.Draw(im); [D.polygon([(4 + (x0 + a + (6 - b) * lean) * k, 4 + b * k) for a, b in q], fill=c) for x0, q, c in put]; a = np.asarray(im).astype(np.float32) / 255; z = (6 * k) / high; return ndimage.map_coordinates(ndimage.gaussian_filter(a, .3 * .0006 * z), [a.shape[0] / 2 - v * z, a.shape[1] / 2 + u * z / spread], order=1, mode="constant"), a.shape[1] / z * spread


class Brush:
    """what is known about a picture while it is painted: P S A: how much of the team's colours; fix: the colour where there is none; tone: light and dark of the dyed cloth; H: relief in metres; ro: roughness"""
    def __init__(self, R): z = lambda v: np.full(R["on"].shape, v, np.float32); self.P, self.S, self.A, self.H, self.dark = z(1), z(0), z(0), z(0), z(0); self.fix = np.full((*R["on"].shape, 3), .5, np.float32); self.tone, self.ro = z(1), z(.80)
    def dye(self, g, what): [setattr(self, k, getattr(self, k) * (1 - g) + g * (k == what)) for k in "PSA"]
    def plain(self, g, c, ro=None): [setattr(self, k, getattr(self, k) * (1 - g)) for k in "PSA"]; self.fix = self.fix * (1 - g[..., None]) + g[..., None] * np.array(c, np.float32); self.ro = self.ro if ro is None else self.ro * (1 - g) + g * ro
    def seam(self, g, along, on=1., two=True, deep=1.):
        self.H = self.H + (.0011 * np.exp(-(g / .0050) ** 2) - .0021 * np.exp(-(g / .0012) ** 2)) * on * deep; self.dark = np.maximum(self.dark, np.exp(-(g / .0011) ** 2) * on * .55 * deep)
        for k in ((-.0036, .0036) if two else (.0036,)): t = line(g - k, .0005) * dash(along) * on; self.H = self.H + .0005 * t - .0004 * line(g - k, .0010) * on; self.tone = self.tone * (1 + .10 * t)


COAL, PAPER, INK = (.135, .135, .150), (.92, .92, .90), (.10, .10, .115)


def badge(B, u, v, r):
    """the round badge of a team: a white disc, a dark ring, a chequered flag inside. No team has a name on it, so it goes with all of them"""
    q = np.hypot(u, v); B.H = B.H + .0010 * step(r - q, .0012); B.plain(step(r - q), INK, .55); B.plain(step(r * .92 - q) * step(q - r * .80), PAPER, .55); a = r * .40; c, s_ = np.cos(.26), np.sin(.26); i, j = np.floor((u * c + v * s_) / a), np.floor((v * c - u * s_) / a); B.plain(step(r * .70 - q) * ((i + j) % 2 == 0), PAPER, .55); B.dark = np.maximum(B.dark, line(q - r, .0008) * .7)


def patch(B, u, v, w, h, ink):
    """a sewn-on piece with a mark; ink: 1 where the mark is"""
    d = np.minimum(w / 2 - np.abs(u), h / 2 - np.abs(v)); B.H = B.H + .0009 * step(d, .0012); B.plain(step(d), PAPER, .55); B.plain(step(d) * ink, INK); B.dark = np.maximum(B.dark, line(d, .0007) * .6)


def body_frame(s, R):
    """the numbers a pattern is drawn with, for the main cloth"""
    X = R["X"]; A = s.A; x, y, z = X[..., 0], X[..., 1], X[..., 2]; q = np.abs(x); ax = rig.arm_axis(1); d = np.stack([q - A["x"], y - A["y"], z - A["z"]], -1); al = d @ ax; hy = next(b for b in s.r["bones"] if b["name"] == "leftHand")["head"][1]; up = d @ np.array([-ax[2], 0, ax[0]]); mid = np.interp(al, [0, A["wrist"]], [A["y"], hy]); lx, ly = (np.interp(z, [s.ankle, s.knee, s.hip], [s.L["ankle"][i], s.L["knee"][i], s.L["hip"][i]]) for i in (0, 1)); return dict(x=x, y=y, z=z, q=q, al=al, up=up, out=np.hypot(up, y - mid), th=np.degrees(np.arctan2(y - mid, up)), arm=np.isin(R["C"], (20, 21)), ang=np.degrees(np.arctan2(q, -(y - s.my))), lang=np.degrees(np.arctan2(q - lx, -(y - ly))), lx=lx, ly=ly, side=np.sign(x))


def paint_tulum(s, m, R, B):
    k = s.size / 1.111; F = body_frame(s, R); x, y, z, q, al, th, ang = (F[i] for i in ("x", "y", "z", "q", "al", "th", "ang")); main = R["K"] == 0; A = s.A; L = A["cuff"] - .004; arm = F["arm"]; trunk = ~arm & (z > s.belt); front = y < s.my
    # shoulders and the top of the sleeve in the second colour, cut like a raglan: from the collar to the armpit; and a panel under the arm that runs on down the leg
    p1, p2 = np.array([.047 * k, s.nz - .010]), np.array([.142 * k, A["z"] - .086 * k]); d = unit(p2 - p1); rag = (q - p1[0]) * -d[1] + (z - p1[1]) * d[0]; ring_ = .098 * k - al; rag = rag + .12 * sm((al - .040 * k) / .022) * sm((.064 * k - F["out"]) / .010); rag = np.where(arm, np.maximum(rag, .01), rag); g1 = np.minimum(rag, ring_); g1 = np.where((z < s.belt + .05) & ~arm, -1., g1)
    yc = np.interp(z, [s.ankle, s.knee, s.hip, s.belt, A["z"] - .09], [s.L["ankle"][1] + .012, s.L["knee"][1] + .012, s.L["hip"][1] + .010, s.my + .006, s.my + .012]); w = np.interp(z, [s.ankle, s.knee, s.hip, s.belt, A["z"] - .10], [.012, .015, .020, .022, .036]) * k; outer = np.where(z > s.hip - .02, q > .07 * k, q > F["lx"]); g2 = np.where(outer & ~arm, w - np.abs(y - yc), -1.); g2 = np.where(al > .05 * k, np.minimum(g2, (F["out"] - .058 * k) * 1.5), g2); g = np.maximum(g1, g2); B.dye(step(g) * main, "S"); edge = main & (np.abs(g) < .05); B.dye(line(g, .0016) * main, "A"); along = np.where(arm, np.radians(th) * .045, np.where(np.abs(g1) < np.abs(g2), q + z, z)); B.seam(g + .0030, along, main * 1., two=False); B.seam(g - .0030, along, main * 1., two=False)
    # the flap over the zip, down the middle
    f = main & front & ~arm & (z > s.hip - .055 * k); e = x - .0135; B.H = B.H + .0016 * step(-e, .0012) * step(x + .030, .02) * f; B.dark = np.maximum(B.dark, np.exp(-((e - .0006) / .0012) ** 2) * f * .8); t = line(e + .0045, .0005) * dash(z) * f; B.H += .0005 * t; B.tone *= 1 + .1 * t
    # knitted parts that give: small of the back, back of the shoulder, front of the knee; cuffs
    rib = lambda c, p: np.sin(2 * np.pi * c / p); r = step(.028 * k - np.abs(z - s.belt - .050 * k), .002) * step(ang - 128, 2) * main * ~arm; B.H += .0010 * r * rib(z, .0075); B.tone *= 1 - .10 * r; B.seam(np.minimum(.028 * k - np.abs(z - s.belt - .050 * k), (ang - 128) * .0021), x, main * ~arm * (ang > 120), two=False, deep=.7)
    r = step(.040 * k - np.abs(z - s.knee - .004), .004) * step(46 - np.abs(F["lang"]), 3) * main * (z < s.hip - .1); B.H += .0013 * r * np.abs(rib(z, .026)) ** .6; B.dark = np.maximum(B.dark, r * .35 * np.exp(-((z / .013) % 1 - .5) ** 2 / .004))
        # what is sewn on: badge on the heart, the name of the series on the other side, across the chest and the back; a flag on each arm
    f = main & front & ~arm; zt = A["z"] - .034 * k; r = .0185 * k; u, v = x - .064 * k, z - zt; badge(Masked(B, f & (np.hypot(u, v) < .03)), u, v, r); u, v = x + .064 * k, z - zt; ink, wide = text("RPM", u, v, .0125 * k); patch(Masked(B, f & (np.abs(u) < .04) & (np.abs(v) < .02)), u, v, wide + .010 * k, .0195 * k, ink); ink, _ = text("RPM", x * 1.02 - .0, z - A["z"] + .096 * k, .036 * k); B.dye(ink * f, "S"); B.H += .0005 * ink * f; ink, _ = text("RPM", -x, z - A["z"] + .040 * k, .042 * k); f = main & ~front & ~arm; B.dye(ink * f, "S"); B.H += .0005 * ink * f
    u, v = np.radians(th + 8) * .043 * k, al - .150 * k; w, h = .036 * k, .026 * k; i, j = np.floor(u / (w / 5) + .5), np.floor(v / (h / 3) + .5); patch(Masked(B, main & arm & (np.abs(u) < .03) & (np.abs(v) < .03)), u, v, w + .004, h + .004, (((i + j) % 2) == 0) * step(w / 2 - np.abs(u)) * step(h / 2 - np.abs(v)))


class Masked:
    """a brush that only paints where `on` is"""
    def __init__(self, B, on): object.__setattr__(self, "B", B); object.__setattr__(self, "on", on.astype(np.float32))
    def __getattr__(self, k): return getattr(self.B, k)
    def __setattr__(self, k, v): o = self.on; setattr(self.B, k, getattr(self.B, k) * (1 - o) + v * o)
    def plain(self, g, c, ro=None): self.B.plain(g * self.on, c, ro)
    def dye(self, g, what): self.B.dye(g * self.on, what)


def paint_pieces(s, m, R, B):
    k = s.size / 1.111; X = R["X"]; K, C = R["K"], R["C"]; u, v, a, t = (X[..., i] for i in range(4))
    smart = bool(m.get("open_")); c = K == 1; hc = m.get("collar", dict(high=.038))["high"] * k
    if smart: B.dye(c * 1., "S"); B.H += c * (.0011 * np.sin(2 * np.pi * u / .0052) - .0016 * np.exp(-((v - hc * .52) / .002) ** 2)); B.dark = np.maximum(B.dark, c * (.35 * np.exp(-((v - hc * .52) / .0022) ** 2)))
    else:
        inside = c & (t > .5); B.plain(inside * 1., COAL, .9); out = c & ~inside; B.dye(step(v - hc * .90) * out, "A"); B.seam(v - hc * .86, u, out * 1., two=False); B.seam(v - .010 * k, u, out * 1., two=False, deep=.6); e = np.where(a > 180, a - 360, a); tab = out & (a > 330); d = .0; B.dark = np.maximum(B.dark, np.exp(-((a - 373) / 1.6) ** 2) * out * .8); B.seam((a - 366) * .001 * k, v, out * (a > 350) * 1., two=False)
    b = K == 2; h = m.get("belt", .034) / 2; B.plain(b * 1., COAL, .55); B.H += b * .0006 * np.sin(2 * np.pi * v / .0042); B.plain(b * step(.0032 - np.abs(v), .0006), (.30, .30, .32), .5); d = np.minimum(.030 * k - np.abs(u - .010), h * .98 - np.abs(v)); B.H = np.where(b & (d > -.003), .0022 * step(d, .0015), B.H); B.plain(b * step(d), (.23, .23, .25), .42); t_ = line(d - .0035, .0005) * b * dash(u + v); B.plain(t_, (.55, .55, .56)); d = np.minimum(.0085 - np.abs(u + .026 * k), h * .72 - np.abs(v)); B.plain(b * step(d), (.62, .63, .66), .35); B.H += b * .0010 * step(d, .001)
    q = K == 3; ln = s.A["x"] + .012 - .070 * k; half = (.021 - .005 * v / ln) * k; d = np.minimum(half - np.abs(u), np.minimum(v + .02, ln - v)); B.dye(step(.0030 - d) * q, "A"); B.seam(d - .0058, u + v, q * 1., two=False); B.dark = np.maximum(B.dark, q * .5 * step(.0006 - d))
    e = K == 6; w_ = e & (t < .5) & (not smart); B.plain((e & (t > .5) & smart) * 1., COAL, .85); B.H += w_ * .0009 * np.sin(2 * np.pi * u / .0042); B.plain(w_ * 1., COAL, .9); B.dark = np.maximum(B.dark, w_ * .5 * np.exp(-((v + .029 * k) / .0014) ** 2)); B.seam(v + .005, u, (e & ~w_) * 1., two=False)
    f = K == 4; z = a; y = v; low = step(.0125 - z, .0008) * f; B.plain(f * 1., COAL, .45); B.plain(low, PAPER, .6); B.plain(low * step(-.0035 - z, .001) * (C % 10 == 0), (.30, .30, .31), .8); B.seam(z - .014, y, f * 1., two=False, deep=.8); ty = s.L["ankle"][1] - .055 * k; lace = f & (np.abs(u) < .020) & (z > .03) & (z < .10) & (y < s.L["ankle"][1] - .01); B.H += lace * .0016 * np.abs(np.sin(2 * np.pi * (z - y * .6) / .020)) ** .5; w = y - ty - (z - .05) * .35; g = np.where(f & (np.abs(u) > .012), .0075 - np.abs(w), -1.); B.dye(step(g) * step(z - .0145) * (not smart), "S"); B.seam(g, z, f * (g > -.02) * 1., two=False, deep=.7); B.dye(f * step(z - .118) * (not smart), "P"); B.plain(low * smart, (.10, .10, .105), .6)


def inside(q, z, pts):
    """metres from the edge of an outline (points q, z), positive inside"""
    d = np.full(q.shape, 9., np.float32); w = np.zeros(q.shape, bool); n = len(pts)
    for i in range(n): (a, b), (c, e) = pts[i], pts[(i + 1) % n]; t = np.clip(((q - a) * (c - a) + (z - b) * (e - b)) / ((c - a) ** 2 + (e - b) ** 2 + 1e-12), 0, 1); d = np.minimum(d, np.hypot(q - a - t * (c - a), z - b - t * (e - b))); w ^= ((b > z) != (e > z)) & (q < (c - a) * (z - b) / (e - b + 1e-12) + a)
    return np.where(w, d, -d)


def paint_sunucu(s, m, R, B):
    k = s.size / 1.111; F = body_frame(s, R); x, y, z, q, al, th, ang = (F[i] for i in ("x", "y", "z", "q", "al", "th", "ang")); main = R["K"] == 0; A = s.A; arm = F["arm"]; front = (y < s.my) & ~arm; hem = s.hip - .045 * s.size; zb = button(s); legs = main & ~arm & (z < hem); B.plain(legs * 1., COAL, .85)
    edge = z - hem; B.dark = np.maximum(B.dark, np.exp(-(np.abs(edge + .001) / .004) ** 2) * main * ~arm * .9); B.seam(edge - .014, q + y, main * ~arm * (edge > 0) * 1., two=False, deep=.7)
    top = s.nz - .004; v = vee(s, z) - q; shirt = main & front & (z > zb); B.dye(step(v) * shirt, "S"); lap = inside(q, z, [(-.004, zb - .004), (.050 * k, A["z"] - .110 * k), (.088 * k, A["z"] - .036 * k), (.066 * k, A["z"] - .024 * k), (.086 * k, A["z"] + .002 * k), (.078 * k, top + .02), (.040 * k, top + .03), (.038 * k, A["z"] - .02)]); lp = step(np.minimum(lap, .0 - v)) * main * front; B.H += .0042 * step(lap, .0022) * (v < 0) * main * front; B.dark = np.maximum(B.dark, np.exp(-(np.minimum(lap, 0) / .0030) ** 2) * (lap < .0004) * main * front * (v < 0) * .95); B.tone *= 1 + .20 * lp; B.ro = np.where(lp > .5, .62, B.ro); B.dark = np.maximum(B.dark, np.exp(-(v / .0024) ** 2) * shirt * .7); B.seam(np.where(v < 0, lap, -9.) - .0042, q + z, main * front * (lap > 0) * 1., two=False, deep=.45)
    f = main & front & (z < zb) & (z > hem); e = x - .010 * k - .020 * sm((hem + .06 * k - z) / (.06 * k)) * 0; B.H += .0018 * step(-e, .0012) * step(x + .04, .02) * f; B.dark = np.maximum(B.dark, np.exp(-((e - .0008) / .0014) ** 2) * f * .85)
    for i in range(2): u, w_ = x - .000, z - zb + .006 * k + i * .050 * k; r = np.hypot(u, w_); B.H += .0024 * step(.0062 * k - r, .0012) * main * front; B.plain(step(.0062 * k - r) * main * front, INK, .35); B.dark = np.maximum(B.dark, line(r - .0068 * k, .0008) * main * front * .7)
    u, w_ = x - .074 * k, z - A["z"] + .078 * k - .10 * (x - .074 * k); f = main & front; d = np.minimum(.021 * k - np.abs(u), .0050 * k - np.abs(w_)); B.H += .0012 * step(d, .0012) * f; B.dark = np.maximum(B.dark, line(d, .0007) * f * .7); hk = np.minimum(np.minimum(.017 * k - np.abs(u), w_ - .003 * k), .014 * k - w_ - .45 * np.abs(((u + .017 * k) % (.0115 * k)) - .0057 * k)); B.dye(step(hk) * f, "A"); B.H += .0008 * step(hk, .001) * f
    u, w_ = q - .098 * k, z - s.hip - .035 * k; d = np.minimum(.030 * k - np.abs(u), .010 * k - np.abs(w_)); B.H += .0013 * step(d, .0012) * f; B.dark = np.maximum(B.dark, line(d, .0007) * f * .7)
    B.seam(z - s.nz + .030 * k, q, main * ~front * ~arm * (z > A["z"] - .03) * 1., two=False, deep=.8); B.dark = np.maximum(B.dark, line(x, .0008) * main * ~front * ~arm * (z < s.belt) * (z > hem) * .8); B.seam(np.where(arm, .5, .102 * k - al) * (q > .1), np.radians(th) * .05, main * (al > .05) * (al < .13) * (F["out"] < .07) * 1., two=False, deep=.8)


PAINT = dict(tulum=paint_tulum, sunucu=paint_sunucu)


def pictures(cut, b, d, out):
    from PIL import Image
    s = air(b); s.belt = s.waist - .072 * s.size; m = CUTS[cut]; R = raster(d); B = Brush(R); PAINT[cut](s, m, R, B); paint_pieces(s, m, R, B); on, near, C, P = R["on"], R["near"], R["C"], R["P"]; rnd = np.random.default_rng(5); fill = lambda a: a[near[0], near[1]]
    def slope(ax):
        same = on & (np.roll(C, 1, ax) == C) & (np.roll(C, -1, ax) == C) & np.roll(on, 1, ax) & np.roll(on, -1, ax); dp = np.linalg.norm(np.roll(P, -1, ax) - np.roll(P, 1, ax), axis=-1); same &= dp < .02; dh = np.roll(B.H, -1, ax) - np.roll(B.H, 1, ax); return np.where(same, np.clip(dh / np.maximum(dp, 4e-4), -.9, .9), 0)
    hu, hv = slope(1), slope(0); n = np.asarray(Image.open(f"{out}/{cut}_{b}_normal.png").convert("RGB")).astype(np.float32) / 255 * 2 - 1; z = np.maximum(n[..., 2], .25); n = np.stack([n[..., 0] / z - hu, n[..., 1] / z + hv, np.ones_like(z)], -1); n = fill(unit(n)); small = lambda a, k: np.stack([np.asarray(Image.fromarray(a[..., i].astype(np.float32)).resize((k, k), Image.BOX)) for i in range(a.shape[-1])], -1)
    ao = np.asarray(Image.open(f"{out}/{cut}_{b}_ao.png").convert("L").resize((SIZE, SIZE), Image.BILINEAR)).astype(np.float32) / 255; ao = ndimage.gaussian_filter(ao, 1.6); lift = B.H - ndimage.gaussian_filter(B.H, 8); ao = np.clip(ao * (1 + np.clip(lift * 90, -.18, .05)), 0, 1) * (1 - .35 * B.dark); orm = fill(np.stack([.25 + ao * .75, B.ro, 0 * ao], -1)); weave = rnd.normal(size=on.shape).astype(np.float32); weave = ndimage.gaussian_filter(weave, .8); weave /= weave.std()
    tone = np.clip(B.tone * (1 - .42 * B.dark) * (1 + .018 * weave), 0, 1.9); lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055); team = np.clip(B.P + B.S + B.A, 0, 1)[..., None]; colour = lin(B.fix) * (1 - .5 * B.dark[..., None]) * (1 + .03 * weave[..., None]) * (1 - team) + .2140 * tone[..., None] * team; colour = fill(colour); mask = fill(np.stack([B.P, B.S, B.A], -1)); by = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8); half = SIZE // 2; nn = unit(small(n, half)); return dict(normal=parca.webp(by(nn * .5 + .5), 86), orm=parca.webp(by(small(orm, SIZE // 4)), 84)), dict(map=parca.webp(by(srgb(small(colour, half))), 84), mask=flat(by(small(mask, half))))


def flat(a):
    """a mask is three flat areas with thin soft edges: stored without loss it is small and stays sharp"""
    import io
    from PIL import Image
    a = (np.round(a / 255 * 15) * 17).astype(np.uint8); f = io.BytesIO(); Image.fromarray(a).save(f, "WEBP", lossless=True, quality=100, method=6); return f.getvalue()


def giy(cut, b, out):
    """kiyafet_CUT_BODY (points, bones, relief) and renk_CUT_takim_BODY (mask and fixed colours)"""
    d = dict(np.load(f"{out}/{cut}_{b}_kumas.npz")); s = air(b); s.belt = s.waist - .072 * s.size; m = CUTS[cut]; A = s.A; r = s.r; U = d["u"]; key = np.concatenate([d["t"].reshape(-1, 1).astype(np.int64), np.round(U * 1e5).astype(np.int64)], 1); _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True); vi = d["t"].reshape(-1)[first]; t = back.reshape(-1, 3); uv = U[first]; v, n, K, X = d["v"][vi].astype(float), d["n"][vi].astype(float), d["k"][vi], d["x"][vi].astype(float)
    # bones: the place it was cut for, not where a fold has moved it to; what is sewn on goes with the cloth under it
    tk = K[t].max(1); W = np.zeros((len(v), len(r["bones"]))); ix = np.nonzero(K == 0)[0]; nw = np.full(len(v), -1); nw[ix] = np.arange(len(ix)); p0 = X[ix, :3]; t0 = nw[t[tk == 0]]; share = rig.sleeves(p0, t0, A); W0 = rig.weights(p0, r, "cloth", None, share, False); names = [x["name"] for x in r["bones"]]
    for q in ("left", "right"): lo, ha = names.index(f"{q}LowerArm"), names.index(f"{q}Hand"); h_ = .55 * sm((share[q][2] - A["cuff"] + .016) / .026) * (share[q][0] > .5); W0[:, ha] += W0[:, lo] * h_; W0[:, lo] *= 1 - h_
    W[ix] = W0; none = {q: (np.zeros(len(v)), np.zeros(len(v)), np.full(len(v), -1.)) for q in ("left", "right")}; o = np.isin(K, (1, 4)); W[o] = rig.weights(v, r, "cloth", None, none, False)[o]; o = np.isin(K, (2, 3, 6))
    if o.any(): dist, i = cKDTree(v[ix]).query(v[o], 8); g = 1 / (dist + .002) ** 2; W[o] = (W0[i] * g[..., None]).sum(1) / g.sum(1)[:, None]; W[o & (K == 2)] = np.where(np.char.find(np.array(names), "Arm")[None] >= 0, 0, W[o & (K == 2)])
    np.put_along_axis(W, np.argsort(-W, 1)[:, 4:], 0, 1); W /= W.sum(1, keepdims=True); full = {q: tuple(np.where(K == 0, 1, 0) * 0. for _ in range(2)) + (np.full(len(v), -1.),) for q in ("left", "right")}
    for q in full: [x.__setitem__(ix, y) for x, y in zip(full[q], share[q])]
    sel, tt = parca.order(v, t); inv = np.full(len(v), -1); inv[sel] = np.arange(len(sel)); D = parca.points(v[sel], n[sel], tt, W[sel], uv[sel]); full = {q: tuple(x[sel] for x in y) for q, y in full.items()}; D["G"] = np.where(K[sel][tt].max(1) == 4, 2, 0).astype(np.uint8)
    c = s.v[s.t]; mid = c.mean(1); al = np.maximum(s.along(mid), s.along(mid * [-1, 1, 1])); L = A["cuff"] - .004; low = neckline(s, mid * [1, 1, 1]); q = np.abs(mid * [1, 0, 0]) + mid * [0, 1, 1]; hand = np.linalg.norm(q - np.array([A["x"], A["y"], A["z"]]) - al[:, None] * rig.arm_axis(1), axis=1) < .15; see = (al > L - .012) & hand & (np.abs(mid[:, 0]) > .12) | (mid[:, 2] > low + .011) & (np.abs(mid[:, 0]) < .13) | (mid[:, 2] > s.nz + .05); D["B"] = see.astype(np.uint8)
    import part_pack as pp; ts = tt[np.isin(K[sel][tt].max(1), (0, 2))]; ku = np.unique(ts); vs, ts, Ws = used(v[sel], ts, W[sel]); part = {q: tuple(x[ku] for x in y) for q, y in full.items()}; p = pp.samples(vs, ts); free = pp.over(np.maximum(part["left"][0], part["right"][0]), ts) < .35; info = dict(around=pp.around(p[free], r), probes=pp.probes(vs, ts, r, "cloth", part, Ws), upper=pp.uppers(vs, ts, r, part, Ws)); info["bare"] = info["around"]; relief, colour = pictures(cut, b, d, out); parca.save(f"kiyafet_{cut}_{b}", D, relief, kind="cloth", cloth=cut, hem=0, edge=round(float(s.belt), 4), info=info); parca.save(f"renk_{cut}_takim_{b}", {}, colour, kind="colour"); print("GIYSI", cut, b, "ucgen", len(tt), "nokta", len(sel), "acik ten", int(see.sum()))


if __name__ == "__main__":
    what, cut, b, out = sys.argv[1:5]; dict(taban=taban, ek=ek, giy=giy)[what](cut, b, out)
