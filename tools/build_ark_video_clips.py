# -*- coding: utf-8 -*-
"""Build vertical MP4 clips for Arknights operator & skin showcase from official vertical GIF/WebP."""
from PIL import Image
import json, os, pathlib, subprocess, urllib.request, time

ROOT = pathlib.Path(__file__).resolve().parent.parent
FF = r"D:\dsh-drawai\ffmpeg\win32-x64\ffmpeg.exe"
OUT = ROOT / "images/ark-video-clips"
TMP = ROOT / "reference/ark-clip-tmp"
OUT.mkdir(parents=True, exist_ok=True)
TMP.mkdir(parents=True, exist_ok=True)


def safe(n):
    return "".join(ch if ch not in '\\/:*?"<>| ' else "_" for ch in str(n))


def to_mp4(src_path, dest):
    fdir = TMP / ("f_" + safe(dest.stem))
    if fdir.exists():
        for f in os.listdir(str(fdir)):
            os.remove(os.path.join(str(fdir), f))
    else:
        fdir.mkdir(parents=True, exist_ok=True)
    im = Image.open(src_path)
    n = getattr(im, "n_frames", 1)
    step = max(1, n // 36)
    idx = 0
    for k in range(0, n, step):
        im.seek(k)
        fr = im.convert("RGBA")
        bg = Image.new("RGB", fr.size, (10, 10, 12))
        bg.paste(fr, mask=fr.split()[3])
        w, h = bg.size
        bg.save(fdir / ("f_%03d.png" % idx))
        idx += 1
    im.close()
    r = subprocess.run([FF, "-y", "-hide_banner", "-loglevel", "error", "-framerate", "15", "-i", str(fdir / "f_%03d.png"),
                        "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "26",
                        "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(dest)], capture_output=True, timeout=90)
    if r.returncode != 0 or not dest.exists():
        raise RuntimeError(r.stderr.decode("utf-8", "ignore")[:120])
    for f in os.listdir(str(fdir)):
        os.remove(os.path.join(str(fdir), f))
    try:
        os.rmdir(str(fdir))
    except Exception:
        pass


demo = json.loads((ROOT / "operator-demo-videos.js").read_text(encoding="utf-8").split("=", 1)[1].strip().rstrip(";"))
ops_data = {}
for name, entry in demo.get("arknights", {}).items():
    gifs = [g for g in (entry.get("skillGifs") or []) if g]
    if not gifs:
        continue
    src = ROOT / gifs[0]
    if not src.exists():
        continue
    dest = OUT / ("op_" + safe(name) + ".mp4")
    try:
        if not dest.exists():
            to_mp4(src, dest)
        ops_data[name] = "images/ark-video-clips/" + dest.name
        print("OP", name, dest.stat().st_size, flush=True)
    except Exception as e:
        print("OP ERR", name, str(e)[:80], flush=True)

posts = json.loads((ROOT / "ark-skin-posts-data.js").read_text(encoding="utf-8").split("=", 1)[1].strip().rstrip(";")).get("items", [])
UA = "Mozilla/5.0"
skins_data = []
for p in posts:
    gifs = [b.get("src") for b in (p.get("blocks") or []) if b.get("t") == "img" and ".gif" in (b.get("src") or "").lower()]
    if not gifs:
        continue
    title = (p.get("title") or "").replace("【新增服饰】", "").replace("//", "").replace("-", " · ").strip()
    dest = OUT / ("skin_" + safe(p.get("id") or title) + ".mp4")
    try:
        if not dest.exists():
            raw = TMP / "_skin.gif"
            for att in range(4):
                try:
                    raw.write_bytes(urllib.request.urlopen(urllib.request.Request(gifs[0], headers={"User-Agent": UA, "Referer": "https://www.bilibili.com/"}), timeout=30).read())
                    break
                except Exception:
                    time.sleep(1.5)
            to_mp4(raw, dest)
            try:
                os.remove(str(raw))
            except Exception:
                pass
        skins_data.append({"id": str(p.get("id")), "name": title, "date": p.get("date") or "", "video": "images/ark-video-clips/" + dest.name})
        print("SKIN", title, dest.stat().st_size, flush=True)
    except Exception as e:
        print("SKIN ERR", title, str(e)[:80], flush=True)

out = {"ops": ops_data, "skins": skins_data}
(ROOT / "ark-video-data.js").write_text("window.__ARK_VIDEO_CLIPS__ = " + json.dumps(out, ensure_ascii=False) + ";\n", encoding="utf-8")
print("DONE ops", len(ops_data), "skins", len(skins_data), flush=True)
