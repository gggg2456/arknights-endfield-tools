# -*- coding: utf-8 -*-
"""Convert official Arknights operator reveal GIFs (extra set) to clear animated WebP."""
from PIL import Image
import json
import urllib.request
import time
import pathlib
import os

ROOT = pathlib.Path(__file__).resolve().parent.parent
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

saved = json.loads((ROOT / "reference/ark-opus-gifs-extra.json").read_text(encoding="utf-8"))
outdir = ROOT / "images/op-skill-webp"
tmp = ROOT / "reference/ark-gifs-raw"
outdir.mkdir(parents=True, exist_ok=True)
tmp.mkdir(parents=True, exist_ok=True)

mapping = {}
total = 0
converted = 0
failed = []
for name, x in saved.items():
    gifs = x.get("gifs") or []
    if not gifs:
        continue
    safe = name.replace(" ", "_").replace("/", "_")
    loc = []
    for i, u in enumerate(gifs):
        fn = "arknights_%s_%d.webp" % (safe, i + 1)
        op = outdir / fn
        if not op.exists():
            raw = tmp / "_tmp.gif"
            ok = False
            for att in range(6):
                try:
                    req = urllib.request.Request(u, headers={"User-Agent": UA, "Referer": "https://www.bilibili.com/"})
                    b = urllib.request.urlopen(req, timeout=40).read()
                    raw.write_bytes(b)
                    ok = True
                    break
                except Exception as e:
                    print("RETRY", fn, str(e)[:50], flush=True)
                    time.sleep(2)
            if not ok:
                print("FAIL", fn, flush=True)
                failed.append(fn)
                continue
            try:
                im = Image.open(raw)
                n = getattr(im, "n_frames", 1)
                w, h = im.size
                ww = 460
                nfr = 24
                step = max(1, n // nfr)
                frames = []
                durs = []
                for k in range(0, n, step):
                    im.seek(k)
                    frames.append(im.convert("RGBA").resize((ww, round(ww * h / w))))
                    durs.append(im.info.get("duration", 60) * step)
                im.close()
                frames[0].save(op, format="WEBP", save_all=True, append_images=frames[1:], duration=durs, loop=0, quality=78, method=4)
                frames[0].close()
                try:
                    os.remove(raw)
                except Exception:
                    pass
                converted += 1
            except Exception as e:
                print("CONV ERR", fn, str(e)[:80], flush=True)
                failed.append(fn)
                continue
        loc.append("images/op-skill-webp/" + fn)
        total += op.stat().st_size if op.exists() else 0
    mapping[name] = loc
    print(name, len(loc), flush=True)

# merge into existing map
mpath = ROOT / "reference/ark-webp-map.json"
old = json.loads(mpath.read_text(encoding="utf-8")) if mpath.exists() else {}
old.update(mapping)
mpath.write_text(json.dumps(old, ensure_ascii=False), encoding="utf-8")
print("DONE extra", converted, "operators", len(mapping), "files", sum(len(v) for v in mapping.values()), "MB", round(total / 1048576, 1), "failed", failed, "total map", len(old), flush=True)
