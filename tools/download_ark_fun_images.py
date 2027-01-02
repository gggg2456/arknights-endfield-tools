# -*- coding: utf-8 -*-
"""下载 arknights-fun-data.js 中卫戍协议全部图片到本地，并写入 *Local 字段（离线可用，避免 CDN 防盗链/图床不可达）。"""
import json, pathlib, io, re, urllib.parse, urllib.request, concurrent.futures, sys
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "arknights-fun-data.js"
OUT = ROOT / "images" / "ark-fun"

def get_bytes(url):
    u = str(url or "").strip()
    if not u: return None
    prox = "https://wsrv.nl/?url=" + urllib.parse.quote(u.replace("https://", "").replace("http://", ""), safe="")
    for attempt in range(3):
        try:
            req = urllib.request.Request(prox, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=25) as r:
                b = r.read()
            if b and len(b) > 100: return b
        except Exception:
            pass
    return None

def save_webp(data, dest, size=None):
    im = Image.open(io.BytesIO(data)).convert("RGBA")
    if size:
        im.thumbnail(size, Image.LANCZOS)
    dest.parent.mkdir(parents=True, exist_ok=True)
    im.save(dest, "WEBP", quality=84, method=4)
    return dest.stat().st_size

def main():
    s = DATA.read_text(encoding="utf-8")
    j = json.loads(s[s.index("=") + 1:].strip().rstrip(";"))
    tasks = []
    # chars: avatar + halfBody
    for c in j["chars"]:
        cid = re.sub(r"[^A-Za-z0-9_]+", "_", str(c.get("charId") or "char"))
        if c.get("avatarUrl"): tasks.append(("char_a", cid, c["avatarUrl"], (160, 160), c, "avatarLocal"))
        if c.get("halfBodyUrl"): tasks.append(("char_h", cid, c["halfBodyUrl"], (300, 360), c, "halfBodyLocal"))
    for it in j["items"]:
        iid = re.sub(r"[^A-Za-z0-9_]+", "_", str(it.get("itemId") or "item"))
        if it.get("iconUrl"): tasks.append(("item", iid, it["iconUrl"], (112, 112), it, "iconLocal"))
    for st in j["strategies"]:
        sid = re.sub(r"[^A-Za-z0-9_]+", "_", str(st.get("strategyId") or "strategy"))
        if st.get("iconUrl"): tasks.append(("strategy", sid, st["iconUrl"], (112, 112), st, "iconLocal"))
    for b in j["bonds"]:
        bid = re.sub(r"[^A-Za-z0-9_]+", "_", str(b.get("bondId") or "bond"))
        if b.get("iconUrl"): tasks.append(("bond", bid, b["iconUrl"], (112, 112), b, "iconLocal"))
    print("total tasks", len(tasks))

    def worker(t):
        kind, key, url, size, obj, field = t
        rel = "images/ark-fun/%s/%s.webp" % (kind, key)
        dest = ROOT / rel
        if not dest.exists() or dest.stat().st_size < 100:
            raw = get_bytes(url)
            if not raw: return (t, False, "no-bytes")
            try: save_webp(raw, dest, size)
            except Exception as e: return (t, False, "img:" + str(e)[:40])
        obj[field] = rel
        return (t, True, "")

    ok = 0; fails = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as ex:
        for t, good, err in ex.map(worker, tasks):
            if good: ok += 1
            else: fails.append((t[0], t[1], t[2], err))
    # bond member avatars -> point to local char avatar map
    amap = {c.get("charId"): c.get("avatarLocal") for c in j["chars"]}
    for b in j["bonds"]:
        for c in b.get("chars") or []:
            if amap.get(c.get("charId")): c["avatarLocal"] = amap[c["charId"]]
    DATA.write_text("window.__ARK_FUN__ = " + json.dumps(j, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    print("ok", ok, "fail", len(fails))
    for f in fails[:20]: print("FAIL", f[0], f[1], f[3])
    sys.exit(0 if not fails else 1)

if __name__ == "__main__":
    main()
