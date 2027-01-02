# -*- coding: utf-8 -*-
"""Fetch full Bilibili dynamic history of official Endfield account."""
import json, time, urllib.request, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"
MID = 1265652806


def get(url, timeout=25):
    req = urllib.request.Request(url, headers={
        "User-Agent": UA,
        "Referer": "https://space.bilibili.com/%d/dynamic" % MID,
        "Cookie": "buvid3=2E148DC5-3469-8A95-CA44-A285D870809A04801infoc",
        "Accept": "application/json, text/plain, */*",
    })
    return urllib.request.urlopen(req, timeout=timeout).read()


items = []
offset = ""
for page in range(1, 400):
    u = "https://api.bilibili.com/x/polymer/web-dynamic/v1/feed/space?host_mid=%d&offset=%s&timezone_offset=-480" % (MID, offset)
    try:
        j = json.loads(get(u).decode("utf-8"))
    except Exception as e:
        print("ERR page", page, str(e)[:60], flush=True)
        time.sleep(2)
        continue
    d = j.get("data") or {}
    got = d.get("items") or []
    items.extend(got)
    print("page", page, "got", len(got), "total", len(items), flush=True)
    if not got or not d.get("has_more"):
        break
    noff = d.get("offset") or ""
    if not noff or noff == offset:
        break
    offset = noff
    time.sleep(0.35)
    if page % 20 == 0:
        (ROOT / "reference/ef-dyn-full.json").write_text(json.dumps(items, ensure_ascii=False), encoding="utf-8")
(ROOT / "reference/ef-dyn-full.json").write_text(json.dumps(items, ensure_ascii=False), encoding="utf-8")
print("DONE total", len(items), flush=True)
