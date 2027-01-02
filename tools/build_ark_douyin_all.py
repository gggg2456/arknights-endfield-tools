# -*- coding: utf-8 -*-
"""Build full Arknights Douyin showcase dataset from collected works list; fetch video_id/cover."""
import json, re, pathlib, concurrent.futures, urllib.request, time, os

ROOT = pathlib.Path(__file__).resolve().parent.parent
UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
works = json.loads((ROOT / "reference/douyin-works.json").read_text(encoding="utf-8"))
COOKIE = pathlib.Path("D:/photo/douyin-cookie..txt").read_text(encoding="utf-8", errors="ignore").strip()
if COOKIE.lower().startswith("cookie:"): COOKIE = COOKIE.split(":", 1)[1].strip()
cover_dir = ROOT / "images/ark-videos/covers"
cover_dir.mkdir(parents=True, exist_ok=True)

def clean_title(t):
    t = re.sub(r"^\s*[0-9.万]+\s*", "", t or "").strip()
    t = t.replace("#明日方舟", "").strip()
    return t

ops, skins, seen = [], [], set()
for x in works:
    href = x.get("href") or ""
    m = re.search(r"/video/(\d+)", href)
    if not m: continue
    aid = m.group(1)
    if aid in seen: continue
    seen.add(aid)
    title = clean_title(x.get("t"))
    if "干员展示" in title and ("新增干员" in title or "活动奖励干员" in title or "采购凭证" in title or "奖励干员" in title):
        nm = re.search(r"干员】\s*([^\s\-]+)", title)
        name = (nm.group(1) if nm else title.split("】")[-1].split("-")[0]).strip()
        ops.append({"id": aid, "name": name, "title": title, "vid": ""})
    elif any(k in title for k in ["新增服饰", "活动奖励服饰", "奖励服饰", "服饰展示", "新增装扮"]) and "干员&服饰展示" not in title:
        skins.append({"id": aid, "name": title, "title": title, "vid": ""})

print("ops", len(ops), "skins", len(skins), flush=True)

def fetch(item):
    aid = item["id"]
    url = "https://www.iesdouyin.com/share/video/" + aid + "/"
    for att in range(4):
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA, "Cookie": COOKIE}), timeout=25).read().decode("utf-8", "ignore")
            pm = re.search(r'"play_addr":\{"uri":"([^"]+)"', b)
            vid = pm.group(1) if pm else ""
            if not vid: raise RuntimeError("no vid")
            cm = re.search(r'"cover":\{"uri":"[^"]+","url_list":\["([^"]+)"', b)
            cover = cm.group(1).replace("\\u002F", "/") if cm else ""
            if cover and cover.startswith("http"):
                cp = cover_dir / (aid + ".jpg")
                if not cp.exists() or cp.stat().st_size < 3000:
                    try:
                        cp.write_bytes(urllib.request.urlopen(urllib.request.Request(cover, headers={"User-Agent": UA, "Referer": "https://www.douyin.com/"}), timeout=25).read())
                    except Exception:
                        pass
            item["vid"] = vid
            item["cover"] = "images/ark-videos/covers/" + aid + ".jpg" if (cover_dir / (aid + ".jpg")).exists() else ""
            lp = ROOT / "images/ark-videos" / (aid + ".mp4")
            if lp.exists(): item["local"] = "images/ark-videos/" + aid + ".mp4"
            return item
        except Exception as e:
            time.sleep(1.2)
    item["vid"] = ""
    return item

with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
    ops = list(ex.map(fetch, ops))
    skins = list(ex.map(fetch, skins))

ops_ok = [x for x in ops if x.get("vid")]
skins_ok = [x for x in skins if x.get("vid")]
ops_map = {}
for x in ops_ok:
    ops_map[x["name"]] = {"vid": x["vid"], "cover": x.get("cover", ""), "local": x.get("local", ""), "title": x["title"], "id": x["id"]}
data = {"ops": ops_map, "skins": [{k: x.get(k, "") for k in ("id", "name", "title", "vid", "cover", "local")} for x in skins_ok]}
(ROOT / "ark-video-data.js").write_text("window.__ARK_VIDEO_CLIPS__ = " + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8")
print("DONE ops", len(ops_ok), "skins", len(skins_ok), flush=True)
