#!/usr/bin/env node
// 实时抓取明日方舟官方最新活动公告中的「新增干员」，生成 ark-new-ops-data.js
import fs from "node:fs";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36";
const listUrl = "https://web-news.hypergryph.com/api/bulletin?lang=zh-cn&code=arknights&page=1&pageSize=40";
const listRes = await fetch(listUrl, { headers: { "User-Agent": UA, Referer: "https://ak.hypergryph.com/news" } });
if (!listRes.ok) { console.error("list failed", listRes.status); process.exit(1); }
const listJson = await listRes.json();
const list = (listJson.data && listJson.data.list) || [];
let dataJson = fs.existsSync("arknights-data.js") ? fs.readFileSync("arknights-data.js", "utf8") : "{}";
let ops = [];
try { const m = dataJson.match(/window\.__ARK_DATA__\s*=\s*(\{[\s\S]*\});?\s*$/); if (m) ops = (JSON.parse(m[1]).operators || []); } catch (e) {}
const avatarOf = name => { const o = ops.find(x => x.name === name); return o ? o.avatar : ""; };
const professionOf = name => { const o = ops.find(x => x.name === name); return o ? (o.profession || "") : ""; };
const RARITY = { "★": 1, "★★": 2, "★★★": 3, "★★★★": 4, "★★★★★": 5, "★★★★★★": 6 };
let picked = null;
for (const item of list.slice(0, 20)) {
  const title = String(item.title || "");
  if (!/活动预告|寻访|新增干员/.test(title)) continue;
  try {
    const r = await fetch("https://web-news.hypergryph.com/api/bulletin/" + encodeURIComponent(item.cid) + "?lang=zh-cn&code=arknights", { headers: { "User-Agent": UA, Referer: "https://ak.hypergryph.com/news" } });
    if (!r.ok) continue;
    const j = await r.json(); const d = j.data || {};
    const html = String(d.data || "");
    const txt = html.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
    const idx = txt.indexOf("新增干员");
    if (idx < 0) continue;
    // 跳过尚未开启的未来活动（例如 1 月 5 日才上线的活动），「近期新增」只取已上线活动
    const tm = /活动时间[:：]\s*(\d{1,2})月(\d{1,2})日/.exec(txt);
    if (tm) {
      const now = new Date();
      const mon = Number(tm[1]);
      let y = now.getFullYear();
      let dt = new Date(y, mon - 1, Number(tm[2]), 12, 0, 0);
      if (dt.getTime() > now.getTime() + 86400000) {
        if (mon > now.getMonth() + 1) { y -= 1; dt = new Date(y, mon - 1, Number(tm[2]), 12, 0, 0); }
        else { continue; }
      }
      if (dt.getTime() > now.getTime()) continue;
    }
    const seg = txt.slice(idx, idx + 800);
    const found = [];
    const re = /(★+)\s*[：:]\s*([\u4e00-\u9fffA-Za-z0-9·、\-]+)/g; let m;
    while ((m = re.exec(seg))) {
      const name = m[2].trim();
      if (!name || found.some(x => x.name === name)) continue;
      found.push({ name, rarity: RARITY[m[1]] || (m[1].length), profession: professionOf(name), avatar: avatarOf(name) });
    }
    if (found.length) {
      const ts = Number(d.displayTime || item.displayTime || 0) * 1000;
      picked = { source: "明日方舟官方公告 " + title, title: title.replace(/^\[[^\]]+\]/, "").replace(/限时活动即将开启|限时寻访即将开启/g, "").trim(), date: new Date(ts).toISOString().slice(0, 10), ops: found };
      break;
    }
  } catch (e) {}
}
if (!picked) { console.error("no new operator article found"); process.exit(1); }
try {
  const oldText = fs.existsSync("ark-new-ops-data.js") ? fs.readFileSync("ark-new-ops-data.js", "utf8") : "";
  const om = oldText.match(/window\.__ARK_NEW_OPS__\s*=\s*(\{[\s\S]*\});?\s*$/);
  if (om) { const prev = JSON.parse(om[1]); const same = prev.title === picked.title && JSON.stringify(prev.ops) === JSON.stringify(picked.ops); picked.since = same && prev.since ? prev.since : new Date().toISOString().slice(0, 10); }
} catch (e) {}
if (!picked.since) picked.since = new Date().toISOString().slice(0, 10);
fs.writeFileSync("ark-new-ops-data.js", "window.__ARK_NEW_OPS__ = " + JSON.stringify(picked) + ";\n", "utf8");
console.log("new ops", picked.title, picked.date, picked.ops.map(x => x.name + "(" + x.rarity + ")").join(" / "));
