# -*- coding: utf-8 -*-
"""从 BWIKI 回忆画集抓取明日方舟活动插图；排除集成战略，区分主线/支线。"""
import urllib.request, urllib.parse, json, re, html, pathlib, datetime, time, sys
API = "https://wiki.biligame.com/arknights/api.php?action=parse&page=%E5%9B%9E%E5%BF%86%E7%94%BB%E9%9B%86&prop=text&format=json"
OUT = pathlib.Path(__file__).resolve().parent.parent / "arknights-gallery-data.js"
ROGUE = ["傀影与猩红孤钻", "水月与深蓝之树", "沙中之火", "探索者的银凇止境", "萨卡兹的无终奇语", "岁的界园志异", "沉沦者的黑流树海", "集成战略"]
SKIP = ["玲珑心愿"]
DATES = {
 "其他主线":"2019-05-01","第九章 风暴瞭望":"2021-09-17","第十章 破碎日冕":"2022-04-14","第十一章 淬火尘霾":"2022-10-11","第十二章 惊霆无声":"2023-04-06","第十三章 恶兆湍流":"2023-10-08","第十四章 慈悲灯塔":"2024-04-11","第十五章 离解复合":"2025-04-07","第十六章 反常光谱":"2025-10-09","第十七章 相变临界":"2026-04-09",
 "SideStory 生于黑夜":"2020-05-01","SideStory 遗尘漫步":"2021-04-15","SideStory 覆潮之下":"2021-05-01","SideStory 愚人号":"2022-05-01","SideStory 孤星":"2023-05-01","SideStory 巴别塔":"2024-04-18","SideStory 追迹日落以西":"2024-10-09",
 "SideStory 骑兵与猎人":"2019-05-30","SideStory 火蓝之心":"2019-08-27","SideStory 喧闹法则":"2019-11-19","SideStory 沃伦姆德的薄暮":"2020-04-01","SideStory 密林悍将归来":"2020-08-01","SideStory 玛莉娅·临光":"2020-10-01","SideStory 孤岛风云":"2020-12-01","SideStory 画中人":"2021-02-01","SideStory 多索雷斯假日":"2021-08-01","SideStory 长夜临光":"2021-11-01","SideStory 风雪过境":"2021-12-21","SideStory 将进酒":"2022-01-25","SideStory 吾导先路":"2022-03-15","SideStory 尘影余音":"2022-06-09","SideStory 绿野幻梦":"2022-07-05","SideStory 理想城：长夏狂欢季":"2022-08-11","SideStory 叙拉古人":"2022-10-24","SideStory 照我以火":"2022-12-15","SideStory 登临意":"2023-01-17","SideStory 落叶逐火":"2023-03-07","SideStory 空想花庭":"2023-06-08","SideStory 火山旅梦":"2023-08-01","SideStory 不义之财":"2023-09-05","SideStory 崔林特尔梅之金":"2023-11-01","SideStory 银心湖列车":"2023-12-05","SideStory 怀黍离":"2024-01-30","SideStory 生路":"2024-06-05","SideStory 太阳甩在身后":"2024-08-01","SideStory 揭幕者们":"2024-11-01","SideStory 出苍白海":"2024-12-05","SideStory 相见欢":"2025-01-22","SideStory 挽歌燃烧殆尽":"2025-03-07","SideStory 众生行记":"2025-05-01","SideStory 红丝绒":"2025-06-05","SideStory 墟":"2025-07-08","SideStory 雪山降临1101":"2025-11-01","SideStory 未许之地":"2025-12-05","SideStory 雅赛努斯复仇记":"2026-01-15","SideStory 辞岁行":"2026-02-10","SideStory 人们，我们":"2026-03-10","SideStory 泡影苍霆":"2026-05-01","SideStory 直到大地变成一颗酸橙":"2026-06-05","SideStory 昨日海":"2026-08-01","SideStory 时间啊，向前！":"2026-09-05","SideStory 星星不愿入睡":"2026-12-05",
 "微型故事集 洪炉示岁":"2020-01-16","故事集 踏寻往昔之风":"2021-01-05","故事集 如我所见":"2021-07-13","故事集 阴云火花":"2022-02-15","故事集 日暮寻路":"2022-09-06","故事集 好久不见":"2023-01-17","故事集 春分":"2023-02-21","故事集 眠于树影之中":"2023-07-06","故事集 去咧嘴谷":"2023-08-01","故事集 熔炉“还魂”记":"2024-02-01","故事集 我们明日见":"2025-02-14","故事集 镜中集":"2025-06-19","故事集 十字路口":"2025-08-14","故事集 丛林症结":"2026-03-05",
 "SideStory 源石尘行动":"2021-03-09","SideStory 水晶箭行动":"2024-03-07","SideStory 泰拉饭":"2024-09-05","愚人节活动/2025":"2025-04-01","SideStory 无忧梦呓":"2025-10-09","SideStory 月行水上":"2026-06-18"
}
def fetch():
    req = urllib.request.Request(API, headers={"User-Agent": "Mozilla/5.0", "Referer": "https://wiki.biligame.com/arknights/"})
    for i in range(4):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:
            print("retry", i, e); time.sleep(3)
    raise SystemExit("fetch failed")
def clean(x): return html.unescape(re.sub("<[^>]+>", "", x)).strip().replace("[编辑]", "")
def fullurl(thumb):
    m = re.match(r"(https://patchwiki\.biligame\.com/images/arknights)/thumb/(.+?)/\d+px-[^/]+$", thumb)
    return (m.group(1) + "/" + m.group(2)) if m else thumb
def main():
    j = fetch(); t = j["parse"]["text"]["*"]
    parts = re.split(r"(<h[1-5][^>]*>.*?</h[1-5]>)", t, flags=re.S)
    groups = []; cur = None
    for part in parts:
        if re.match(r"<h[1-5]", part):
            name = clean(part)
            if name in ("目录",) or name in ("插曲CG", "别传CG", "特别行动CG", "其他行动CG"):
                cur = None; continue
            if any(k in name for k in ROGUE):
                cur = None; continue
            typ = "main" if re.search(r"第.*章|主线|主题曲", name) else "side"
            if any(k in name for k in SKIP): cur = None; continue
            cur = {"name": name, "type": typ, "items": []}; groups.append(cur)
        elif cur is not None:
            for m in re.finditer(r'<img[^>]+alt="([^"]*)"[^>]+src="([^"]+)"', part):
                alt, src = html.unescape(m.group(1)), html.unescape(m.group(2))
                if "patchwiki.biligame.com" not in src: continue
                cur["items"].append({"a": alt, "t": src, "f": fullurl(src)})
    out = []
    for g in groups:
        seen = set(); items = []
        for it in g["items"]:
            k = it["a"] or it["t"]
            if k in seen: continue
            seen.add(k); items.append(it)
        if items:
            d = DATES.get(g["name"]) or datetime.date.today().isoformat()
            out.append({"name": g["name"], "type": g["type"], "date": d, "items": items})
    out.sort(key=lambda g: g.get("date", ""), reverse=True)
    data = {"source": "BWIKI 明日方舟 回忆画集（活动插图）", "url": "https://wiki.biligame.com/arknights/回忆画集",
            "generated": datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).strftime("%Y-%m-%d %H:%M UTC+8"), "groups": out}
    OUT.write_text("window.__ARK_GALLERY__ = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    print("groups=%d images=%d main=%d side=%d size=%d" % (len(out), sum(len(g["items"]) for g in out), sum(1 for g in out if g["type"] == "main"), sum(1 for g in out if g["type"] == "side"), OUT.stat().st_size))
if __name__ == "__main__":
    main()
