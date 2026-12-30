"""Cloth that really folds, without a program for it. A piece of cloth is longer than the body it hangs on; it may not get into the skin and does not like to bend: what is too much becomes folds.

Projective dynamics (Bouaziz and others 2014): every round each thread says where it wants its two ends (its own length), every bend wants to stay as round as it was, held points want to stay, points in the skin want to be on it;
one large equation, always the same, finds the places that suit all of them best. Because the equation never changes it is solved in advance once, and a round costs a few hundredths of a second."""
import numpy as np
from scipy import sparse as sp
from scipy.sparse.linalg import splu
from scipy import ndimage
from hava import unit, STEP


def fall(s, V, Q, R, hold, rounds=160, thread=1.0, bend=.12, least=.003, most=.032, weight=3e-6, slow=.7, seed=3, grow=70, log=print):
    """s: the air around the body (left half, mirrored here); V: points, Q: squares, R: their resting shape, hold: 0..1; most: farthest from the skin (metres, may be one number per point)"""
    n = len(V); E = np.concatenate([Q[:, [i, (i + 1) % 4]] for i in range(4)]); E = np.unique(np.sort(E, 1), axis=0); D = np.concatenate([Q[:, [0, 2]], Q[:, [1, 3]]]); E2 = np.concatenate([E, D]); we = np.r_[np.full(len(E), thread), np.full(len(D), thread * .35)]; l0 = np.linalg.norm(V[E2[:, 0]] - V[E2[:, 1]], axis=1); l1 = np.linalg.norm(R[E2[:, 0]] - R[E2[:, 1]], axis=1)
    m = len(E2); S = sp.csr_matrix((np.r_[np.ones(m), -np.ones(m)], (np.r_[np.arange(m), np.arange(m)], np.r_[E2[:, 0], E2[:, 1]])), shape=(m, n)); A = sp.csr_matrix((np.ones(2 * len(E)), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), shape=(n, n)); deg = np.asarray(A.sum(1)).ravel(); L = sp.diags(1 / deg) @ A - sp.identity(n); edge = deg < 4; L = sp.diags(np.where(edge, 0, 1.)) @ L
    L = L.tocsr(); K = (L.T @ L); wb = bend; wp = 10 * hold ** 2; wc = .02; H = S.T @ sp.diags(we) @ S + wb * K + sp.diags(wp + wc); lu = splu(H.tocsc(), permc_spec="MMD_AT_PLUS_A", diag_pivot_thresh=0., options=dict(SymmetricMode=True)); St = (S.T @ sp.diags(we)).tocsr(); Lt = (wb * L.T).tocsr()
    g = np.stack(np.gradient(s.raw, STEP), -1).astype(np.float32); T = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); rnd = np.random.default_rng(seed); x = V.copy()
    def normals(x): c = x[T]; f = np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]); return unit(np.stack([np.bincount(T.ravel(), np.repeat(f[:, k], 3), n) for k in range(3)], 1))
    def air(p): q = p.copy(); sg = np.where(q[:, 0] < 0, -1., 1.); q[:, 0] = np.abs(q[:, 0]); d = s.at(s.raw, q); G = unit(np.stack([s.at(g[..., k], q) for k in range(3)], 1)); G[:, 0] *= sg; return d, G
    N0 = normals(V); round0 = ((L @ V) * N0).sum(1); noise = rnd.normal(size=n)
    for _ in range(12): noise = (A @ noise) / deg
    x += N0 * (noise / noise.std() * .0012 * (1 - hold))[:, None]; v = np.zeros_like(x); far = np.broadcast_to(most, n)
    for r in range(rounds):
        k = min(1, (r + 1) / grow); l = l0 + (l1 - l0) * k; y = x + v * slow; y[:, 2] -= weight; d = S @ y; d = d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9) * l[:, None]; dist, G = air(y); c = y + G * (np.maximum(least - dist, 0) - np.maximum(dist - far, 0))[:, None]; b = St @ d + Lt @ (normals(y) * round0[:, None]) + wp[:, None] * V + wc * c
        new = lu.solve(b); dist, G = air(new); new = new + G * np.maximum(least * .8 - dist, 0)[:, None]; v = new - x; x = new
        if r % 20 == 19: log(f"   {r + 1:4d}  oynayan {np.linalg.norm(v, axis=1).max() * 1e3:5.1f} mm  tenden {np.percentile(dist, [0, 50, 95, 100]).round(4)}  fazla kumas {np.abs(np.linalg.norm(S @ x, axis=1) / l - 1).mean() * 100:.1f}%", flush=True)
    return x
