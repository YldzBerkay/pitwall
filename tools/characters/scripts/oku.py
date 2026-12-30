"""Reads a part file back: header, numbers, pictures (the other way round of parca.save)."""
import gzip, io, json, struct, numpy as np
from PIL import Image


def read(path, pictures=True):
    z = gzip.decompress(open(path, "rb").read()); n = struct.unpack("<I", z[:4])[0]; h = json.loads(z[4:4 + n]); d = z[4 + n:]; A = {}
    for k, a in h["a"].items():
        w, m, o, c = int(a["t"][1]), a["n"], a["o"], []
        for i in range(a["k"]): b = np.frombuffer(d, np.uint8, m * w, o + i * m * w).reshape(w, m).T.copy().view(f"<u{w}").ravel().astype(np.int64); c.append(np.cumsum((b >> 1) ^ -(b & 1)))
        x = np.stack(c, 1) % (1 << 8 * w); A[k] = np.where(x >= 1 << (8 * w - 1), x - (1 << 8 * w), x) if a["t"][0] == "i" else x
    raw = {k: d[i["o"]:i["o"] + i["n"]] for k, i in h["i"].items()}; return h, A, {k: np.asarray(Image.open(io.BytesIO(x)).convert("RGB")) for k, x in raw.items()} if pictures else raw
