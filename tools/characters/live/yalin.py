"""Light people for the live scenes: python3 yalin.py KEEPDIR kes|doku [names]
  kes    reads the full parts (../parca), writes KEEPDIR/<part>_tam.npz for yalin_blender.py, which makes them light and unfolds them again
  doku   takes over colours, folds, bones and expressions and writes ../../../mobile/assets/people/<part>.bin
The full parts have 20 000 triangles each and pictures of 1024; one person here has 14 000 altogether."""
import glob, json, os, sys, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.join(H, "..", "scripts")]
import parca, part_pack as pp, rig
from oku import read
from hava import sm, unit
P = os.path.join(H, "..", "parca"); BODIES = ("erkek", "kiz"); HAIRS = "kivircik topuz dalgali kakullu_topuz kut yan_ayrik".split()
TRIS = dict(tulum=5600, sunucu=5200, ceket=5380, varsity=5800, sac=3400, sapka=1300, kulaklik=650, govde=4100)
zup = lambda q: np.stack([q[:, 0], -q[:, 2], q[:, 1]], 1); met = lambda a: zup(a / 32767 * pp.SCALE)


def skin_region(b):
    """of the bare body only what clothes ever leave open: the head, the neck a little way down, the hands from inside the cuff"""
    h, a, _ = read(f"{P}/govde_{b}.bin", False); v = met(a["P"]); t = a["I"].astype(int); c = v[t].mean(1); r = h["bones"]; A = r["arm"]; q = np.abs(c * [1, 0, 0]) + c * [0, 1, 1]; o = np.array([A["x"], A["y"], A["z"]]); al = (q - o) @ rig.arm_axis(1); far = np.linalg.norm(q - o - al[:, None] * rig.arm_axis(1), axis=1); hand = (al > A["cuff"] - .024) & (far < .15) & (q[:, 0] > .12) & (q[:, 2] > r["leg"]["hip"][2] - .28); nz = next(x for x in r["bones"] if x["name"] == "neck")["head"][2]; open_ = np.zeros(len(t), bool)
    for g in ("ceket", "varsity"): open_ |= read(f"{P}/kiyafet_{g}_{b}.bin", False)[1]["B"].ravel() == 1
    nb, hb = (np.array(next(x for x in r["bones"] if x["name"] == n)["head"]) for n in ("neck", "head")); far_ = np.hypot(c[:, 0], c[:, 1] - np.interp(c[:, 2], [nb[2], hb[2]], [nb[1], hb[1]])); ring = far_[np.abs(c[:, 2] - nz - .045) < .008]; wide = 1.10 * np.percentile(ring, 90); print("BOYUN", b, "yaricap", round(float(wide), 3)); neck = (c[:, 2] > nz - .012) & (far_ < wide) | (c[:, 2] > nz + .055)      # not the shoulders: under a jacket they would come through
    neck &= (far_ < wide) | (c[:, 2] > hb[2]); chest = open_ & (c[:, 2] > nz - .14) & (np.abs(c[:, 0]) < .075) & ~hand; return v, t, hand, neck, chest & ~neck


def kes(keep, only):
    os.makedirs(keep, exist_ok=True); need = set(json.load(open(f"{keep}/gerek.json"))); ok = lambda n: n in need and (not only or any(o in n for o in only)); put = lambda n, **k: np.savez(f"{keep}/{n}_tam.npz", **{q: np.asarray(x) for q, x in k.items()})
    for b in BODIES:
        if ok(f"govde_{b}"):
            v, t, hand, neck, chest = skin_region(b); on = hand | neck | chest; import body_face; L = body_face.landmarks(b); a, e = body_face.place(v, L); near = np.minimum(np.hypot(a, e), 9); M = L["mouth"]; m = np.hypot((v[:, 0]) / (M["rx"] * 1.25), (v[:, 2] - M["c"][2]) / (.16 * L["U"])); front = v[:, 1] < M["c"][1] + .05; fine = np.maximum(sm((2.3 - near) / .9), sm((1.6 - m) / .6) * front); face = sm((M["c"][1] + .075 - v[:, 1]) / .03) * (v[:, 2] > L["chin"] - .02); keep_w = np.clip(np.maximum(fine, .45 * face), 0, 1); put(f"govde_{b}", v=v, t=t[on], w=keep_w, tris=TRIS["govde"], kind="skin")
        for g in ("tulum", "ceket", "varsity", "sunucu"):
            if ok(f"kiyafet_{g}_{b}"): _, a, _ = read(f"{P}/kiyafet_{g}_{b}.bin", False); v = met(a["P"]); w = np.zeros(len(v)); r = read(f"{P}/govde_{b}.bin", False)[0]["bones"]; up = sm((v[:, 2] - r["leg"]["hip"][2]) / .15); q = np.abs(v * [1, 0, 0]) + v * [0, 1, 1]; near = lambda n, reach: 1 - sm((np.linalg.norm(q - np.array(next(x for x in r["bones"] if x["name"] == n)["head"]), axis=1) - reach) / .05); joint = np.maximum(near("leftLowerLeg", .085), .8 * near("leftLowerArm", .055)); put(f"kiyafet_{g}_{b}", v=v, t=a["I"].astype(int), w=np.maximum(.35 * up, .85 * joint),      # knees and elbows bend: there a coarse cloth would show corners
                tris=TRIS[g], kind="cloth")
        for n in HAIRS:
            if ok(f"sac_{n}_{b}"): _, a, _ = read(f"{P}/sac_{n}_{b}.bin", False); put(f"sac_{n}_{b}", v=met(a["P"]), t=a["I"].astype(int), w=np.zeros(len(a["P"])), tris=TRIS["sac"], kind="hair")
            for x in ("sapka", "kulaklik"):
                if ok(f"aks_{x}_{n}_{b}"): _, a, _ = read(f"{P}/aks_{x}_{n}_{b}.bin", False); put(f"aks_{x}_{n}_{b}", v=met(a["AP"]), t=a["AI"].astype(int), w=np.zeros(len(a["AP"])), tris=TRIS[x], kind="cap" if x == "sapka" else "thing"); put(f"sac_{x}_{n}_{b}", v=met(a["P"]), t=a["I"].astype(int), w=np.zeros(len(a["P"])), tris=1950 if x == "sapka" else 2640, kind="hair")
        for f in need:
            if "gozlu" in f and f"_{b}_" in f and ok(f): _, a, _ = read(f"{P}/{f}.bin", False); t = a["AI"].astype(int); clear = (a["AC"][:, 3] < 254)[t].all(1); put(f, v=met(a["AP"]), t=t[~clear], w=np.zeros(len(a["AP"])), tris=400, kind="thing")
    print(len(glob.glob(f"{keep}/*_tam.npz")), "parca")


if __name__ == "__main__":
    what, keep, *only = sys.argv[1:] if len(sys.argv) > 2 else ("", "")
    if what == "kes": kes(keep, only)
    if what == "doku": import yalin_doku; yalin_doku.main(keep, only)
