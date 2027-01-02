# -*- coding: utf-8 -*-
import json, re, pathlib, urllib.request, concurrent.futures, time

ROOT = pathlib.Path(__file__).resolve().parent.parent
items = json.loads((ROOT / "reference/douyin-awemes.json").read_text(encoding="utf-8"))
cover_dir = ROOT / "images/ark-videos/covers"
cover_dir.mkdir(parents=True, exist_ok=True)
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36"

def clean(t):
    t = re.sub(r"^\s*[0-9.万]+\s*", "", t or "").strip()
    return t.replace("#明日方舟", "").strip()

ops, skins, seen = [], [], set()
for it in items:
    aid = str(it.get("aweme_id") or "")
    if not aid or aid in seen: continue
    title = clean(it.get("desc") or "")
    seen.add(aid)
    video = it.get("video") or {}
    play = video.get("play_addr") or {}
    vid = play.get("uri") or ""
    cover = ""
    cv = video.get("cover") or {}
    cl = cv.get("url_list") or []
    if cl: cover = str(cl[0])
    if not vid: continue
    if "干员展示" in title and any(k in title for k in ["新增干员", "活动奖励干员", "采购凭证", "奖励干员"]):
        m = re.search(r"干员】\s*([^\s\-]+)", title)
        name = (m.group(1) if m else title.split("】")[-1].split("-")[0]).strip()
        ops.append({"id": aid, "name": name, "title": title, "vid": vid, "coverurl": cover})
    elif any(k in title for k in ["新增服饰", "活动奖励服饰", "奖励服饰", "服饰展示", "新增装扮"]) and "干员&服饰展示" not in title:
        skins.append({"id": aid, "name": title, "title": title, "vid": vid, "coverurl": cover})
print("filtered ops", len(ops), "skins", len(skins), flush=True)

def dl(item):
    aid = item["id"]; cp = cover_dir / (aid + ".jpg")
    if not cp.exists() or cp.stat().st_size < 3000:
        u = item.get("coverurl") or ""
        if u:
            for att in range(3):
                try:
                    b = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA, "Referer": "https://www.douyin.com/"}), timeout=25).read()
                    if len(b) > 3000:
                        cp.write_bytes(b); break
                except Exception:
                    time.sleep(0.8)
    item["cover"] = "images/ark-videos/covers/" + aid + ".jpg" if cp.exists() else ""
    return item

with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
    ops = list(ex.map(dl, ops))
    skins = list(ex.map(dl, skins))

ops_map = {}
for x in ops:
    if x.get("vid"): ops_map[x["name"]] = {"vid": x["vid"], "cover": x.get("cover", ""), "local": "", "title": x["title"], "id": x["id"]}
data = {"ops": ops_map, "skins": [{"id": x["id"], "name": x["name"], "title": x["title"], "vid": x["vid"], "cover": x.get("cover", ""), "local": ""} for x in skins if x.get("vid")]}
(ROOT / "ark-video-data.js").write_text("window.__ARK_VIDEO_CLIPS__ = " + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8")
print("DONE ops", len(ops_map), "skins", len(data["skins"]), flush=True)
