"""The air around a body: how far every place is from the skin. Garments (giysi.py) are cut out of it: where the distance equals the room a cut leaves, there lies the cloth."""
import os, pickle, sys, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H]
import parca, rig
from scipy import ndimage
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

STEP = .005
sm = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1)); mix = lambda a, b, t: a + (b - a) * t; unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)


class Air:
    """left half (x > 0) of the body with hands and feet, up to the chin. d: to the skin, slim: the same without muscles, al: along the arm, out: from the middle line of the arm"""
    def __init__(self, b):
        self.name = b; self.r = parca.skeleton(b); s = np.load(f"{parca.LIGHT}/govde_{b}_sira.npz"); d = parca.light(f"govde_{b}"); self.v = d["v"][s["o"]].astype(float); self.t = s["t"].astype(int); A = self.A = self.r["arm"]; self.L = self.r["leg"]; self.hip, self.knee, self.ankle = (self.L[k][2] for k in ("hip", "knee", "ankle")); self.waist = dict(erkek=.985, kiz=.905)[b]; self.size = self.hip / .72; self.top = self.r["chin"]
        n = next(x for x in self.r["bones"] if x["name"] == "neck")["head"]; self.nz, self.ny = n[2], n[1]; q = self.v[(np.abs(self.v[:, 2] - self.waist - .03) < .02) & (np.abs(self.v[:, 0]) < .05), 1]; self.my = (q.min() + q.max()) / 2
        c = self.v[self.t]; n = unit(np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0])); w = np.array([[a, e, 1 - a - e] for a, e in ((1 / 3, 1 / 3), (.6, .2), (.2, .6), (.2, .2), (.9, .05), (.05, .9), (.05, .05), (.45, .45), (.45, .1), (.1, .45))]); p = np.einsum("wk,nkc->nwc", w, c).reshape(-1, 3); n = np.repeat(n, len(w), 0); k = p[:, 2] < self.top + .06; p, n = p[k], n[k]
        self.lo = np.array([-.04, -.25, -.03]); hi = np.array([.46, .20, self.top - .005]); self.shape = np.ceil((hi - self.lo) / STEP).astype(int) + 1; G = self.G = np.stack(np.meshgrid(*[np.arange(k) * STEP + l for k, l in zip(self.shape, self.lo)], indexing="ij"), -1)
        e, i = cKDTree(p).query(G.reshape(-1, 3), 6, workers=-1); q = G.reshape(-1, 1, 3) - p[i]; side = np.sign((q * n[i]).sum(-1) @ np.ones(6)); raw = (e[:, 0] * np.where(side == 0, 1, side)).reshape(self.shape); self.raw = raw.astype(np.float32); self.d = ndimage.gaussian_filter(raw, .007 / STEP).astype(np.float32); self.slim = ndimage.gaussian_filter(raw, .014 / STEP).astype(np.float32)
        a = rig.arm_axis(1); m = np.array([A["x"], A["y"], A["z"]]); q = G - m; self.al = q @ a; self.out = np.linalg.norm(q - self.al[..., None] * a, axis=-1)

    def at(self, w, p): c = ((p - self.lo) / STEP).reshape(-1, 3).T; return ndimage.map_coordinates(w, c, order=1, mode="nearest").reshape(p.shape[:-1])
    def along(self, p): return (p * [1, 1, 1] - np.array([self.A["x"], self.A["y"], self.A["z"]])) @ rig.arm_axis(1)


def air(b, keep=os.environ.get("HAVA", "/tmp")):
    f = f"{keep}/hava_{b}.pkl"
    if os.path.exists(f): return pickle.load(open(f, "rb"))
    a = Air(b); pickle.dump(a, open(f, "wb")); return a


def nets(f, lo, step=STEP):
    """surface nets: one point per cell the surface passes, one square per edge it crosses -> points, squares"""
    s = f < 0; n = np.array(f.shape); num = np.zeros(n - 1); acc = np.zeros((*(n - 1), 3)); E = []
    for ax in range(3):
        a = [slice(None)] * 3; b = [slice(None)] * 3; a[ax] = slice(0, -1); b[ax] = slice(1, None); cross = s[tuple(a)] != s[tuple(b)]; I = np.argwhere(cross); fa, fb = f[tuple(a)][cross], f[tuple(b)][cross]; p = I.astype(float); p[:, ax] += fa / (fa - fb); u, v = [k for k in range(3) if k != ax]; E.append((ax, u, v, I, s[tuple(a)][cross]))
        for du in (0, -1):
            for dv in (0, -1): c = I.copy(); c[:, u] += du; c[:, v] += dv; ok = ((c >= 0) & (c < n - 1)).all(1); np.add.at(num, tuple(c[ok].T), 1); np.add.at(acc, tuple(c[ok].T), p[ok])
    on = num > 0; ix = np.full(num.shape, -1); ix[on] = np.arange(on.sum()); V = acc[on] / num[on][:, None] * step + lo; Q = []
    for ax, u, v, I, inside in E:
        ok = (I[:, u] > 0) & (I[:, v] > 0) & (I[:, u] < n[u] - 1) & (I[:, v] < n[v] - 1); I, inside = I[ok], inside[ok]; q = []
        for du, dv in ((-1, -1), (0, -1), (0, 0), (-1, 0)): c = I.copy(); c[:, u] += du; c[:, v] += dv; q.append(ix[tuple(c.T)])
        q = np.stack(q, 1); flip = inside if ax != 1 else ~inside; Q.append(np.where(flip[:, None], q, q[:, ::-1]))
    return V, np.concatenate(Q)


def used(V, Q, *more): k = np.unique(Q); n = np.full(len(V), -1); n[k] = np.arange(len(k)); return (V[k], n[Q], *(x[k] for x in more))


def biggest(n, Q):
    e = np.concatenate([Q[:, [i, (i + 1) % Q.shape[1]]] for i in range(Q.shape[1])]); l = connected_components(coo_matrix((np.ones(len(e)), e.T), shape=(n, n)), False)[1]; return l[Q[:, 0]] == np.bincount(l[Q[:, 0]]).argmax()


def rim(Q): e = np.concatenate([Q[:, [i, (i + 1) % Q.shape[1]]] for i in range(Q.shape[1])]); u, i, c = np.unique(np.sort(e, 1), axis=0, return_index=True, return_counts=True); return e[i[c == 1]]
