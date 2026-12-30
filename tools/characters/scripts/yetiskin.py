"""Grown-up faces: python3 yetiskin.py KAYNAK_PARCA [--only yuz sakal gozluk ten]

The heads were made young. Every face type gets the same change on top of its own (smaller eyes, a longer lower face, a firmer jaw, less cheek, a stronger nose), so that the types stay what they are but read as 20 and older. Written into ../parca/:
  yuz_<face>_<body>              as before, with the change
  sakal_<body>                   where a beard grows: one number per point of the body (B), and the upper lip by itself (M); the player draws stubble or a beard from it
  aks_<glasses>_<body>_<face>    glasses follow the changed face
  ten_<body>_<skin>_<brow>, goz_<body>_<eye>   skin and eyes apart: the source has one file for every pair"""
import glob, os, sys, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H]
import body_face, face_types, face_warp, parca, part_pack as pp
from oku import read

GROWN = dict(kiz=dict(eye=-.235, eyeh=-.14, length=.080, chin=.02, jaw=.022, cheek=-.055, puff=-.036, nose=.17, nosep=.03, mouthw=.13, lips=.22, browth=.04, temple=-.025, crown=-.02), erkek=dict(eye=-.075, eyeh=-.09, length=.055, chin=.03, jaw=.030, square=.10, cheek=-.02, puff=-.012, nose=.07, nosep=.03, brow=-.012, mouthw=.05))
FACES = parca.FACES; old = face_types.params


def grown(ty, target):
    p = dict(old(ty, target))
    for k, v in GROWN[target].items(): p[k] = p.get(k, 0) + v * (.7 if ty in ("genc",) else .55 if ty == "olgun" and k in ("eye", "length", "nose", "mouthw", "square") else 1)
    if ty == "genc": p["eye"] = p.get("eye", 0) - .07; p["length"] = p.get("length", 0) + .05
    return p


def beard(b):
    """by the place on the bare head: under the nose, round the mouth, jaw and chin, up to the ears; ends softly on the throat"""
    s = np.load(f"{parca.LIGHT}/govde_{b}_sira.npz"); v = parca.light(f"govde_{b}")["v"][s["o"]].astype(float); L = body_face.landmarks(b); U = L["U"]; M = L["mouth"]; c, rx = M["c"], M["rx"]; sm = face_warp.sm; x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; ear = L["ears"]["r"]["a"]; az = np.degrees(np.arctan2(x, -(y - L["cy"]))); corner = np.degrees(np.arctan2(rx * 1.15, -(c[1] - L["cy"]))); side = np.degrees(np.arctan2(ear[0], -(ear[1] - .012 - L["cy"])))
    top = np.interp(az, [0, corner * .5, corner, corner * 1.5, side * .72, side * .90, side * .98], np.array([c[2] + .20 * U, c[2] + .19 * U, c[2] + .06 * U, c[2] - .10 * U, c[2] + .02 * U, ear[2] - .10 * U, ear[2] + .20 * U])); throat = L["chin"] - np.interp(az, [0, 40, 80], [.10, .02, -.03]) * U; w = sm((top - z) / (.075 * U) + .5) * sm((z - throat) / (.14 * U)) * sm((side * 1.0 - az) / 7)
    lip = np.hypot((v[:, 0]) / (rx * .98), (z - c[2]) / (.105 * U)); near = y < c[1] + .035; w = w * np.where(near, sm((lip - .90) / .28), 1); under = np.exp(-(x / (rx * .75)) ** 4) * np.exp(-((z - c[2] + .16 * U) / (.05 * U)) ** 2); w = w * (1 - .0 * under); m = sm((z - c[2] - .0 * U) / (.05 * U)) * w * (x < rx * 1.5); 
    # a shaved head: above the forehead, back at the temples, a sideburn in front of the ear, round the ear and down to the neck
    e = L["eye"]; behind = np.interp(az, [0, 18, 36, 50, side * .80, side * .93, side * 1.04, side * 1.18, 180], np.array([.80, .79, .85, .70, .40, -.02, .10, -.42, -.62]) * U + e); h = sm((z - behind) / (.07 * U) + .5); ears = np.zeros(len(v), bool)
    for q in L["ears"].values(): ears |= (np.sign(v[:, 0]) == np.sign(q["a"][0])) & (x > abs(q["a"][0]) + .004) & (np.abs(y - q["my"]) < q["ry"] * 1.5) & (np.abs(z - q["a"][2]) < q["rz"] * 1.25)
    h = np.where(ears, 0, h); return tuple(np.round(q * 255).astype(np.uint8) for q in (w, m, h))


def main():
    src = sys.argv[1]; what = sys.argv[3:] if "--only" in sys.argv else ["yuz", "sakal", "gozluk", "ten"]
    for b in ("erkek", "kiz"):
        L = body_face.landmarks(b)
        if "yuz" in what: face_types.params = grown; [parca.yuz(b, f) for f in FACES]
        if "sakal" in what: w, m, h = beard(b); parca.save(f"sakal_{b}", dict(B=w, M=m, H=h), kind="beard")
        if "gozluk" in what:
            for g in ("kare_gozluk", "yuvarlak_gozluk", "gunes_gozlugu"):
                for f in FACES:
                    h, A, pic = read(f"{src}/aks_{g}_{b}_{f}.bin", False); p = A["AP"] / 32767 * pp.SCALE; q = np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1); base = q.copy()
                    for _ in range(6): base = q - (face_warp.warp(base, L, old(f, b)) - base)
                    n = q + (face_warp.warp(base, L, grown(f, b)) - face_warp.warp(base, L, old(f, b))); T = dict(P=np.int16, N=np.int8, J=np.uint8, W=np.uint8, U=np.uint16, C=np.uint8, M=np.uint8); A = {k: (x.astype(np.uint16) if k == "AI" else x.astype(T[k[-1]])) for k, x in A.items()}; A["AP"] = parca.Q(n); head = {k: x for k, x in h.items() if k not in ("a", "i")}; parca.save(f"aks_{g}_{b}_{f}", A, pic, **head)
        if "ten" in what:
            for skin in [f"skin_{i:02d}" for i in range(1, 11)]:
                for brow in ("siyah", "koyu_kahve", "kestane", "sari", "kizil"):
                    f = f"{src}/ten_{b}_{skin}_kahve_{brow}.bin"
                    if os.path.exists(f): h, _, pic = read(f, False); parca.save(f"ten_{b}_{skin}_{brow}", {}, dict(map=pic["map"]), **{k: x for k, x in h.items() if k not in ("a", "i")})
            for eye in ("kahve", "ela", "yesil", "mavi", "gri"): h, _, pic = read(f"{src}/ten_{b}_skin_03_{eye}_siyah.bin", False); parca.save(f"goz_{b}_{eye}", {}, dict(eyes=pic["eyes"]), kind="eyes", eye=h["eye"])


if __name__ == "__main__": main()
