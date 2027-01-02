# -*- coding: utf-8 -*-
"""Download official Arknights Douyin operator/skin showcase vertical videos."""
import urllib.request, urllib.parse, re, pathlib, json, time, os, shutil
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "images/ark-videos"
OUT.mkdir(parents=True, exist_ok=True)
UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"

# (kind, key, id)
VIDEOS = [
    ("ops", "语迹", "7725113466100550963"),
    ("ops", "莫菲丝", "7713809331195563298"),
    ("ops", "罗兰", "7712874853350509864"),
    ("ops", "初旬", "7712869970677386539"),
    ("skins", "阿斯卡纶", "7722100889309302050"),
    ("skins", "逻各斯", "7722121201543400704"),
    ("skins", "阿米娅", "7722384126057188671"),
    ("skins", "天空盒", "7717938237158722826"),
    ("skins", "赫拉格", "7712876092658339112"),
    ("skins", "吉星", "7712872387959655721"),
    ("skins", "麦哲伦", "7712386946785348890"),
]


def safe(n):
    return "".join(ch if ch not in '\\/:*?"<>| ' else "_" for ch in str(n))


ops = {}
skins = []
for kind, name, vid in VIDEOS:
    page = "https://www.iesdouyin.com/share/video/" + vid + "/"
    try:
        req = urllib.request.Request(page, headers={"User-Agent": UA})
        b = urllib.request.urlopen(req, timeout=25).read().decode("utf-8", "ignore")
    except Exception as e:
        print("PAGE ERR", name, str(e)[:60], flush=True)
        continue
    m = re.search(r'"play_addr":\{"uri":"[^"]+","url_list":\["([^"]+)"', b)
    if not m:
        print("NO PLAY", name, flush=True)
        continue
    play = m.group(1).replace("\\u002F", "/").replace("playwm", "play")
    m2 = re.search(r'"cover":\{"uri":"[^"]+","url_list":\["([^"]+)"', b)
    cover = m2.group(1).replace("\\u002F", "/") if m2 else ""
    dm = re.search(r'"desc":"([^"]+)"', b)
    title = dm.group(1) if dm else name
    mp4 = OUT / (vid + ".mp4")
    if not mp4.exists() or mp4.stat().st_size < 200000:
        try:
            r = urllib.request.urlopen(urllib.request.Request(play, headers={"User-Agent": UA, "Referer": "https://www.douyin.com/"}), timeout=90)
            mp4.write_bytes(r.read())
        except Exception as e:
            print("DL ERR", name, str(e)[:70], flush=True)
            continue
    jpg = OUT / (vid + ".jpg")
    if cover and (not jpg.exists() or jpg.stat().st_size < 5000):
        try:
            jpg.write_bytes(urllib.request.urlopen(urllib.request.Request(cover, headers={"User-Agent": UA, "Referer": "https://www.douyin.com/"}), timeout=30).read())
        except Exception:
            pass
    rel = "images/ark-videos/" + vid + ".mp4"
    if kind == "ops":
        ops[name] = rel
    else:
        # title format: 【新增服饰】系列-皮肤-干员
        t = title.replace("【新增服饰】", "").replace("#明日方舟", "").strip()
        t = t.replace("-", " · ")
        skins.append({"id": vid, "name": t or name, "date": "", "video": rel})
    print(kind, name, vid, round(mp4.stat().st_size / 1048576, 1), "MB", flush=True)
    time.sleep(0.5)

data = {"ops": ops, "skins": skins}
(ROOT / "ark-video-data.js").write_text("window.__ARK_VIDEO_CLIPS__ = " + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8")
print("DONE ops", len(ops), "skins", len(skins), flush=True)
