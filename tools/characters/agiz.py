"""Open mouths for the portraits of those who talk: python3 agiz.py [--sheet OUT.png]   -> mobile/assets/cast/<id>_talk.webp
Works on the finished portrait: the lower lip goes down along the line between the lips, the chin gives way, the mouth is painted in between. Clear everywhere else, same box, no tint."""
import os, shutil, subprocess, sys, tempfile, numpy as np
from PIL import Image
from scipy import ndimage
H = os.path.dirname(os.path.abspath(__file__)); CAST = os.path.join(H, "..", "..", "mobile", "assets", "cast"); K = 4
# the line between the lips on the portrait: left corner, middle, right corner; how far it opens (dots)
MOUTHS = dict(e1=((180, 233), (205, 243), (230, 234), 8.5), p1=((184, 217), (207, 224.4), (231, 217), 8.0), p2=((155, 208), (180, 215.4), (206, 208.6), 7.5))
sm = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))


def talk(i):
    t = tempfile.mkdtemp(); subprocess.run(["dwebp", "-quiet", f"{CAST}/{i}.webp", "-o", f"{t}/a.png"], check=True); base = Image.open(f"{t}/a.png").convert("RGBA"); w, h = base.size; (ax, ay), (mx, my), (bx, by), deep = MOUTHS[i]; x0, x1, y0, y1 = int(ax - 14), int(bx + 14), int(my - 26), int(my + 40); im = np.asarray(base.crop((x0, y0, x1, y1)).resize(((x1 - x0) * K, (y1 - y0) * K), Image.LANCZOS)).astype(np.float32); y, x = np.mgrid[:im.shape[0], :im.shape[1]] / K + .5 / K; x += x0; y += y0
    line = np.polyval(np.polyfit([ax, mx, bx], [ay, my, by], 2), x); u = (x - mx) / np.where(x < mx, mx - ax, bx - mx) / .80; open_ = deep * np.clip(1 - u * u, 0, 1) ** .55; s = y - line; R = 23.
    src = np.where(s > 0, s - open_, s)                                           # what was s dots under the line lies lower now, the further away the less
    for _ in range(30): src = np.where(s > 0, s - open_ * np.clip(1 - np.maximum(src, 0) / R, 0, 1) ** 2, s)
    lip = np.where(s > 0, np.maximum(src, 0), s); at = [(line + lip - y0) * K - .5, (x - x0) * K - .5]; new = np.stack([ndimage.map_coordinates(im[..., c], at, order=1, mode="nearest") for c in range(4)], -1); v = np.where(open_ > .3, s / np.maximum(open_, .3), 9); hole = sm((s + .15) / .5) * sm((open_ - s) / .7) * (open_ > .3)
    teeth = sm((.42 - v) / .10) * sm((.92 - np.abs(u)) / .15); tongue = sm((v - .62 + .25 * u * u) / .22) * sm((.72 - np.abs(u)) / .3); c = np.array([44, 14, 15.])[None, None] * np.ones(new.shape[:2] + (1,)); c = c * (1 - tongue[..., None]) + np.array([158, 74, 68.]) * tongue[..., None]; c = c * (1 - teeth[..., None]) + np.array([240, 233, 222.]) * (.80 + .20 * sm(v / .25))[..., None] * teeth[..., None]; new[..., :3] = new[..., :3] * (1 - hole[..., None]) + c * hole[..., None]
    out = np.asarray(Image.fromarray(np.clip(new, 0, 255).astype(np.uint8)).resize((x1 - x0, y1 - y0), Image.BOX)).astype(np.float32); old = np.asarray(base.crop((x0, y0, x1, y1))).astype(np.float32); d = np.abs(out - old).max(-1); a = ndimage.gaussian_filter(ndimage.binary_opening(ndimage.binary_closing(d > 7, iterations=2)).astype(np.float32), .6); a = np.clip(a * 1.5, 0, 1); yy, xx = np.mgrid[y0:y1, x0:x1]
    mic = (old[..., :3].max(-1) < 78) & (yy > my + 5) & (xx > mx + 12); a *= 1 - ndimage.gaussian_filter(ndimage.binary_dilation(mic, iterations=2).astype(np.float32), .5) if i == "e1" else 1; full = np.zeros((h, w, 4), np.uint8); full[y0:y1, x0:x1, :3] = out[..., :3]; full[y0:y1, x0:x1, 3] = a * old[..., 3]; full[full[..., 3] < 6] = 0
    Image.fromarray(full).save(f"{t}/b.png"); subprocess.run(["cwebp", "-quiet", "-q", "76", "-alpha_q", "50", "-m", "6", f"{t}/b.png", "-o", f"{t}/b.webp"], check=True); to = f"{CAST}/{i}_talk.webp"; near = f"{CAST}/../.{i}_talk.tmp"; shutil.copy(f"{t}/b.webp", near); os.replace(near, to); print(i, os.path.getsize(to), "bayt"); subprocess.run(["dwebp", "-quiet", to, "-o", f"{t}/c.png"], check=True); return Image.alpha_composite(base, Image.open(f"{t}/c.png").convert("RGBA")), base


if __name__ == "__main__":
    r = {i: talk(i) for i in MOUTHS}
    if "--sheet" in sys.argv:
        S = Image.new("RGB", (6 * 300, 330), "#445"); [S.paste(q.crop((MOUTHS[i][1][0] - 75, 115, MOUTHS[i][1][0] + 75, 280)).resize((300, 330), Image.LANCZOS), ((2 * k + j) * 300, 0), q.crop((MOUTHS[i][1][0] - 75, 115, MOUTHS[i][1][0] + 75, 280)).resize((300, 330), Image.LANCZOS)) for k, i in enumerate(r) for j, q in enumerate(r[i][::-1])]; S.save(sys.argv[sys.argv.index("--sheet") + 1])
