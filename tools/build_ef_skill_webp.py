# -*- coding: utf-8 -*-
"""Rebuild Endfield per-skill demo WebP (smooth, correct type mapping) from official fz.wiki demo videos."""
from PIL import Image
import json, os, subprocess, pathlib, urllib.request, time

ROOT = pathlib.Path(__file__).resolve().parent.parent
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"
FF = r"D:\dsh-drawai\ffmpeg\win32-x64\ffmpeg.exe"
tmp = ROOT / "reference/ef-tmp2"
out = ROOT / "images/ef-skill-webp"
tmp.mkdir(parents=True, exist_ok=True)
out.mkdir(parents=True, exist_ok=True)


def safe(n):
    return n.replace(" ", "_").replace("/", "_")


def get(u, timeout=60):
    return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA, "Referer": "https://www.fz.wiki/"}), timeout=timeout).read()


def webm_to_webp(url, dest, seconds=2.6, fps=9, width=420):
    tag = safe(dest.stem)
    inp = tmp / (tag + ".webm")
    if not inp.exists():
        inp.write_bytes(get(url))
    fdir = tmp / ("f_" + tag)
    if fdir.exists():
        for f in os.listdir(str(fdir)):
            os.remove(os.path.join(str(fdir), f))
    else:
        fdir.mkdir(parents=True, exist_ok=True)
    subprocess.run([FF, "-y", "-t", str(seconds), "-i", str(inp), "-vf", "fps=%d" % fps, str(fdir / "f_%03d.png")],
                   capture_output=True, timeout=120)
    frames = sorted(os.listdir(str(fdir)))
    if not frames:
        raise RuntimeError("no frames")
    ims = []
    for fn in frames[:int(seconds * fps) + 2]:
        im = Image.open(os.path.join(str(fdir), fn)).convert("RGBA")
        w, h = im.size
        ims.append(im.resize((width, round(width * h / w))))
    ims[0].save(dest, format="WEBP", save_all=True, append_images=ims[1:], duration=[round(1000 / fps)] * len(ims), loop=0, quality=76, method=4)
    return len(ims)


V = json.loads((ROOT / "endfield-videos-data.js").read_text(encoding="utf-8").split("=", 1)[1].strip().rstrip(";"))["items"]
SK = json.loads((ROOT / "endfield-skills-data.js").read_text(encoding="utf-8").split("=", 1)[1].strip().rstrip(";"))["chars"]
DEMO_PATH = ROOT / "operator-demo-videos.js"
D = json.loads(DEMO_PATH.read_text(encoding="utf-8").split("=", 1)[1].strip().rstrip(";"))

TYPE_KEY = {"普通攻击": "attack", "战技": "skill", "连携技": "combo", "终结技": "ult"}
KEYWORD = {"战技": "的战技", "连携技": "的连携技", "终结技": "的终结技"}

report = {}
for op, skills in SK.items():
    entry = D["endfield"].setdefault(op, {"bvid": "", "title": "官方演示 · " + op, "author": "明日方舟终末地", "duration": "", "pic": "", "skillGifs": []})
    by_type = {}
    # type-specific videos
    for typ, kw in KEYWORD.items():
        cand = [x for x in V if (x.get("name") or "").startswith(op) and kw in (x.get("name") or "")]
        cand.sort(key=lambda x: x.get("name") or "")
        files = []
        for i, v in enumerate(cand[:2]):
            dest = out / ("ef_%s_%s_%d.webp" % (safe(op), TYPE_KEY[typ], i + 1))
            try:
                if not dest.exists():
                    webm_to_webp(v["video"], dest)
                files.append("images/ef-skill-webp/" + dest.name)
            except Exception as e:
                print("ERR", op, typ, str(e)[:60], flush=True)
        if files:
            by_type[typ] = files
    # normal attack: named 普通攻击 videos (generic) else first 角色演示 clip
    na = [x for x in V if (x.get("name") or "").startswith(op) and "普攻" in (x.get("name") or "")]
    if not na:
        na = [x for x in V if (x.get("name") or "").startswith(op) and "角色演示" in (x.get("name") or "")][:1]
    nafiles = []
    for i, v in enumerate(na[:1]):
        dest = out / ("ef_%s_attack_%d.webp" % (safe(op), i + 1))
        try:
            if not dest.exists():
                webm_to_webp(v["video"], dest)
            nafiles.append("images/ef-skill-webp/" + dest.name)
        except Exception as e:
            print("ERR", op, "普攻", str(e)[:60], flush=True)
    if nafiles:
        by_type["普通攻击"] = nafiles
    # showcase gallery from 角色演示
    showcase = []
    role = [x for x in V if (x.get("name") or "").startswith(op) and "角色演示" in (x.get("name") or "")]
    role.sort(key=lambda x: x.get("name") or "")
    for i, v in enumerate(role[:4]):
        dest = out / ("ef_%s_show_%d.webp" % (safe(op), i + 1))
        try:
            if not dest.exists():
                webm_to_webp(v["video"], dest, seconds=3.0, fps=9)
            showcase.append("images/ef-skill-webp/" + dest.name)
        except Exception as e:
            print("ERR", op, "show", str(e)[:60], flush=True)
    entry["skillByType"] = by_type
    entry["showcase"] = showcase
    entry.pop("skillGifs", None)
    report[op] = {"types": sorted(by_type.keys()), "showcase": len(showcase)}
    print(op, sorted(by_type.keys()), "show", len(showcase), flush=True)

DEMO_PATH.write_text("window.__OPERATOR_DEMOS__ = " + json.dumps(D, ensure_ascii=False) + ";\n", encoding="utf-8")
(ROOT / "reference/ef-skill-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
total = sum(p.stat().st_size for p in out.glob("*.webp"))
print("DONE ops", len(report), "files", len(list(out.glob('*.webp'))), "MB", round(total / 1048576, 1), flush=True)
