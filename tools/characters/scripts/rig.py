"""One skeleton for every body, and one rule that ties anything worn to it.

The bones have the usual humanoid names (hips, spine, chest, upperChest, neck, head, leftUpperArm ... leftIndexDistal), so motions from
outside can be mapped to them. All bones rest with zero rotation in the pose the bodies were made in (arms 29 degrees out).

A point is not painted by hand: its weights follow from where it stands on the body. Skin and cloth at the same place get the same
weights, so they move together, whatever the garment is.

A joint that bends far has helper bones that make 1/3 and 2/3 of the turn (HELP); without them a bent elbow collapses.

  python3 rig.py --body erkek --verts erkek_govde.npz --out DIR     joints, fingers -> iskelet_erkek.json, parmak_erkek.npz
  weights(p, rig, kind, finger)                                     (n, bones) for points of a body | cloth | head part
Frame: metres, feet on z = 0, the face looks to -y, +x is the character's left.
"""
import argparse, json, numpy as np

AXIS = 29.0
ARM = {"erkek": dict(x=.128, z=1.170, y=.025, elbow=.250, wrist=.428, cuff=.437), "kiz": dict(x=.116, z=1.072, y=-.018, elbow=.225, wrist=.378, cuff=.388)}
LEG = {"erkek": dict(hip=(.078, -.015, .800), knee=(.1135, .0005, .440), ankle=(.148, .022, .090), ball=(.165, -.085, .025), toe=(.175, -.165, .020)),
       "kiz": dict(hip=(.076, -.045, .720), knee=(.104, -.0215, .400), ankle=(.131, .008, .090), ball=(.145, -.075, .025), toe=(.152, -.145, .020))}
MID = {"erkek": dict(y=.015, hips=.80, spine=.85, chest=.95, upperChest=1.05, shoulder=1.20), "kiz": dict(y=-.02, hips=.72, spine=.77, chest=.87, upperChest=.965, shoulder=1.10)}
FINGERS = ("Thumb", "Index", "Middle", "Ring", "Little"); PHALANX = ("Proximal", "Intermediate", "Distal")
SIDES = (("left", 1), ("right", -1))
HELP = {f"{s}{b}{k}": (f"{s}{b}", k / 3) for s, _ in SIDES for b in ("UpperArm", "LowerArm", "UpperLeg", "LowerLeg") for k in (1, 2)}      # name: (bone, share of its turn)


def sm(x): x = np.clip(x, 0, 1); return x * x * x * (x * (6 * x - 15) + 10)


def arm_axis(s): a = np.radians(AXIS); return np.array([s * np.sin(a), 0, -np.cos(a)])


# ------------------------------------------------------------------ joints, measured once per body
# Where the fingers part, seen from the back of the hand: (forward-back, along the arm) at the knuckles and near the tips, between neighbours from the index to the
# little finger; and the line, seen from the front, before which the thumb lies. Measured once per body, in metres from the shoulder joint.
HAND = {"erkek": dict(knuckle=.513, part=((-.0570, .5160, -.0592, .5774), (-.0365, .5205, -.0374, .582), (-.0165, .5250, -.0165, .5455)), thumb=(-.0158, .441, -.0185, .483, .524), web=.483),
        "kiz": dict(knuckle=.452, part=((-.0756, .4534, -.0752, .4943), (-.0575, .4580, -.0565, .492), (-.0406, .4600, -.0384, .485)), thumb=(-.0075, .392, -.0052, .427, .4585), web=.429)}


def fingers(v, t, body):
    """Which finger each point of the left hand belongs to and how far it is from the tip, along the finger; and the middle line of every finger. The hands are mirror images."""
    A, H = ARM[body], HAND[body]; S = np.array([A["x"], A["y"], A["z"]]); ax, side = arm_axis(1), np.array([np.cos(np.radians(AXIS)), 0, np.sin(np.radians(AXIS))]); a = (v - S) @ ax; e = (v - S) @ side
    m = (v[:, 0] > .1) & (a > A["cuff"] + .004) & (np.linalg.norm(v - S - np.outer(a, ax), axis=1) < .13); q, a, e = v[m], a[m], e[m]; y = q[:, 1]; line = lambda c, x: c[0] + (c[2] - c[0]) * np.clip((x - c[1]) / (c[3] - c[1]), -.4, 1.4)
    who = 1 + sum((y > line(c, a)).astype(int) for c in H["part"]); who[(e < line(H["thumb"], a)) & (a < H["thumb"][4]) & (y < np.median(y))] = 0; g = np.zeros(len(q)); mid = {}
    for i, name in enumerate(FINGERS):
        f = who == i; top = a[f].max(); lo = H["knuckle"] - .012 if i else H["cuff"] if "cuff" in H else A["cuff"] + .02; xs = np.arange(top - .003, lo, -.004); c = []
        for x in xs:
            r = f & (np.abs(a - x) < .003)
            if r.sum() > 5: c.append((q[r].max(0) + q[r].min(0)) / 2)
        c = np.array(c); c[1:-1] = (c[:-2] + c[1:-1] + c[2:]) / 3; tip = q[f][a[f].argmax()]; c = np.r_[[(tip + c[0]) / 2], c]; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]; mid[name] = (s, c)
        d = c[1:] - c[:-1]; L = (d * d).sum(1); u = np.clip(((q[f][:, None] - c[None, :-1]) * d).sum(2) / L, 0, 1); near = np.linalg.norm(q[f][:, None] - (c[:-1] + u[..., None] * d), axis=2).argmin(1); g[f] = s[near] + u[np.arange(len(near)), near] * np.sqrt(L[near])
    return who, g, mid, q, a


def finger_of(p, rig):
    """For any points: the finger they belong to and the distance from its tip, from the middle lines in the skeleton file. Works for both hands and for gloves."""
    A, H = rig["arm"], HAND[rig["body"]]; q = np.asarray(p, float) * 1; q[:, 0] = np.abs(q[:, 0]); S = np.array([A["x"], A["y"], A["z"]]); side = np.array([np.cos(np.radians(AXIS)), 0, np.sin(np.radians(AXIS))]); a = (q - S) @ arm_axis(1); e = (q - S) @ side; y = q[:, 1]
    line = lambda c, x: c[0] + (c[2] - c[0]) * np.clip((x - c[1]) / (c[3] - c[1]), -.4, 1.4); who = 1 + sum((y > line(c, a)).astype(int) for c in H["part"]); who[(e < line(H["thumb"], a)) & (a < H["thumb"][4]) & (y < H["part"][1][0])] = 0; g = np.full(len(q), 9.); hand = a > A["cuff"] - .03
    for i, name in enumerate(FINGERS):
        f = np.nonzero(hand & (who == i))[0]; s, c = np.array(rig["fingerLines"][name]["s"]), np.array(rig["fingerLines"][name]["c"]); d = c[1:] - c[:-1]; L = (d * d).sum(1); u = np.clip(((q[f][:, None] - c[None, :-1]) * d).sum(2) / L, 0, 1); near = np.linalg.norm(q[f][:, None] - (c[:-1] + u[..., None] * d), axis=2).argmin(1); g[f] = s[near] + u[np.arange(len(near)), near] * np.sqrt(L[near])
    return who, g


def finger_joints(mid, body):
    """three joints on the middle line of every finger, and its tip"""
    J, L, A, H = {}, {}, ARM[body], HAND[body]; S = np.array([A["x"], A["y"], A["z"]])
    for name, (s, c) in mid.items():
        along = (c - S) @ arm_axis(1); end = float(np.interp(-(H["knuckle"] - .010), -along, s)) if name != "Thumb" else float(np.interp(-(H["web"] - .022), -along, s)); at = lambda x: np.array([np.interp(x, s, c[:, k]) for k in range(3)]); J[name] = [at(end), at(end * .60), at(end * .32), at(0)]; L[name] = end
    return J, L


def build(body, v, t):
    A, G, M = ARM[body], LEG[body], MID[body]; who, g, mid, q, a = fingers(v, t, body); J, L = finger_joints(mid, body); B = []
    add = lambda n, parent, head: B.append(dict(name=n, parent=parent, head=[round(float(x), 5) for x in head]))
    y = M["y"]; add("root", None, (0, 0, 0)); add("hips", "root", (0, y, M["hips"])); prev = "hips"
    for n in ("spine", "chest", "upperChest"): add(n, prev, (0, y, M[n])); prev = n
    chin = CHIN[body]; add("ribs", "upperChest", (0, y - .08, M["shoulder"] - .075)); add("neck", "upperChest", (0, y + .008, chin - .065)); add("head", "neck", (0, y + .012, chin - .022))
    for s, k in SIDES:
        S = np.array([k * A["x"], A["y"], A["z"]]); ax = arm_axis(k); m = np.array([k, 1, 1]); add(f"{s}Shoulder", "upperChest", (k * .03, A["y"], A["z"] + .012)); add(f"{s}UpperArm", f"{s}Shoulder", S); add(f"{s}LowerArm", f"{s}UpperArm", S + ax * A["elbow"])
        w = S + ax * A["wrist"]; w[1] = q[a < a.min() + .012][:, 1].mean(); add(f"{s}Hand", f"{s}LowerArm", w)
        for n in FINGERS:
            up = f"{s}Hand"
            for p, h in zip(PHALANX, J[n]): add(f"{s}{n}{p}", up, np.array(h) * m); up = f"{s}{n}{p}"
        add(f"{s}UpperLeg", "hips", np.array(G["hip"]) * m); add(f"{s}LowerLeg", f"{s}UpperLeg", np.array(G["knee"]) * m); add(f"{s}Foot", f"{s}LowerLeg", np.array(G["ankle"]) * m); add(f"{s}Toes", f"{s}Foot", np.array(G["ball"]) * m)
    by = {b["name"]: b for b in B}
    for n, (b, f) in HELP.items(): B.append(dict(name=n, parent=by[b]["parent"], head=by[b]["head"], helps=b, share=round(f, 4)))
    add("hair", "head", (0, y - .01, chin + .10)); add("skirt", "hips", (0, y, M["hips"] + .01))                                   # swing after the head and the hips (the player moves them)
    tips = {f"{s}{n}": [float(x) for x in np.array(J[n][3]) * np.array([k, 1, 1])] for s, k in SIDES for n in FINGERS}
    across = np.array(J["Little"][0]) - np.array(J["Index"][0]); across /= np.linalg.norm(across)
    return dict(body=body, chin=chin, bones=B, tips=tips, fingerLines={n: dict(s=np.round(x, 5).tolist(), c=np.round(c, 5).tolist()) for n, (x, c) in mid.items()}, fingerLength=L, across=[float(x) for x in across], arm=A, leg=G, mid=M), dict(p=q.astype(np.float32), who=who.astype(np.int8), g=g.astype(np.float32))


CHIN = {"erkek": 1.2884, "kiz": 1.1962}


# ------------------------------------------------------------------ weights from the place on the body
def arm_share(p, A):
    """how much a point follows the shoulder and the elbow of each arm (0..1), and its distance along the arm"""
    out = {}
    for side, s in SIDES:
        c = np.array([s * A["x"], A["y"], A["z"]]); w, e = np.zeros(len(p)), np.zeros(len(p)); al_ = (p - c) @ arm_axis(s)
        i = np.nonzero((p[:, 0] * s > .02) & (p[:, 2] < A["z"] + .16) & (p[:, 2] > A["z"] - .75))[0]; q = p[i]; dx, dz = (q[:, 0] - c[0]) * s, c[2] - q[:, 2]; r = np.hypot(dx, dz)
        al = np.degrees(np.arctan2(dx, dz)); far = sm((r - .05) / .16); lo, hi = -25 + 33 * far, 62 - 42 * far
        w[i] = sm((al - lo) / (hi - lo)) * sm((165 - al) / 80) * sm((r - .01) / .07); e[i] = sm((al_[i] - A["elbow"] + .05) / .10) * w[i]; out[side] = (w, e, al_)
    return out


def armpit(v, t, A, s):
    """The sleeve is followed from the cuff up along the cloth to where it comes free of the flank: every garment has its own armpit.
    -> (its distance from the shoulder along the arm, the points of the sleeve below it), or None for a cape or a poncho, where sleeve and trunk are one piece."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    _, k = np.unique(np.round(v * 2e4).astype(np.int64), axis=0, return_inverse=True); k = k.reshape(-1); q = k[t]; E = np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 0]]]); n = k.max() + 1; P = np.zeros((n, 3)); P[k] = v
    c = np.array([s * A["x"], A["y"], A["z"]]); ap = (P - c) @ arm_axis(s); out = np.linalg.norm(P - c - np.outer(ap, arm_axis(s)), axis=1); out[P[:, 0] * s < 0] = 9; dx, dz = (P[:, 0] - c[0]) * s, c[2] - P[:, 2]; flank = (np.degrees(np.arctan2(dx, dz)) < 5) & (np.hypot(dx, dz) > .17)
    end = (ap > A["elbow"] + .10) & (out < .09)
    if not end.any(): end = (ap > .13) & (out < .07)                              # short sleeves
    for pit in np.arange(.075, .215, .007):
        on = (ap > pit) & (out < .17); m = on[E].all(1); _, lab = connected_components(coo_matrix((np.ones(m.sum()), (E[m, 0], E[m, 1])), shape=(n, n)), False); ok = np.isin(lab, np.unique(lab[end & on])) & on
        if ok.any() and not (ok & flank).any(): return float(pit), ok[k]
    return None


def soften(v, t, w, on, rounds=22):
    """evens out a weight along the cloth, not through the air: sleeve and flank lie side by side but do not hear of each other"""
    from scipy.sparse import coo_matrix, diags
    _, k = np.unique(np.round(v * 2e4).astype(np.int64), axis=0, return_inverse=True); k = k.reshape(-1); n = k.max() + 1; q = k[t]; i, j = np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 0]]]).T; M = coo_matrix((np.ones(len(i) * 2), (np.r_[i, j], np.r_[j, i])), shape=(n, n)).tocsr(); M.data[:] = 1; M = diags(1 / np.maximum(np.asarray(M.sum(1)).ravel(), 1)) @ M
    x, free = np.zeros(n), np.zeros(n, bool); x[k] = w; free[k] = on
    for _ in range(rounds): x = np.where(free, .4 * x + .6 * (M @ x), x)
    return x[k]


def sleeves(v, t, A):
    """arm_share() for a real part, cloth or skin. By place alone the inside of a wide sleeve belongs to the flank it hangs next to, and tears open when the arm bends.
    So what belongs to the sleeve (armpit()) goes with the arm, what does not stays with the trunk."""
    share = arm_share(v, A)
    for side, s in SIDES:
        got = armpit(v, t, A, s)
        if got is None: continue
        pit, o = got; w, e, a = share[side]; w = np.where(o, np.maximum(w, sm((a - pit + .025) / .075)), np.where(a > pit, w * (1 - sm((a - pit) / .03)), w)); w = soften(v, t, w, (np.abs(a - pit) < .10) & (v[:, 0] * s > .03)); share[side] = (w, sm((a - A["elbow"] + .05) / .10) * w, a); print("KOL", side, "koltuk alti", round(pit, 3), "nokta", int(o.sum()))
    return share


def turn_share(x):
    """a point that makes the share x (0..1) of a turn, as weights of: the bone before the joint, the helpers with 1/3 and 2/3, the joint"""
    x = np.clip(x, 0, 1) * 3; return np.stack([np.clip(1 - np.abs(x - k), 0, 1) for k in range(4)], 1)


def weights(p, rig, kind, finger=None, share=None, bell=True):
    """(n, bones): how much each bone moves each point. kind: body | cloth | hair | head (hats, glasses). finger: (which, distance from the tip) or None.
    Every joint hands a point on: what the bone before it holds is divided between that bone, the helpers and the next bone."""
    p = np.asarray(p, float); names = [b["name"] for b in rig["bones"]]; col = {n: i for i, n in enumerate(names)}; n = len(p); W = np.zeros((n, len(names))); M, A, G, chin = rig["mid"], rig["arm"], rig["leg"], rig["chin"]; x, y, z = p.T
    up = lambda a, r: sm((z - a + r) / (2 * r))                                   # 0 below the joint, 1 above it

    def hand_on(src, dst, share, helped=False, only=None):
        have = W[:, col[src]].copy(); share = share if only is None else np.where(only, share, 0)
        if not helped: W[:, col[src]] = have * (1 - share); W[:, col[dst]] += have * share; return
        for b, v in zip((src, f"{dst}1", f"{dst}2", dst), turn_share(share).T): W[:, col[b]] = (0 if b == src else W[:, col[b]]) + have * v

    if kind in ("head", "hair"):
        W[:, col["upperChest"]] = 1; hand_on("upperChest", "head", .55 + .45 * sm((z - (chin - .15)) / .12))
        if kind == "hair": hand_on("head", "hair", .75 * np.clip((np.linalg.norm(p - np.array([0, M["y"] - .01, chin + .11]), axis=1) - .165) / .15, 0, 1))      # the farther from the skull, the more it swings
        return W
    share = share or arm_share(p, A); arm = np.maximum(share["left"][0], share["right"][0]); left = x > 0
    W[:, col["hips"]] = 1; free = 1 - arm; hand_on("hips", "spine", np.maximum(up(M["spine"], .05), arm)); hand_on("spine", "chest", np.maximum(up(M["chest"], .055), arm)); hand_on("chest", "upperChest", np.maximum(up(M["upperChest"], .055), arm))
    neck = up(chin - .070, .022) * free
    if kind == "body": hand_on("upperChest", "neck", neck); hand_on("neck", "head", np.maximum(up(chin - .032, .022), sm((z - (chin - .022)) / .015) * (y < M["y"] - .055)))
    else: hand_on("upperChest", "neck", .35 * neck)                              # a collar stays with the chest
    zc = M["shoulder"] - .075; hand_on("upperChest", "ribs", .8 * np.exp(-((z - zc) / .085) ** 2) * np.clip((M["y"] + .01 - y) / .08, 0, 1) * (np.abs(x) < .16) * free)
    for side, s in SIDES:
        me = left if s > 0 else ~left; w, e, a = share[side]; hand_on("upperChest", f"{side}Shoulder", np.maximum(.75 * sm((np.abs(x) - .035) / .07) * sm((z - (A["z"] - .13)) / .12), sm(w / .25)), only=me)
        hand_on(f"{side}Shoulder", f"{side}UpperArm", w, True, me); hand_on(f"{side}UpperArm", f"{side}LowerArm", e, True, me)
        if finger is None: continue
        who, g = finger; hand_on(f"{side}LowerArm", f"{side}Hand", sm((a - A["wrist"] + .012) / .024), only=me)
        for i, name in enumerate(FINGERS):
            before, on, r = f"{side}Hand", me & (who == i), .010 if name == "Thumb" else .007
            for q, f in zip(PHALANX, (1, .60, .32)): hand_on(before, f"{side}{name}{q}", sm((rig["fingerLength"][name] * f - g + r) / (2 * r)), only=on); before = f"{side}{name}{q}"
    leg = (1 - up(G["hip"][2] - .02, .075)) * free; hips = W[:, col["hips"]].copy(); done = W.copy()                                 # left and right meet in the middle
    for side, s in SIDES:
        # the bend of a leg lies below the knee: cloth above it would swing forward like a shelf
        W[:] = 0; W[:, col["hips"]] = hips * sm((x * s + .022) / .044); hand_on("hips", f"{side}UpperLeg", leg, True); hand_on(f"{side}UpperLeg", f"{side}LowerLeg", 1 - (up(G["knee"][2] - .062, .080) if kind == "cloth" else up(G["knee"][2] - .025, .060)), True)
        hand_on(f"{side}LowerLeg", f"{side}Foot", 1 - up(G["ankle"][2] - .005, .022)); hand_on(f"{side}Foot", f"{side}Toes", sm((G["ball"][1] - y + .015) / .03) * (z < .09)); done += W
    done[:, col["hips"]] -= hips; W = done
    if kind == "cloth" and bell:
        gap = (np.abs(x) < .02) & (z < G["hip"][2] - .13) & (z > G["knee"][2])
        if gap.sum() > 12:                                                       # cloth between the legs: a skirt, which swings from the waist as one bell
            low = z[gap].min(); s = .58 * sm((G["hip"][2] + .02 - z) / (G["hip"][2] - low)) * free * (z > low - .03); W *= (1 - s)[:, None]; W[:, col["skirt"]] += s
    np.put_along_axis(W, np.argsort(-W, 1)[:, 4:], 0, 1); return W / np.maximum(W.sum(1), 1e-9)[:, None]


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--body", required=True); ap.add_argument("--verts", required=True); ap.add_argument("--out", required=True); a = ap.parse_args(); z = np.load(a.verts)
    r, f = build(a.body, z["v"].astype(float), z["t"]); json.dump(r, open(f"{a.out}/iskelet_{a.body}.json", "w"), ensure_ascii=False, indent=0); np.savez_compressed(f"{a.out}/parmak_{a.body}.npz", **f)
    print("ISKELET", a.body, len(r["bones"]), "kemik", {k: round(v * 1e3) for k, v in r["fingerLength"].items()}, "mm", "avuc ekseni", np.round(r["across"], 2))
