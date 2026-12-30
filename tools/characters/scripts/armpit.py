"""Frees the sleeve from the flank. Generated garments are often one lump down to the middle of the upper arm; when the arm goes up that lump becomes a bat wing with the trunk showing through.

`cut()` finds the place where the sleeve comes free (rig.armpit), cuts from there up to a real armpit along the arm, and closes both sides with cloth: an inside for the sleeve, a flank for the trunk.
It works on the light part after baking (the new cloth borrows the picture of the cloth next to it), so nothing else has to know about it."""
import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import spsolve
from scipy.spatial import Delaunay, cKDTree
import rig

TOP = .080                                                                       # how far below the shoulder joint the armpit lies, along the arm
EDGE = .78                                                                       # 0 trunk .. 1 sleeve: the seam runs close to the sleeve, as a tailor sets it, so that the cloth of the trunk stays with the trunk
APART = .0010                                                                    # the two sides of the cut lie this far from it


def weld(v): _, first, k = np.unique(np.round(v * 2e4).astype(np.int64), axis=0, return_index=True, return_inverse=True); return first, k.reshape(-1)


def chains(seg):
    """segments (a, b) -> ordered runs of points; a closed run repeats its first point"""
    near = {}
    for a, b in seg: near.setdefault(a, []).append(b); near.setdefault(b, []).append(a)
    left = {tuple(sorted(s)) for s in seg}; out = []
    for ends in (True, False):
        for a in list(near):
            if ends and len(near[a]) != 1: continue
            while True:
                run = [a]
                while True:
                    b = next((x for x in near[run[-1]] if tuple(sorted((run[-1], x))) in left), None)
                    if b is None: break
                    left.discard(tuple(sorted((run[-1], b)))); run.append(b)
                if len(run) < 2: break
                out.append(run)
    return out


def inside(p, poly):
    x, y = p[:, 0], p[:, 1]; a, b = poly, np.roll(poly, -1, 0); on = np.zeros(len(p), bool)
    for (x0, y0), (x1, y1) in zip(a, b):
        if y0 != y1: on ^= ((y0 > y) != (y1 > y)) & (x < (x1 - x0) * (y - y0) / (y1 - y0) + x0)
    return on


def patch(poly, step=.009):
    """triangles over a flat outline (its points stay as they are): points, triangles, distance of each point from the outline, outline edges that are missing"""
    nxt = np.roll(poly, -1, 0); mid, rad = (poly + nxt) / 2, np.linalg.norm(nxt - poly, axis=1) / 2; lo, hi = poly.min(0), poly.max(0); g = np.stack(np.meshgrid(np.arange(lo[0], hi[0], step), np.arange(lo[1], hi[1], step)), -1).reshape(-1, 2); g[:, 0] += (np.round((g[:, 1] - lo[1]) / step) % 2) * step / 2
    g = g[inside(g, poly)]; g = g[(np.linalg.norm(g[:, None] - mid[None], axis=2) > np.maximum(rad, step * .45) * 1.02).all(1)] if len(g) else g; P = np.concatenate([poly, g]); T = Delaunay(P).simplices; c = P[T].mean(1); area = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); T = T[inside(c, poly) & (np.abs(area) > 1e-10)]; E = {tuple(sorted(e)) for q in T for e in ((q[0], q[1]), (q[1], q[2]), (q[2], q[0]))}
    return P, T, cKDTree(np.concatenate([poly, mid])).query(P)[0], sum(tuple(sorted((i, (i + 1) % len(poly)))) not in E for i in range(len(poly)))


def between(v, t, k, a, off, ok, pit, at, here):
    """1 on the sleeve, 0 on the trunk, and even in between along the cloth: where it is one half runs the shortest smooth seam"""
    n = k.max() + 1; q = k[t]; i, j = np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 0]]]).T; P = np.zeros((n, 3)); P[k] = v; e = np.unique(np.sort(np.c_[i, j], 1), axis=0); e = e[e[:, 0] != e[:, 1]]; w = 1 / np.maximum(np.linalg.norm(P[e[:, 0]] - P[e[:, 1]], axis=1), 1e-3)
    M = coo_matrix((np.r_[w, w], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr(); u = np.clip(.5 + (at - off) / .07, 0, 1); fixed = (np.abs(at - off) > .034) | ~here; low = a > pit + .006; u[low] = ok[low]; fixed |= low
    U, F = np.zeros(n), np.ones(n, bool); U[k] = u; F[k] = fixed; z = np.nonzero(~F)[0]; L = (diags(np.asarray(M.sum(1)).ravel()) - M)[z]; U[z] = spsolve((L[:, z] + diags(np.full(len(z), .5))).tocsc(), -L[:, np.nonzero(F)[0]] @ U[F] + .5 * U[z]); return U[k]


def cut(d, A, name=""):
    """d: v, n, uv, t of a light garment -> the same with its armpits opened"""
    v, n, uv, t = (d[k].astype(float) if k != "t" else d[k].astype(int) for k in ("v", "n", "uv", "t"))
    for side, s in rig.SIDES:
        got = rig.armpit(v, t, A, s)
        if got is None or got[0] < TOP + .014: continue
        pit, ok = got; c = np.array([s * A["x"], A["y"], A["z"]]); ax = rig.arm_axis(s); m = np.array([ax[2] * s, 0, -ax[0] * s]); a, off = (v - c) @ ax, (v - c) @ m; ring = (a > pit) & (a < pit + .015) & (v[:, 0] * s > 0)
        so = off[ring & ok].max(); fl = off[ring & ~ok & (off > so - .012)]; at = (so + (fl.min() if len(fl) else so)) / 2; first, k = weld(v); f = between(v, t, k, a, off, ok, pit, at, v[:, 0] * s > 0) - EDGE; f[np.abs(f) < 1e-4] = 1e-4; arm = f > 0; mixed = arm[t].any(1) & ~arm[t].all(1)
        V, N, U, new, keep, made, seg, where = list(v), list(n), list(uv), [], ~mixed, {}, [], {}

        def at_edge(i, j, lab):
            """the point where the cut crosses an edge, one copy for each side"""
            if (k[i], i) > (k[j], j): i, j = j, i
            if (i, j, lab) in made: return made[i, j, lab]
            x = np.clip(f[i] / (f[i] - f[j]), .06, .94); p = v[first[k[i]]] * (1 - x) + v[first[k[j]]] * x; key = (k[i], k[j]); where[key] = p; q = N_(n[i] * (1 - x) + n[j] * x); V.append(p); N.append(q); U.append(uv[i] * (1 - x) + uv[j] * x); made[i, j, lab] = len(V) - 1; return len(V) - 1

        def low(i, j): x = np.clip(f[i] / (f[i] - f[j]), .06, .94); return a[i] * (1 - x) + a[j] * x > TOP
        for q in np.nonzero(mixed)[0]:
            x = t[q]; l = arm[x]; one = int(np.nonzero(l == (l.sum() == 1))[0][0]); i, j, h = x[one], x[(one + 1) % 3], x[(one + 2) % 3]; mine, rest = bool(arm[i]), not arm[i]; e, g = low(i, j), low(i, h)
            if not e and not g: new.append((i, j, h)); continue
            if e and g: p, r = at_edge(i, j, mine), at_edge(i, h, mine); P, R = at_edge(i, j, rest), at_edge(i, h, rest); new += [(i, p, r), (P, j, h), (P, h, R)]; seg.append((tuple(sorted((k[i], k[j]))), tuple(sorted((k[i], k[h])))))
            elif e: new += [(i, at_edge(i, j, mine), h), (at_edge(i, j, rest), j, h)]
            else: new += [(i, j, at_edge(i, h, mine)), (at_edge(i, h, rest), j, h)]
        t = np.concatenate([t[keep], np.array(new, int)]); v, n, uv = np.array(V), np.array(N), np.array(U); runs = [r for r in chains([x for x in seg if x[0] != x[1]]) if len(r) > 5]; lost = 0; a = (v - c) @ ax; at_n = {}
        for (i, j, lab), q in made.items(): at_n.setdefault((tuple(sorted((k[i], k[j]))), lab), []).append(q)
        size = np.linalg.norm(np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]), axis=1); c3 = v[t].mean(1); ca = (c3 - c) @ ax; co = (c3 - c) @ m; close = (size > 2e-5) & (ca > TOP - .03) & (ca < pit + .07) & (c3[:, 0] * s > 0)
        for run in runs:
            Q = np.array([where[x] for x in run]); closed = run[0] == run[-1]
            if closed: Q = Q[:-1]; run = run[:-1]; line = np.zeros((0, 3))
            else: z = max(2, int(np.linalg.norm(Q[0] - Q[-1]) / .009)); line = Q[-1] + (Q[0] - Q[-1]) * (np.arange(1, z) / z)[:, None]
            along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; gap = np.full(len(Q), APART) if closed else APART * np.clip(np.minimum(along, along[-1] - along) / .012, 0, 1)      # at its two ends the cut closes: there arm and trunk stay one cloth
            for x, y in zip(run, gap):
                for lab in (True, False): v[at_n.get((x, lab), [])] += m * (-y if lab else y)
            gap = np.r_[gap, np.zeros(len(line))]; poly = np.concatenate([Q, line]); P, T, far, miss = patch(np.c_[poly[:, 1], (poly - c) @ ax]); lost += miss; depth = (poly - c) @ m; w = 1 / np.maximum(np.linalg.norm(P[:, None] - P[None, :len(poly)], axis=2), 1e-4) ** 3; o = (w @ depth) / w.sum(1); o[: len(poly)] = depth
            for lab, k_ in ((True, 1), (False, -1)):                             # the sleeve is closed toward the trunk (+m), the trunk toward the sleeve (-m)
                puff = k_ * .012 * (1 - np.exp(-far / .016)) * (np.arange(len(P)) >= len(poly)); move = np.r_[-k_ * gap, np.zeros(len(P) - len(poly))]; p = c + np.outer(P[:, 1], ax) + np.outer(o + puff + move, m) + np.outer(P[:, 0] - c[1], [0, 1, 0]); tri = T.copy(); q = p[tri]; flip = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]) @ m * k_ < 0; tri[flip] = tri[flip][:, ::-1]; q = p[tri]; fn = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); nn = np.zeros_like(p); [np.add.at(nn, tri[:, i], fn) for i in range(3)]; nn = N_(nn)
                for i, x in enumerate(run): nn[i] = n[at_n[x, lab][0]] if (x, lab) in at_n else nn[i]
                # the picture: a point inside the edge looks like the cloth outside of it; the sleeve looks further away, past the seam, where it has its own colour
                mine = np.nonzero(close & ((co < at) == lab))[0]; nb = cKDTree(Q).query(p)[1]; back = Q[nb] - m * k_ * ((.042 if lab else .006) + .45 * np.linalg.norm(p - Q[nb], axis=1))[:, None]; src = mine[cKDTree(c3[mine]).query(back[tri].mean(1))[1]]; B = v[t[src]]; e1, e2 = B[:, 1] - B[:, 0], B[:, 2] - B[:, 0]; d11, d12, d22 = (e1 * e1).sum(1), (e1 * e2).sum(1), (e2 * e2).sum(1); D = np.maximum(d11 * d22 - d12 ** 2, 1e-16); C = np.zeros((len(tri), 3, 2))
                for i in range(3): r = back[tri[:, i]] - B[:, 0]; r1, r2 = (r * e1).sum(1), (r * e2).sum(1); x, y = np.clip((d22 * r1 - d12 * r2) / D, -.7, 1.7), np.clip((d11 * r2 - d12 * r1) / D, -.7, 1.7); u = uv[t[src]]; C[:, i] = u[:, 0] + x[:, None] * (u[:, 1] - u[:, 0]) + y[:, None] * (u[:, 2] - u[:, 0])
                b = len(v); v = np.concatenate([v, p[tri].reshape(-1, 3)]); n = np.concatenate([n, nn[tri].reshape(-1, 3)]); uv = np.concatenate([uv, C.reshape(-1, 2)]); t = np.concatenate([t, b + np.arange(len(tri) * 3).reshape(-1, 3)])
        print("KOLTUK", name, side, f"{pit * 1e3:.0f} -> {TOP * 1e3:.0f} mm", "hat", [len(r) for r in runs], "eksik kenar", lost)
    key = np.c_[np.round(v * 1e5), np.round(uv * 16384), np.round(n * 200)].astype(np.int64); _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True); t = back.reshape(-1)[t]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    return {**{x: d[x] for x in d.keys() if x not in ("v", "n", "uv", "t")}, "v": v[first].astype(np.float32), "n": N_(n[first]).astype(np.float32), "uv": uv[first].astype(np.float32), "t": t.astype(np.int32)}


def N_(x): return x / np.maximum(np.linalg.norm(x, axis=-1, keepdims=True), 1e-9)
