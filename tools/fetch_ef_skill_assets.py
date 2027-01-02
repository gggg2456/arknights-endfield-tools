# -*- coding: utf-8 -*-
"""Fetch Endfield skill icons from fz.wiki and regenerate normal-attack demo WebP from official 角色演示 videos."""
from PIL import Image
import json, os, re, subprocess, time
import urllib.request, urllib.parse, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"
FF = r"D:\dsh-drawai\ffmpeg\win32-x64\ffmpeg.exe"
icondir = ROOT / "images/ef-skill-icons"
icondir.mkdir(parents=True, exist_ok=True)
webpdir = ROOT / "images/op-skill-webp"
webpdir.mkdir(parents=True, exist_ok=True)
tmpdir = ROOT / "reference/ef-tmp"
tmpdir.mkdir(parents=True, exist_ok=True)

def get(u, referer="https://www.fz.wiki/", timeout=30):
    r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA, "Referer": referer}), timeout=timeout)
    return r.read()

def safe(n):
    return n.replace(" ", "_").replace("/", "_")

# ---------- 1) icons ----------
skfile = ROOT / "endfield-skills-data.js"
sktext = skfile.read_text(encoding="utf-8")
D = json.loads(sktext[sktext.index("=") + 1:].strip().rstrip(";"))
chars = D["chars"]
icon_cache = {}
def fetch_icon(url, key):
    if key not in icon_cache:
        p = tmpdir / ("ic_" + key + ".png")
        if not p.exists():
            p.write_bytes(get(url))
        icon_cache[key] = p
    return icon_cache[key]

def walk_skill_items(n, out):
    if isinstance(n, dict):
        if str(n.get("itemType", "")).startswith("endfieldCardCharacterSkills"):
            d = n.get("data") or {}
            if d.get("name"):
                out.append(d)
        for v in n.values(): walk_skill_items(v, out)
    elif isinstance(n, list):
        for v in n: walk_skill_items(v, out)

for name, skills in chars.items():
    if name in ("女管理员", "男管理员"):
        continue
    try:
        u = "https://api.fz.wiki/api/v1/articles/by-title?ns=0&title=" + urllib.parse.quote("干员/" + name) + "&withRevision=1"
        b = get(u)
        j = json.loads(b.decode("utf-8"))
        c = (j.get("revision") or {}).get("contentJson") or {}
        items = []
        walk_skill_items(c, items)
        by_name = {d.get("name"): d for d in items}
        okn = 0
        for i, sk in enumerate(skills):
            d = by_name.get(sk.get("name"))
            if not d and i < len(items): d = items[i]
            if not d:
                print("SKIP", name, sk.get("name"), flush=True); continue
            ic = d.get("icon") or {}
            plate, gly = ic.get("plate"), ic.get("glyph")
            if not (plate and gly and plate.get("url") and gly.get("url")):
                continue
            try:
                pp = fetch_icon(plate["url"], "p" + re.sub(r"[^0-9a-zA-z]", "", plate["url"])[-16:])
                gp = fetch_icon(gly["url"], "g" + re.sub(r"[^0-9a-zA-z]", "", gly["url"])[-16:])
                canvas = Image.new("RGBA", (72, 72), (0, 0, 0, 0))
                # plate
                px, py = round(plate.get("x", 0) * 72), round(plate.get("y", 0) * 72)
                pw, ph = round(plate.get("w", 1) * 72), round(plate.get("h", 1) * 72)
                pl = Image.open(pp).convert("RGBA").resize((max(1, pw), max(1, ph)))
                canvas.paste(pl, (px, py), pl)
                gx, gy = round(gly.get("x", 0) * 72), round(gly.get("y", 0) * 72)
                gw, gh = round(gly.get("w", 1) * 72), round(gly.get("h", 1) * 72)
                gl = Image.open(gp).convert("RGBA").resize((max(1, gw), max(1, gh)))
                canvas.paste(gl, (gx, gy), gl)
                outf = icondir / ("ef_%s_%d.png" % (safe(name), i))
                canvas.save(outf, format="PNG")
                sk["icon"] = "images/ef-skill-icons/" + outf.name
                okn += 1
            except Exception as e:
                print("IC ERR", name, sk.get("name"), str(e)[:70], flush=True)
        print("ICON", name, okn, "/", len(skills), flush=True)
    except Exception as e:
        print("PAGE ERR", name, str(e)[:80], flush=True)
    time.sleep(0.2)

skfile.write_text("window.__EF_SKILLS__ = " + json.dumps(D, ensure_ascii=False) + ";\n", encoding="utf-8")
print("ICONS DONE", flush=True)

# ---------- 2) normal attack webp ----------
vidtext = (ROOT / "endfield-videos-data.js").read_text(encoding="utf-8")
VID = json.loads(vidtext[vidtext.index("=") + 1:].strip().rstrip(";"))["items"]
demo_file = ROOT / "operator-demo-videos.js"
dtext = demo_file.read_text(encoding="utf-8")
DD = json.loads(dtext[dtext.index("=") + 1:].strip().rstrip(";"))
for op, entry in DD["endfield"].items():
    cand = [x for x in VID if (x.get("name") or "").startswith(op) and ("角色演示" in (x.get("name") or ""))]
    if not cand:
        gifs = entry.get("skillGifs") or []
        if gifs: gifs[0] = ""
        print("NA", op, "no role demo", flush=True); continue
    cand.sort(key=lambda x: x.get("name"))
    v = cand[0]
    wname = "endfield_%s_1.webp" % safe(op)
    outw = webpdir / wname
    if not outw.exists():
        try:
            wb = get(v["video"], referer="https://www.fz.wiki/", timeout=50)
            inp = tmpdir / (safe(op) + ".webm")
            inp.write_bytes(wb)
            fdir = tmpdir / ("f_" + safe(op))
            if fdir.exists():
                for f in os.listdir(str(fdir)): os.remove(os.path.join(str(fdir), f))
            else:
                fdir.mkdir(parents=True, exist_ok=True)
            args = [FF, "-y", "-t", "3.2", "-i", str(inp), "-vf", "fps=8", str(fdir / "f_%03d.png")]
            r = subprocess.run(args, capture_output=True, timeout=60)
            frames = sorted(os.listdir(str(fdir)))
            if not frames:
                print("NOF", op, str(r.stder)[:80] if hasattr(r, "stder") else "", flush=True); continue
            ims = []
            for fn in frames[:18]:
                im = Image.open(os.path.join(str(fdir), fn)).convert("RGBA")
                w, h = im.size
                ims.append(im.resize((420, round(420 * h / w))))
            ims[0].save(outw, format="WEBP", save_all=True, append_images=ims[1:], duration=[125] * len(ims), loop=0, quality=76, method=4)
            print("NA WEBP", op, len(ims), v.get("name"), flush=True)
        except Exception as e:
            print("NA ERR", op, str(e)[:80], flush=True)
            continue
    gifs = entry.get("skillGifs") or []
    while len(gifs) < 4: gifs.append("")
    gifs[0] = "images/op-skill-webp/" + wname
    entry["skillGifs"] = gifs

demo_file.write_text("window.__OPERATOR_DEMOS__ = " + json.dumps(DD, ensure_ascii=False) + ";\n", encoding="utf-8")
print("ALL DONE", flush=True)
