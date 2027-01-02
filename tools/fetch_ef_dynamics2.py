# -*- coding: utf-8 -*-
"""Robust Bilibili dynamic history fetch with fresh buvid and retries."""
import json, time, urllib.request, pathlib, random

ROOT = pathlib.Path(__file__).resolve().parent.parent
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"


MID = 1265652806
def get(url, cookie=None, referer="https://space.bilibili.com/1265652806/dynamic"):
    h = {"User-Agent": UA, "Referer": referer, "Accept": "application/json, text/plain, */*"}
    if cookie:
        h["Cookie"] = "buvid3=" + cookie
    return urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=25).read()


def buvid():
    try:
        j = json.loads(get("https://api.bilibili.com/x/frontend/finger/spi", referer="https://www.bilibili.com/"))
        return j["data"]["b_3"]
    except Exception:
        return "2E148DC5-3469-8A95-CA44-A285D870809A04801infoc"


MID = 1265652806
outfile = ROOT / "reference/ef-dyn-full.json"
items = []
if outfile.exists():
    try:
        items = json.loads(outfile.read_text(encoding="utf-8"))
    except Exception:
        items = []
seen = {str(it.get("id_str") or it.get("id")) for it in items}
offset = ""
if items:
    offset = str(items[-1].get("id_str") or items[-1].get("id"))
tries = 0
while tries < 2500:
    tries += 1
    u = "https://api.bilibili.com/x/polymer/web-dynamic/v1/feed/space?host_mid=%d" % MID + "&offset=%s&timezone_offset=-480&web_location=333.1387" % offset
    try:
        j = json.loads(get(u, buvid()).decode("utf-8"))
        d = j.get("data") or {}
        got = d.get("items") or []
        if not got:
            time.sleep(0.8 + random.random() * 1.2)
            continue
        added = 0
        for it in got:
            iid = str(it.get("id_str") or it.get("id"))
            if iid not in seen:
                seen.add(iid)
                items.append(it)
                added += 1
        off2 = d.get("offset") or ""
        print("ok", len(items), "added", added, "off", str(off2)[:20], "has", d.get("has_more"), flush=True)
        if not d.get("has_more"):
            break
        if not off2 or off2 == offset:
            break
        offset = off2
        time.sleep(1.0 + random.random() * 1.5)
        if len(items) % 240 < 12:
            outfile.write_text(json.dumps(items, ensure_ascii=False), encoding="utf-8")
    except Exception as e:
        print("retry", tries, str(e)[:50], flush=True)
        time.sleep(1.0 + random.random() * 1.5)
outfile.write_text(json.dumps(items, ensure_ascii=False), encoding="utf-8")
print("DONE", len(items), "tries", tries, flush=True)
